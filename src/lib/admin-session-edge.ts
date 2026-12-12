export const ADMIN_SESSION_COOKIE = "anil_admin_session";

export interface EdgeAdminSessionPayload {
  userId: string;
  email: string;
  name: string;
  role: "owner" | "super_admin" | "admin";
  authSource: "supabase" | "env_admin";
  exp: number;
  iat: number;
}

function toBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): string {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function timingSafeEqualString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Edge-compatible HMAC-SHA256 verification for `anil_admin_session`.
 * Matches `createAdminToken` in `src/lib/admin-auth.ts`.
 */
export async function verifyAdminTokenEdge(
  token: string | undefined | null
): Promise<EdgeAdminSessionPayload | null> {
  try {
    if (!token || typeof token !== "string" || !token.includes(".")) {
      return null;
    }

    const secret = process.env.ADMIN_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!secret) {
      return null;
    }

    const parts = token.split(".");
    if (parts.length !== 2) return null;

    const [encodedPayload, providedSignature] = parts;
    if (!encodedPayload || !providedSignature) return null;

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );

    const signatureBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(encodedPayload));
    const expectedSignature = toBase64Url(signatureBuffer);

    if (!timingSafeEqualString(providedSignature, expectedSignature)) {
      return null;
    }

    const payload = JSON.parse(fromBase64Url(encodedPayload)) as EdgeAdminSessionPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < now) {
      return null;
    }

    if (payload.role !== "owner" && payload.role !== "admin" && payload.role !== "super_admin") {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}
