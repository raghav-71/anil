import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase, getServiceSupabase } from "@/lib/supabase/server";
import { verifyAdminSession } from "@/lib/admin-auth";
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
      return NextResponse.json(
        { error: "Please sign in with Google before submitting an enquiry." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const name =
      (typeof body.name === "string" && body.name.trim()) ||
      user.user_metadata?.full_name ||
      user.email?.split("@")[0] ||
      "Customer";
    const phone = typeof body.phone === "string" ? body.phone.replace(/\D/g, "") : "";
    const email = (user.email || body.email || "").trim().toLowerCase();
    const productId = typeof body.productId === "string" && body.productId ? body.productId : null;
    const variantId = typeof body.variantId === "string" && body.variantId ? body.variantId : null;
    const productOfInterest =
      typeof body.productOfInterest === "string" ? body.productOfInterest.trim() : "General Enquiry";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const source = typeof body.source === "string" ? body.source : "website_enquiry";
    const isCallbackRequested = Boolean(body.isCallbackRequested);

    if (phone.length < 10 || !message) {
      return NextResponse.json(
        { error: "Please provide a valid 10-digit phone number and your enquiry message." },
        { status: 400 }
      );
    }

    const ticketNumber = `TCK-${Math.floor(100000 + Math.random() * 900000)}`;
    const supabase = getServiceSupabase();

    const { data: inserted, error: insertErr } = await supabase
      .from("customer_enquiries")
      .insert([
        {
          ticket_number: ticketNumber,
          user_id: user.id,
          product_id: productId,
          variant_id: variantId,
          name,
          phone,
          email,
          product_of_interest: productOfInterest,
          message,
          source,
          is_callback_requested: isCallbackRequested,
          status: "new",
        },
      ])
      .select()
      .single();

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 });
    }

    // Notify owner via WhatsApp & Gmail (queued cleanly even if credentials are not configured)
    dispatchWhatsAppNotification({
      eventType: isCallbackRequested ? "callback_requested" : "enquiry_submitted",
      dedupKey: `enq_wa_${ticketNumber}`,
      title: isCallbackRequested ? "Customer Callback Requested" : "New Customer Product Enquiry",
      details: {
        ticketNumber,
        customerName: name,
        email,
        phone: `+91 ${phone}`,
        product: productOfInterest,
        enquiry: message,
      },
    }).catch(() => {});

    dispatchOwnerEmailNotification({
      eventType: "enquiry_submitted",
      dedupKey: `enq_mail_${ticketNumber}`,
      subject: `[Enquiry #${ticketNumber}] ${productOfInterest} — ${name}`,
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
      bookingId: ticketNumber,
      productSummary: productOfInterest,
      enquiryText: message,
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      ticketNumber,
      enquiry: inserted,
      message: "Your enquiry has been saved and forwarded to Anil Communication & Zerox.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to submit enquiry" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const isAdmin = verifyAdminSession(req);
    const supabase = getServiceSupabase();

    if (isAdmin) {
      const { data, error } = await supabase
        .from("customer_enquiries")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ enquiries: data || [] });
    }

    // Customer: only return own enquiries
    const serverClient = await createServerSupabase();
    const {
      data: { user },
    } = await serverClient.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("customer_enquiries")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ enquiries: data || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!verifyAdminSession(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { id, status } = body;
    if (!id || !["new", "contacted", "resolved", "spam"].includes(status)) {
      return NextResponse.json({ error: "Invalid enquiry update payload" }, { status: 400 });
    }

    const supabase = getServiceSupabase();
    const { data, error } = await supabase
      .from("customer_enquiries")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true, enquiry: data });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message }, { status: 500 });
  }
}
