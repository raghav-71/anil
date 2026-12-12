import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getRazorpayClient, verifyRazorpaySignature } from "@/lib/razorpay";
import { createServerSupabase, getServiceSupabase } from "@/lib/supabase/server";
import { dispatchWhatsAppNotification } from "@/lib/whatsapp";
import { dispatchOwnerEmailNotification } from "@/lib/email";
import { z } from "zod";

export const dynamic = "force-dynamic";

const VerifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  bookingDetails: z.object({
    customerName: z.string().min(2).max(120),
    customerPhone: z.string().min(10).max(20),
    paymentOption: z.enum(["advance_10", "full_100"]),
    items: z
      .array(
        z.object({
          variantId: z.string().min(1),
          quantity: z.number().int().positive().max(20),
        })
      )
      .min(1),
    idempotencyKey: z.string().min(4).max(140).optional(),
  }),
});

export async function POST(req: NextRequest) {
  try {
    // 1. Require authenticated Google customer session
    const serverClient = await createServerSupabase();
    const {
      data: { user },
      error: authError,
    } = await serverClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Authentication required to confirm booking." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = VerifyPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Missing or invalid payment verification parameters." },
        { status: 400 }
      );
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingDetails } = parsed.data;

    // 2. Cryptographic HMAC-SHA256 verification
    const isSignatureValid = verifyRazorpaySignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!isSignatureValid) {
      return NextResponse.json(
        { success: false, error: "Invalid Razorpay payment signature. Verification rejected." },
        { status: 400 }
      );
    }

    // 3. Server-to-Server Razorpay verification (never trust frontend amounts or statuses)
    const razorpay = getRazorpayClient();
    const [rzpOrder, rzpPayment] = await Promise.all([
      razorpay.orders.fetch(razorpay_order_id),
      razorpay.payments.fetch(razorpay_payment_id),
    ]);

    if (rzpPayment.order_id !== razorpay_order_id) {
      return NextResponse.json(
        { success: false, error: "Payment does not belong to this Razorpay order." },
        { status: 400 }
      );
    }

    if (rzpPayment.status !== "captured" && rzpPayment.status !== "authorized") {
      return NextResponse.json(
        { success: false, error: `Payment status is '${rzpPayment.status}', not verified.` },
        { status: 400 }
      );
    }

    const supabase = getServiceSupabase();

    // 4. Recompute expected total from Supabase product_variants
    const variantIds = bookingDetails.items.map((i) => i.variantId);
    const { data: variants, error: varErr } = await supabase
      .from("product_variants")
      .select("id, selling_price")
      .in("id", variantIds);

    if (varErr || !variants) {
      return NextResponse.json(
        { success: false, error: "Failed to verify product pricing." },
        { status: 500 }
      );
    }

    let expectedTotal = 0;
    for (const item of bookingDetails.items) {
      const v = variants.find((row: any) => row.id === item.variantId);
      if (!v) {
        return NextResponse.json(
          { success: false, error: "Product variant not found." },
          { status: 400 }
        );
      }
      expectedTotal += Number(v.selling_price) * item.quantity;
    }

    const expectedPayable =
      bookingDetails.paymentOption === "advance_10"
        ? Math.round(expectedTotal * 0.1 * 100) / 100
        : Math.round(expectedTotal * 100) / 100;
    const expectedPaise = Math.round(expectedPayable * 100);

    if (Number(rzpPayment.amount) !== expectedPaise || Number(rzpOrder.amount) !== expectedPaise) {
      return NextResponse.json(
        {
          success: false,
          error: "Verified Razorpay amount does not match current product booking price.",
        },
        { status: 400 }
      );
    }

    // 5. Execute atomic PostgreSQL reservation RPC (prevents race conditions & duplicate bookings)
    const cleanPhone = bookingDetails.customerPhone.replace(/\D/g, "");
    const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, "");
    const randPart = crypto.randomBytes(3).toString("hex").toUpperCase();
    const orderId = `bk-${Date.now()}-${randPart.toLowerCase()}`;
    const orderNumber = `ACZ-${datePart}-${randPart}`;
    const bookingQrToken = crypto.randomBytes(16).toString("hex");

    const { data: rpcResult, error: rpcErr } = await supabase.rpc("reserve_booking_atomic", {
      p_order: {
        id: orderId,
        order_number: orderNumber,
        user_id: user.id,
        customer_name: bookingDetails.customerName.trim(),
        customer_email: (user.email || "").trim().toLowerCase(),
        customer_phone: cleanPhone,
        payment_option: bookingDetails.paymentOption,
        idempotency_key: bookingDetails.idempotencyKey || `rzp_pay_${razorpay_payment_id}`,
        booking_qr_token: bookingQrToken,
        notes: `Razorpay Order: ${razorpay_order_id} | Payment: ${razorpay_payment_id}`,
      },
      p_items: bookingDetails.items.map((i) => ({
        variant_id: i.variantId,
        quantity: i.quantity,
      })),
      p_payment: {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        amount: expectedPayable,
        raw_gateway_meta: {
          method: rzpPayment.method,
          status: rzpPayment.status,
          captured: rzpPayment.captured,
        },
      },
    });

    if (rpcErr) {
      console.error("[Reserve Booking RPC Error]:", rpcErr);
      return NextResponse.json(
        { success: false, error: rpcErr.message || "Failed to reserve product stock." },
        { status: 409 }
      );
    }

    const finalOrderId = (rpcResult as any)?.order_id || orderId;
    const isDuplicate = Boolean((rpcResult as any)?.duplicate);

    // 6. Fetch persisted booking record with items from Supabase
    const { data: savedOrder } = await supabase
      .from("orders")
      .select("*, items:order_items(*)")
      .eq("id", finalOrderId)
      .single();

    // Update customer phone on profile if missing
    await supabase
      .from("profiles")
      .update({ phone: cleanPhone, updated_at: new Date().toISOString() })
      .eq("auth_user_id", user.id)
      .is("phone", null);

    // 7. Dispatch Owner Gmail + WhatsApp notifications (only for newly created bookings)
    if (!isDuplicate && savedOrder) {
      const productSummary = (savedOrder.items || [])
        .map((it: any) => `${it.product_title} (${it.variant_name || "Standard"}) x${it.quantity}`)
        .join(", ");

      const paymentOptionLabel =
        savedOrder.payment_option === "advance_10"
          ? "10% Advance (Partially Paid)"
          : "100% Online Payment (Fully Paid)";

      dispatchWhatsAppNotification({
        eventType: "payment_verified",
        dedupKey: `booking_wa_${savedOrder.order_number}_${razorpay_payment_id}`,
        title: `New Store Booking #${savedOrder.order_number}`,
        details: {
          bookingId: savedOrder.order_number,
          customer: savedOrder.customer_name,
          email: savedOrder.customer_email || user.email || "N/A",
          phone: `+91 ${savedOrder.customer_phone}`,
          product: productSummary,
          paymentOption: paymentOptionLabel,
          amountPaid: `₹${Number(savedOrder.amount_paid).toLocaleString("en-IN")}`,
          balanceDue: `₹${Number(savedOrder.balance_due).toLocaleString("en-IN")}`,
          bookingStatus: savedOrder.booking_status,
          paymentRef: razorpay_payment_id,
        },
      }).catch((e) => console.error("[WhatsApp Booking Alert Error]:", e));

      dispatchOwnerEmailNotification({
        eventType: "booking_confirmed",
        dedupKey: `booking_mail_${savedOrder.order_number}_${razorpay_payment_id}`,
        subject: `[ANIL COMMUNICATION & ZEROX] New Booking #${savedOrder.order_number} (${savedOrder.payment_state})`,
        customerName: savedOrder.customer_name,
        customerEmail: savedOrder.customer_email || user.email || "",
        customerPhone: savedOrder.customer_phone,
        bookingId: savedOrder.order_number,
        productSummary,
        paymentOption: paymentOptionLabel,
        amountPaid: Number(savedOrder.amount_paid),
        balanceDue: Number(savedOrder.balance_due),
        bookingStatus: savedOrder.booking_status,
        paymentReference: razorpay_payment_id,
      }).catch((e) => console.error("[Gmail Booking Alert Error]:", e));
    }

    return NextResponse.json({
      success: true,
      verified: true,
      duplicate: isDuplicate,
      booking: savedOrder,
    });
  } catch (err: any) {
    console.error("[Verify Payment Exception]:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Payment verification error." },
      { status: 500 }
    );
  }
}
