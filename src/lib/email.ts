import nodemailer from "nodemailer";
import { getServiceSupabase } from "@/lib/supabase/server";
import { BUSINESS } from "./business-config";

export type OwnerEmailEventType =
  | "booking_confirmed"
  | "payment_verified"
  | "enquiry_submitted"
  | "cancellation_requested"
  | "collection_completed"
  | "test_email";

export interface OwnerEmailPayload {
  eventType: OwnerEmailEventType;
  dedupKey?: string;
  subject: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  bookingId?: string;
  productSummary?: string;
  paymentOption?: string;
  amountPaid?: number;
  balanceDue?: number;
  bookingStatus?: string;
  enquiryText?: string;
  paymentReference?: string;
}

export function getEmailConfig() {
  const ownerEmail =
    process.env.OWNER_NOTIFICATION_EMAIL || "anilsdayappanavar001@gmail.com";
  const gmailUser = process.env.GMAIL_USER || ownerEmail;
  const gmailClientId = process.env.GMAIL_CLIENT_ID || "";
  const gmailClientSecret = process.env.GMAIL_CLIENT_SECRET || "";
  const gmailRefreshToken = process.env.GMAIL_REFRESH_TOKEN || "";
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD || "";

  const hasOAuth2 = Boolean(
    gmailUser &&
      gmailClientId &&
      gmailClientSecret &&
      gmailRefreshToken &&
      !gmailClientId.includes("your_google")
  );
  const hasAppPassword = Boolean(
    gmailUser && gmailAppPassword && !gmailAppPassword.includes("your_16_char")
  );

  return {
    ownerEmail,
    gmailUser,
    hasOAuth2,
    hasAppPassword,
    isConfigured: hasOAuth2 || hasAppPassword,
    mode: hasOAuth2 ? "gmail_oauth2" : hasAppPassword ? "gmail_smtp_app_password" : "not_configured",
  };
}

