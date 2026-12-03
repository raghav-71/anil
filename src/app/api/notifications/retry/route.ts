import { NextRequest, NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase/server";
import { dispatchOwnerEmailNotification } from "@/lib/email";
import { dispatchWhatsAppNotification } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!verifyAdminSession(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { notificationId } = body;

    const supabase = getServiceSupabase();
    let query = supabase
      .from("notification_queue")
      .select("*")
      .in("status", ["pending", "failed", "not_configured"])
      .order("created_at", { ascending: true })
      .limit(10);

    if (notificationId) {
      query = supabase.from("notification_queue").select("*").eq("id", notificationId);
    }

    const { data: items, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const results: Array<{ id: string; channel: string; status: string }> = [];

    for (const row of items || []) {
      const retryDedup = `${row.dedup_key || row.id}_retry_${Date.now()}`;
      if (row.channel === "gmail") {
        const res = await dispatchOwnerEmailNotification({
          ...(row.payload || {}),
          eventType: row.event_type,
          subject: row.subject || row.payload?.subject || "Notification Retry",
          dedupKey: retryDedup,
        });
        results.push({ id: row.id, channel: "gmail", status: res.status });
      } else if (row.channel === "whatsapp") {
        const res = await dispatchWhatsAppNotification({
          eventType: row.event_type,
          dedupKey: retryDedup,
          recipientNumber: row.recipient,
          title: row.payload?.title || row.subject || "Notification Retry",
          details: row.payload?.details || {},
        });
        results.push({ id: row.id, channel: "whatsapp", status: res.status });
      }
    }

    return NextResponse.json({ success: true, processed: results.length, results });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Retry failed" }, { status: 500 });
  }
}
