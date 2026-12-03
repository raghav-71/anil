import { NextRequest, NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";
import { getServiceSupabase } from "@/lib/supabase/server";
import { dispatchWhatsAppNotification } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

/**
 * Razorpay Webhook Handler (Idempotent & Supabase-backed)
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature");

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      return NextResponse.json({ error: "Invalid or missing webhook signature" }, { status: 400 });
    }

    const payload = JSON.parse(rawBody);
    const eventType: string = payload.event || "unknown";
    const paymentEntity = payload.payload?.payment?.entity;
    const refundEntity = payload.payload?.refund?.entity;
    const orderEntity = payload.payload?.order?.entity;

    const paymentId: string | undefined = paymentEntity?.id || refundEntity?.payment_id;
    const razorpayOrderId: string | undefined = paymentEntity?.order_id || orderEntity?.id;
    const eventId =
      req.headers.get("x-razorpay-event-id") ||
      `${eventType}_${paymentId || razorpayOrderId || Date.now()}`;

    const supabase = getServiceSupabase();

    // 1. Idempotency check
    const { data: existingEvent } = await supabase
      .from("webhook_events")
      .select("event_id")
      .eq("event_id", eventId)
      .maybeSingle();

    if (existingEvent) {
      return NextResponse.json({ status: "ok", duplicate: true });
    }

    await supabase.from("webhook_events").insert({
      event_id: eventId,
      event_type: eventType,
      razorpay_order_id: razorpayOrderId || null,
      razorpay_payment_id: paymentId || null,
      status: "processed",
      payload,
    });

    // 2. Reconcile state in Supabase
    if (eventType === "payment.captured" || eventType === "order.paid") {
      if (paymentId) {
        await supabase
          .from("booking_payments")
          .update({ status: "captured" })
          .eq("razorpay_payment_id", paymentId);
      }
      if (razorpayOrderId) {
        const { data: order } = await supabase
          .from("orders")
          .select("order_number, customer_name, amount_paid, balance_due, booking_status")
          .eq("razorpay_order_id", razorpayOrderId)
          .maybeSingle();

        if (order) {
          dispatchWhatsAppNotification({
            eventType: "payment_verified",
            dedupKey: `wh_captured_${paymentId}`,
            title: `Webhook Confirmed: #${order.order_number}`,
            details: {
              bookingId: order.order_number,
              customer: order.customer_name,
              paymentId: paymentId || "N/A",
              amountCaptured: `₹${((paymentEntity?.amount || 0) / 100).toLocaleString("en-IN")}`,
            },
          }).catch(() => {});
        }
      }
    } else if (eventType === "payment.failed" && razorpayOrderId) {
      await supabase
        .from("orders")
        .update({
          payment_state: "Payment Failed",
          payment_status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("razorpay_order_id", razorpayOrderId)
        .eq("booking_status", "Pending Payment");
    } else if (
      (eventType === "refund.processed" || eventType === "refund.created") &&
      refundEntity?.payment_id
    ) {
      const targetStatus = eventType === "refund.processed" ? "refunded" : "razorpay_initiated";
      await supabase
        .from("refunds")
        .update({
          status: targetStatus,
          razorpay_refund_id: refundEntity.id,
          processed_at: eventType === "refund.processed" ? new Date().toISOString() : null,
        })
        .eq("razorpay_refund_id", refundEntity.id);

      if (eventType === "refund.processed") {
        const { data: payRow } = await supabase
          .from("booking_payments")
          .select("order_id")
          .eq("razorpay_payment_id", refundEntity.payment_id)
          .maybeSingle();

        if (payRow?.order_id) {
          await supabase
            .from("orders")
            .update({
              payment_state: "Refunded",
              payment_status: "refunded",
              booking_status: "Refunded",
              updated_at: new Date().toISOString(),
            })
            .eq("id", payRow.order_id);
        }
      }
    }

    return NextResponse.json({ status: "ok", received: true });
  } catch (err: any) {
    console.error("[Razorpay Webhook Error]:", err);
    return NextResponse.json({ error: err?.message || "Webhook error" }, { status: 500 });
  }
}