function escapeHtml(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildHtmlTemplate(payload: OwnerEmailPayload): string {
  const timestamp = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  const rows: Array<[string, string]> = [];

  if (payload.bookingId) rows.push(["Booking ID", payload.bookingId]);
  if (payload.customerName) rows.push(["Customer Name", payload.customerName]);
  if (payload.customerEmail) rows.push(["Verified Email", payload.customerEmail]);
  if (payload.customerPhone) rows.push(["Phone", `+91 ${payload.customerPhone}`]);
  if (payload.productSummary) rows.push(["Product & Variant", payload.productSummary]);
  if (payload.paymentOption) rows.push(["Payment Option", payload.paymentOption]);
  if (payload.amountPaid !== undefined) {
    rows.push(["Amount Paid", `₹${Number(payload.amountPaid).toLocaleString("en-IN")}`]);
  }
  if (payload.balanceDue !== undefined) {
    rows.push(["Balance Due at Store", `₹${Number(payload.balanceDue).toLocaleString("en-IN")}`]);
  }
  if (payload.bookingStatus) rows.push(["Booking Status", payload.bookingStatus]);
  if (payload.paymentReference) rows.push(["Payment Reference", payload.paymentReference]);
  if (payload.enquiryText) rows.push(["Customer Enquiry", payload.enquiryText]);
  rows.push(["Timestamp (IST)", timestamp]);

  const rowsHtml = rows
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #e8d5c5;font-weight:600;color:#8b597b;width:180px;font-size:13px;">${escapeHtml(label)}</td>
          <td style="padding:10px 14px;border-bottom:1px solid #e8d5c5;color:#30241f;font-size:13px;">${escapeHtml(value)}</td>
        </tr>`
    )
    .join("");

  return `
  <div style="font-family:'Segoe UI',Arial,sans-serif;background:#ffeedb;padding:24px;">
    <div style="max-width:620px;margin:0 auto;background:#fffaf5;border:1px solid #e8d5c5;border-radius:16px;overflow:hidden;">
      <div style="background:#493129;color:#ffeedb;padding:20px 24px;">
        <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#efa3a0;font-weight:700;">
          ANIL COMMUNICATION &amp; ZEROX
        </div>
        <h2 style="margin:6px 0 0;font-size:18px;font-weight:700;color:#ffeedb;">
          ${escapeHtml(payload.subject)}
        </h2>
      </div>
      <div style="padding:20px 24px;">
        <table style="width:100%;border-collapse:collapse;background:#ffffff;border:1px solid #e8d5c5;border-radius:12px;">
          ${rowsHtml}
        </table>
        <p style="margin:18px 0 0;font-size:12px;color:#806d63;">
          Store Collection Location: ${escapeHtml(BUSINESS.address.full)}
        </p>
      </div>
    </div>
  </div>`;
}

async function createGmailTransporter() {
  const cfg = getEmailConfig();
  if (cfg.hasOAuth2) {
    return nodemailer.createTransport({
      service: "gmail",
      auth: {
        type: "OAuth2",
        user: cfg.gmailUser,
        clientId: process.env.GMAIL_CLIENT_ID,
        clientSecret: process.env.GMAIL_CLIENT_SECRET,
        refreshToken: process.env.GMAIL_REFRESH_TOKEN,
      },
    });
  }
  if (cfg.hasAppPassword) {
    return nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: cfg.gmailUser,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    });
  }
  return null;
}

async function recordEmailQueue(params: {
  dedupKey?: string;
  eventType: string;
  recipient: string;
  subject: string;
  payload: any;
  status: "pending" | "sent" | "failed" | "not_configured";
  error?: string;
  messageId?: string;
}) {
  try {
    const supabase = getServiceSupabase();
    await supabase.from("notification_queue").upsert(
      {
        channel: "gmail",
        event_type: params.eventType,
        dedup_key: params.dedupKey || null,
        recipient: params.recipient,
        subject: params.subject,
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
    console.warn("[Gmail Queue] Unable to persist notification_queue row:", err);
  }
}

export async function dispatchOwnerEmailNotification(
  payload: OwnerEmailPayload
): Promise<{ success: boolean; status: string; messageId?: string; error?: string }> {
  const cfg = getEmailConfig();
  const recipient = cfg.ownerEmail;

  if (!cfg.isConfigured) {
    const errMsg =
      "Gmail credentials (GMAIL_CLIENT_ID/SECRET/REFRESH_TOKEN or GMAIL_APP_PASSWORD) are not configured.";
    await recordEmailQueue({
      dedupKey: payload.dedupKey,
      eventType: payload.eventType,
      recipient,
      subject: payload.subject,
      payload,
      status: "not_configured",
      error: errMsg,
    });
    return { success: false, status: "not_configured", error: errMsg };
  }

  try {
    const transporter = await createGmailTransporter();
    if (!transporter) {
      throw new Error("Gmail transport initialization failed.");
    }

    const html = buildHtmlTemplate(payload);
    const info = await transporter.sendMail({
      from: `"ANIL COMMUNICATION & ZEROX" <${cfg.gmailUser}>`,
      to: recipient,
      subject: payload.subject,
      html,
    });

    await recordEmailQueue({
      dedupKey: payload.dedupKey,
      eventType: payload.eventType,
      recipient,
      subject: payload.subject,
      payload,
      status: "sent",
      messageId: info.messageId,
    });

    return { success: true, status: "sent", messageId: info.messageId };
  } catch (err: any) {
    const errMsg = err?.message || "Gmail delivery error";
    await recordEmailQueue({
      dedupKey: payload.dedupKey,
      eventType: payload.eventType,
      recipient,
      subject: payload.subject,
      payload,
      status: "failed",
      error: errMsg,
    });
    return { success: false, status: "failed", error: errMsg };
  }
}

export async function sendTestEmailNotification(
  targetEmail?: string
): Promise<{ success: boolean; status: string; error?: string; message: string }> {
  const cfg = getEmailConfig();
  const recipient = targetEmail || cfg.ownerEmail;
  const res = await dispatchOwnerEmailNotification({
    eventType: "test_email",
    dedupKey: `test_gmail_${Date.now()}`,
    subject: "Diagnostic Test Notification — Gmail Integration",
    customerName: "System Verification",
    customerEmail: recipient,
    bookingStatus: "Operational Check",
  });

  if (res.success) {
    return {
      success: true,
      status: "sent",
      message: `Test Gmail sent successfully to ${recipient}`,
    };
  }
  return {
    success: false,
    status: res.status,
    error: res.error,
    message:
      res.status === "not_configured"
        ? "Gmail API/SMTP credentials are not configured yet. Saved to notification_queue as not_configured."
        : `Gmail delivery failed: ${res.error}`,
  };
}
