import { getServiceSupabase } from "@/lib/supabase/server";

export type WhatsAppEventType =
  | "order_created"
  | "payment_verified"
  | "enquiry_submitted"
  | "callback_requested"
  | "cancellation_requested"
  | "collection_completed"
  | "low_stock_alert"
  | "test_message";

export interface WhatsAppNotificationPayload {
  eventType: WhatsAppEventType;
  dedupKey?: string;
  recipientNumber?: string;
  title: string;
  details: Record<string, any>;
  templateName?: string;
  templateParams?: string[];
}

export function getWhatsAppConfig() {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN || "";
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || "";
  const businessAccountId = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || "";
  const ownerNumber = process.env.WHATSAPP_OWNER_NUMBER || "919380124254";
  const apiVersion = process.env.WHATSAPP_API_VERSION || "v21.0";

  const isConfigured = Boolean(
    accessToken &&
      phoneNumberId &&
      !accessToken.includes("dummy") &&
      !accessToken.includes("your_permanent") &&
      !phoneNumberId.includes("your_meta")
  );

  return {
    accessToken,
    phoneNumberId,
    businessAccountId,
    ownerNumber,
    apiVersion,
    isConfigured,
  };
}

function formatNotificationText(payload: WhatsAppNotificationPayload): string {
  const timestamp = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  let body = `*ANIL COMMUNICATION & ZEROX*\n`;
  body += `*${payload.title}*\n`;
  body += `*Time:* ${timestamp}\n`;
  body += `--------------------------------\n`;

  for (const [key, value] of Object.entries(payload.details)) {
    if (value !== undefined && value !== null && value !== "") {
      const label = key
        .replace(/([A-Z])/g, " $1")
        .replace(/^./, (str) => str.toUpperCase());
      body += `*${label}:* ${value}\n`;
    }
  }

  body += `--------------------------------`;
  return body;
}

async function persistWhatsAppQueue(params: {
  dedupKey?: string;
  eventType: string;
  recipient: string;
  payload: any;
  status: "pending" | "sent" | "failed" | "not_configured";
  error?: string;
  messageId?: string;
}) {
  try {
    const supabase = getServiceSupabase();
    await supabase.from("notification_queue").upsert(
      {
        channel: "whatsapp",
        event_type: params.eventType,
        dedup_key: params.dedupKey || null,
        recipient: params.recipient,
        subject: params.payload?.title || params.eventType,
        payload: params.payload,
        status: params.status,
        attempt_count: 1,
        last_error: params.error || null,
        provider_message_id: params.messageId || null,
        sent_at: params.status === "sent" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "dedup_key" }
    );
  } catch (err) {
    console.warn("[WhatsApp Queue] Unable to persist notification_queue row:", err);
  }
}

export async function dispatchWhatsAppNotification(
  payload: WhatsAppNotificationPayload
): Promise<{ success: boolean; status: string; messageId?: string; error?: string }> {
  const config = getWhatsAppConfig();
  const recipient = payload.recipientNumber || config.ownerNumber;

  if (!config.isConfigured) {
    const errMsg =
      "WhatsApp Business Cloud API credentials (WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID) are not configured.";
    await persistWhatsAppQueue({
      dedupKey: payload.dedupKey,
      eventType: payload.eventType,
      recipient,
      payload: { title: payload.title, details: payload.details },
      status: "not_configured",
      error: errMsg,
    });
    return { success: false, status: "not_configured", error: errMsg };
  }

  // Deduplication check in Supabase notification_queue
  if (payload.dedupKey) {
    try {
      const supabase = getServiceSupabase();
      const { data: existing } = await supabase
        .from("notification_queue")
        .select("status")
        .eq("dedup_key", payload.dedupKey)
        .maybeSingle();
      if (existing?.status === "sent") {
        return { success: true, status: "duplicate_skipped" };
      }
    } catch {}
  }

  const endpoint = `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`;

  const requestBody = payload.templateName
    ? {
        messaging_product: "whatsapp",
        to: recipient,
        type: "template",
        template: {
          name: payload.templateName,
          language: { code: "en" },
          ...(payload.templateParams && payload.templateParams.length > 0
            ? {
                components: [
                  {
                    type: "body",
                    parameters: payload.templateParams.map((p) => ({
                      type: "text",
                      text: p,
                    })),
                  },
                ],
              }
            : {}),
        },
      }
    : {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "text",
        text: { preview_url: false, body: formatNotificationText(payload) },
      };

  try {
    let response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });

    let resData = await response.json();

    if (!response.ok && response.status >= 500) {
      await new Promise((r) => setTimeout(r, 1000));
      response = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });
      resData = await response.json();
    }

    if (!response.ok) {
      const errMsg = resData.error?.message || `WhatsApp API error ${response.status}`;
      await persistWhatsAppQueue({
        dedupKey: payload.dedupKey,
        eventType: payload.eventType,
        recipient,
        payload: { title: payload.title, details: payload.details },
        status: "failed",
        error: errMsg,
      });
      return { success: false, status: "failed", error: errMsg };
    }

    const messageId = resData.messages?.[0]?.id;
    await persistWhatsAppQueue({
      dedupKey: payload.dedupKey,
      eventType: payload.eventType,
      recipient,
      payload: { title: payload.title, details: payload.details },
      status: "sent",
      messageId,
    });

    return { success: true, status: "sent", messageId };
  } catch (err: any) {
    const errMsg = err?.message || "WhatsApp network error";
    await persistWhatsAppQueue({
      dedupKey: payload.dedupKey,
      eventType: payload.eventType,
      recipient,
      payload: { title: payload.title, details: payload.details },
      status: "failed",
      error: errMsg,
    });
    return { success: false, status: "failed", error: errMsg };
  }
}

export async function getWhatsAppNotificationLogs() {
  try {
    const supabase = getServiceSupabase();
    const { data, error } = await supabase
      .from("notification_queue")
      .select("*")
      .eq("channel", "whatsapp")
      .order("created_at", { ascending: false })
      .limit(50);
    if (!error && data) return data;
  } catch {}
  return [];
}
