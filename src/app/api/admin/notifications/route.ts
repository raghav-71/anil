import { NextRequest, NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase/server";
import { getEmailConfig } from "@/lib/email";
import { getWhatsAppConfig } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!verifyAdminSession(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = getServiceSupabase();
    const { data, error } = await supabase
      .from("notification_queue")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(150);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      notifications: data || [],
      integrations: {
        gmail: getEmailConfig(),
        whatsapp: {
          isConfigured: getWhatsAppConfig().isConfigured,
          ownerNumber: getWhatsAppConfig().ownerNumber,
        },
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch notifications" },
      { status: 500 }
    );
  }
}
