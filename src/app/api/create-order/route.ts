import { NextRequest, NextResponse } from "next/server";
import { getRazorpayClient, getRazorpayPublicKeyId, getRazorpayMode } from "@/lib/razorpay";
import { createServerSupabase, getServiceSupabase } from "@/lib/supabase/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const CreateOrderSchema = z.object({
  paymentOption: z.enum(["advance_10", "full_100"]),
  items: z
    .array(
      z.object({
        variantId: z.string().min(1),
        quantity: z.number().int().positive().max(20),
      })
    )
    .min(1),
  customerPhone: z.string().min(10).max(20).optional(),
  customerName: z.string().min(2).max(120).optional(),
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
        { error: "Please sign in with Google before creating a booking." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = CreateOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid booking request payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { items, paymentOption, customerName, customerPhone } = parsed.data;
    const supabase = getServiceSupabase();

    // 2. Fetch authoritative product variant prices & stock from Supabase
    const variantIds = items.map((i) => i.variantId);
    const { data: variants, error: varErr } = await supabase
      .from("product_variants")
      .select("id, product_id, sku, selling_price, stock_quantity, is_active, products(title, is_active)")
      .in("id", variantIds);

    if (varErr || !variants || variants.length === 0) {
      return NextResponse.json(
        { error: "Unable to verify selected products in store database." },
        { status: 400 }
      );
    }

    let totalAmount = 0;
    for (const reqItem of items) {
      const v = variants.find((row: any) => row.id === reqItem.variantId) as any;
      if (!v || !v.is_active || !v.products?.is_active) {
        return NextResponse.json(
          { error: `Selected product variant (${reqItem.variantId}) is currently unavailable.` },
          { status: 400 }
        );
      }
      if (Number(v.stock_quantity) < reqItem.quantity) {
        return NextResponse.json(
          {
            error: `Insufficient stock for ${v.products?.title || v.sku}. Available: ${v.stock_quantity}, Requested: ${reqItem.quantity}.`,
          },
          { status: 409 }
        );
      }
      const price = Number(v.selling_price);
      if (!price || price <= 0) {
        return NextResponse.json(
          { error: `Price not yet set for ${v.products?.title || v.sku}. Please send an enquiry instead.` },
          { status: 400 }
        );
      }
      totalAmount += price * reqItem.quantity;
    }

    // 3. Server-side calculation of 10% Advance vs 100% Full
    const payableAmount =
      paymentOption === "advance_10"
        ? Math.round(totalAmount * 0.1 * 100) / 100
        : Math.round(totalAmount * 100) / 100;
    const balanceDue = Math.max(0, Math.round((totalAmount - payableAmount) * 100) / 100);
    const amountPaise = Math.round(payableAmount * 100);

    if (amountPaise < 100) {
      return NextResponse.json(
        { error: "Payable amount must be at least ₹1.00." },
        { status: 400 }
      );
    }

    const razorpay = getRazorpayClient();
    const razorpayOrder = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: `bk_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      notes: {
        user_id: user.id,
        customer_email: user.email || "",
        customer_name: customerName || user.user_metadata?.full_name || "",
        customer_phone: customerPhone || "",
        payment_option: paymentOption,
        total_amount_inr: String(totalAmount),
        payable_amount_inr: String(payableAmount),
        balance_due_inr: String(balanceDue),
      },
    });

    return NextResponse.json({
      order_id: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      keyId: getRazorpayPublicKeyId(),
      mode: getRazorpayMode(),
      paymentOption,
      totalAmount,
      payableAmount,
      balanceDue,
    });
  } catch (err: any) {
    console.error("[Create Booking Order Error]:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to create Razorpay booking order." },
      { status: 500 }
    );
  }
}
