import crypto from "crypto";
import Razorpay from "razorpay";

export type RazorpayMode = "test" | "live";

export function getRazorpayMode(): RazorpayMode {
  return process.env.RAZORPAY_MODE === "live" ? "live" : "test";
}

export function getRazorpayCredentials(): {
  mode: RazorpayMode;
  keyId: string;
  keySecret: string;
} {
  const mode = getRazorpayMode();

  if (mode === "live") {
    const keyId = process.env.RAZORPAY_LIVE_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_LIVE_KEY_ID || "";
    const keySecret = process.env.RAZORPAY_LIVE_KEY_SECRET || "";
    if (!keyId.startsWith("rzp_live_") || !keySecret) {
      throw new Error("RAZORPAY_MODE=live requires valid rzp_live_ credentials.");
    }
    return { mode, keyId, keySecret };
  }

  const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
  if (!keyId || !keySecret || keyId.includes("YourRazorpay") || keySecret.includes("YourRazorpay")) {
    throw new Error("Razorpay test credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured.");
  }
  return { mode, keyId, keySecret };
}

export function getRazorpayPublicKeyId(): string {
  const { keyId } = getRazorpayCredentials();
  return keyId;
}

export function getRazorpayClient(): Razorpay {
  const { keyId, keySecret } = getRazorpayCredentials();
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const { keySecret } = getRazorpayCredentials();
  if (!keySecret || !params.orderId || !params.paymentId || !params.signature) {
    return false;
  }

  const body = `${params.orderId}|${params.paymentId}`;
  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(body)
    .digest("hex");

  if (expectedSignature.length !== params.signature.length) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(expectedSignature, "utf-8"),
    Buffer.from(params.signature, "utf-8")
  );
}

export function verifyRazorpayWebhookSignature(rawBody: string, signature: string | null): boolean {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || "";
  if (!webhookSecret || webhookSecret.includes("YourRazorpay") || !signature) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");

  if (expectedSignature.length !== signature.length) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(expectedSignature, "utf-8"),
    Buffer.from(signature, "utf-8")
  );
}

export function isRazorpayConfigured(): boolean {
  try {
    getRazorpayCredentials();
    return true;
  } catch {
    return false;
  }
}
