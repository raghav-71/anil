import { NextRequest, NextResponse } from "next/server";
import { verifyAdminSession, getAuthenticatedAdmin } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase/server";
import { dispatchWhatsAppNotification } from "@/lib/whatsapp";
import { dispatchOwnerEmailNotification } from "@/lib/email";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!verifyAdminSession(req)) {
    return NextResponse.json({ error: "Unauthorized. Owner session required." }, { status: 401 });
  }

  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { orderId, paymentMethod = "cash", paymentReference = "", notes = "" } = body;

    if (!orderId) {
      return NextResponse.json({ error: "Booking ID is required." }, { status: 400 });
    }

    const supabase = getServiceSupabase();
    const { data, error } = await supabase.rpc("confirm_store_collection_atomic", {
      p_order_id: orderId,
      p_owner_id: admin.userId.match(/^[0-9a-f-]{36}$/i) ? admin.userId : null,
      p_owner_email: admin.email,
      p_payment_method: paymentMethod,
      p_payment_ref: paymentReference,
      p_notes: notes,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const { data: updatedBooking } = await supabase
      .from("orders")
      .select("*, items:order_items(*)")
      .eq("id", (data as any)?.order_id || orderId)
      .single();

    if (updatedBooking) {
      const productSummary = (updatedBooking.items || [])
        .map((i: any) => `${i.product_title} x${i.quantity}`)
        .join(", ");

      dispatchWhatsAppNotification({
        eventType: "collection_completed",
        dedupKey: `collected_wa_${updatedBooking.order_number}`,
        title: `Store Collection Confirmed #${updatedBooking.order_number}`,
        details: {
          bookingId: updatedBooking.order_number,
          customer: updatedBooking.customer_name,
          phone: `+91 ${updatedBooking.customer_phone}`,
          product: productSummary,
          totalPaid: `₹${Number(updatedBooking.amount_paid).toLocaleString("en-IN")}`,
          collectionMethod: paymentMethod.toUpperCase(),
          status: "Collected",
        },
      }).catch(() => {});

      dispatchOwnerEmailNotification({
        eventType: "collection_completed",
        dedupKey: `collected_mail_${updatedBooking.order_number}`,
        subject: `[Collected] Booking #${updatedBooking.order_number} Handed Over In-Store`,
        customerName: updatedBooking.customer_name,
        customerEmail: updatedBooking.customer_email || "",
        customerPhone: updatedBooking.customer_phone,
        bookingId: updatedBooking.order_number,
        productSummary,
        amountPaid: Number(updatedBooking.amount_paid),
        balanceDue: 0,
        bookingStatus: "Collected",
        paymentReference: paymentReference || paymentMethod,
      }).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      booking: updatedBooking,
      message: "In-store collection confirmed and final receipt updated.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to confirm collection" },
      { status: 500 }
    );
  }
}
