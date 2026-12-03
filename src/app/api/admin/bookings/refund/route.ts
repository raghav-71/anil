import { NextRequest, NextResponse } from "next/server";
import { verifyAdminSession, getAuthenticatedAdmin } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase/server";
import { getRazorpayClient } from "@/lib/razorpay";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!verifyAdminSession(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const admin = await getAuthenticatedAdmin(req);

  try {
    const body = await req.json().catch(() => ({}));
    const { orderId, action, reason = "Processed by owner" } = body;

    if (!orderId || !["expire", "cancel", "approve_refund"].includes(action)) {
      return NextResponse.json({ error: "Invalid action or booking ID." }, { status: 400 });
    }

    const supabase = getServiceSupabase();

    if (action === "expire" || action === "cancel") {
      const targetStatus = action === "expire" ? "Expired" : "Cancelled";
      const { error: rpcErr } = await supabase.rpc("release_booking_stock_atomic", {
        p_order_id: orderId,
        p_new_status: targetStatus,
        p_actor_email: admin?.email || "Owner",
        p_reason: reason,
      });

      if (rpcErr) {
        return NextResponse.json({ error: rpcErr.message }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        message: `Booking marked as ${targetStatus} and reserved stock safely released.`,
      });
    }

    // approve_refund: requires explicit owner approval
    const { data: order } = await supabase
      .from("orders")
      .select("*")
      .or(`id.eq.${orderId},order_number.eq.${orderId}`)
      .single();

    if (!order) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    // 1. Release stock safely if not already released
    await supabase.rpc("release_booking_stock_atomic", {
      p_order_id: order.id,
      p_new_status: "Refund Pending",
      p_actor_email: admin?.email || "Owner",
      p_reason: reason,
    });

    // 2. Initiate Razorpay refund if online payment exists
    let razorpayRefundId: string | null = null;
    if (order.razorpay_payment_id && Number(order.amount_paid) > 0) {
      const razorpay = getRazorpayClient();
      const refund = await razorpay.payments.refund(order.razorpay_payment_id, {
        amount: Math.round(Number(order.amount_paid) * 100),
        notes: {
          order_number: order.order_number,
          approved_by: admin?.email || "Owner",
          reason,
        },
      });
      razorpayRefundId = refund.id;
    }

    await supabase
      .from("orders")
      .update({
        booking_status: razorpayRefundId ? "Refunded" : "Refund Pending",
        payment_state: razorpayRefundId ? "Refunded" : "Refund Pending",
        payment_status: razorpayRefundId ? "refunded" : "partially_paid",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    await supabase.from("refunds").upsert(
      {
        order_id: order.id,
        reason,
        refund_amount: Number(order.amount_paid || 0),
        status: razorpayRefundId ? "razorpay_initiated" : "approved",
        razorpay_refund_id: razorpayRefundId,
        approved_by_email: admin?.email || "Owner",
        approved_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    return NextResponse.json({
      success: true,
      razorpayRefundId,
      message: razorpayRefundId
        ? `Refund initiated via Razorpay (${razorpayRefundId}) and stock restored.`
        : "Refund approved and stock restored.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to process refund/cancellation" },
      { status: 500 }
    );
  }
}
