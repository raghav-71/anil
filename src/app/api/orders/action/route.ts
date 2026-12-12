import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase, getServiceSupabase } from "@/lib/supabase/server";
import { dispatchWhatsAppNotification } from "@/lib/whatsapp";
import { dispatchOwnerEmailNotification } from "@/lib/email";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const serverClient = await createServerSupabase();
    const {
      data: { user },
      error: authErr,
    } = await serverClient.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { orderId, action, reason } = body;

    if (!orderId || action !== "cancel") {
      return NextResponse.json({ error: "Invalid booking action." }, { status: 400 });
    }

    const supabase = getServiceSupabase();
    const { data: booking, error: fetchErr } = await supabase
      .from("orders")
      .select("*, items:order_items(*)")
      .or(`id.eq.${orderId},order_number.eq.${orderId}`)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchErr || !booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (!["Reserved", "Awaiting Store Collection"].includes(booking.booking_status)) {
      return NextResponse.json(
        { error: `Cannot request cancellation in status '${booking.booking_status}'.` },
        { status: 400 }
      );
    }

    const cleanReason =
      (typeof reason === "string" && reason.trim()) || "Customer requested cancellation";

    // Mark as Cancellation Requested (no automatic unapproved refund)
    await supabase
      .from("orders")
      .update({
        booking_status: "Cancellation Requested",
        notes: `${booking.notes || ""} | Cancel reason: ${cleanReason}`.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", booking.id);

    await supabase.from("refunds").insert({
      order_id: booking.id,
      requested_by: user.id,
      reason: cleanReason,
      refund_amount: Number(booking.amount_paid || 0),
      status: "requested",
    });

    const productSummary = (booking.items || [])
      .map((i: any) => `${i.product_title} x${i.quantity}`)
      .join(", ");

    dispatchWhatsAppNotification({
      eventType: "cancellation_requested",
      dedupKey: `cancel_wa_${booking.order_number}`,
      title: `Cancellation Requested #${booking.order_number}`,
      details: {
        bookingId: booking.order_number,
        customer: booking.customer_name,
        phone: `+91 ${booking.customer_phone}`,
        amountPaid: `₹${Number(booking.amount_paid).toLocaleString("en-IN")}`,
        reason: cleanReason,
      },
    }).catch(() => {});

    dispatchOwnerEmailNotification({
      eventType: "cancellation_requested",
      dedupKey: `cancel_mail_${booking.order_number}`,
      subject: `[Cancellation Request] Booking #${booking.order_number}`,
      customerName: booking.customer_name,
      customerEmail: booking.customer_email || user.email || "",
      customerPhone: booking.customer_phone,
      bookingId: booking.order_number,
      productSummary,
      amountPaid: Number(booking.amount_paid),
      balanceDue: Number(booking.balance_due),
      bookingStatus: "Cancellation Requested",
      enquiryText: cleanReason,
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: "Cancellation request submitted. Store owner will review and approve any eligible refund.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to submit cancellation request" },
      { status: 500 }
    );
  }
}
