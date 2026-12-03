import { NextRequest, NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { getWhatsAppConfig } from "@/lib/whatsapp";
import { getEmailConfig, sendTestEmailNotification } from "@/lib/email";
import { getServiceSupabase } from "@/lib/supabase/server";
import { BUSINESS } from "@/lib/business-config";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!verifyAdminSession(req)) {
    return NextResponse.json({ error: "Unauthorized. Admin session required." }, { status: 401 });
  }

  try {
    const supabase = getServiceSupabase();
    const { data: dbSettings } = await supabase
      .from("shop_settings")
      .select("*")
      .eq("id", "primary")
      .maybeSingle();

    const waConfig = getWhatsAppConfig();
    const emailConfig = getEmailConfig();

    const settings = {
      storeName: dbSettings?.store_name || BUSINESS.name,
      tagline: dbSettings?.tagline || BUSINESS.tagline,
      phone: dbSettings?.phone || BUSINESS.phone.primary,
      email: dbSettings?.email || emailConfig.ownerEmail,
      collectionAddress: dbSettings?.collection_address || BUSINESS.address.full,
      reservationExpiryHours: Number(dbSettings?.reservation_expiry_hours ?? 48),
      advancePercentage: Number(dbSettings?.advance_percentage ?? 10),
      ownerNotificationEmail: dbSettings?.owner_notification_email || emailConfig.ownerEmail,
      ownerWhatsAppNumber: dbSettings?.owner_whatsapp_number || waConfig.ownerNumber,
      whatsappOrderAlertsEnabled:
        dbSettings?.whatsapp_order_alerts_enabled !== undefined
          ? Boolean(dbSettings.whatsapp_order_alerts_enabled)
          : true,
    };

    return NextResponse.json({
      success: true,
      settings,
      status: {
        whatsapp: {
          isConfigured: waConfig.isConfigured,
          ownerNumber: settings.ownerWhatsAppNumber,
          apiVersion: waConfig.apiVersion,
          statusLabel: waConfig.isConfigured
            ? "Connected (Meta WhatsApp Cloud API)"
            : "Not Configured (Set WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID)",
        },
        email: {
          isConfigured: emailConfig.isConfigured,
          ownerEmail: settings.ownerNotificationEmail,
          mode: emailConfig.mode,
          statusLabel: emailConfig.isConfigured
            ? `Connected (${emailConfig.mode})`
            : "Not Configured (Set GMAIL_CLIENT_ID/SECRET/REFRESH_TOKEN or GMAIL_APP_PASSWORD)",
        },
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load settings" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!verifyAdminSession(req)) {
    return NextResponse.json({ error: "Unauthorized. Admin session required." }, { status: 401 });
  }

  try {
    const body = await req.json();

    if (body.action === "test_email") {
      const res = await sendTestEmailNotification(body.email);
      return NextResponse.json(res);
    }

    const s = body.settings || body;
    const supabase = getServiceSupabase();

    const { error } = await supabase.from("shop_settings").upsert({
      id: "primary",
      store_name: s.storeName || BUSINESS.name,
      tagline: s.tagline || BUSINESS.tagline,
      phone: s.phone || BUSINESS.phone.primary,
      email: s.email || "anilsdayappanavar001@gmail.com",
      address: s.collectionAddress || BUSINESS.address.full,
      collection_address: s.collectionAddress || BUSINESS.address.full,
      reservation_expiry_hours: Math.max(1, Number(s.reservationExpiryHours || 48)),
      advance_percentage: 10,
      owner_notification_email: s.ownerNotificationEmail || "anilsdayappanavar001@gmail.com",
      owner_whatsapp_number: s.ownerWhatsAppNumber || "919380124254",
      whatsapp_order_alerts_enabled: Boolean(s.whatsappOrderAlertsEnabled ?? true),
      updated_at: new Date().toISOString(),
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: "Store collection & notification settings saved in Supabase.",
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to save settings" }, { status: 500 });
  }
}
