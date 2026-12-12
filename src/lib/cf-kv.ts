import { getCloudflareContext } from "@opennextjs/cloudflare";

export interface KVListResult {
  keys: Array<{ name: string; expiration?: number }>;
  list_complete: boolean;
  cursor?: string;
}

export interface KVNamespaceLike {
  get(key: string, type?: "text" | "json"): Promise<any>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
  list?: (options?: { prefix?: string; limit?: number; cursor?: string }) => Promise<KVListResult>;
}

/**
 * Safely resolves the Cloudflare `ADMIN_STATE_KV` binding when running inside
 * Cloudflare Workers / `wrangler dev`. Returns `null` during Next.js build or Node dev.
 */
export async function getAdminStateKV(): Promise<KVNamespaceLike | null> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    const kv = (ctx?.env as Record<string, any> | undefined)?.ADMIN_STATE_KV;
    if (kv && typeof kv.get === "function" && typeof kv.put === "function") {
      return kv as KVNamespaceLike;
    }
  } catch {
    // Outside Cloudflare Workers context (e.g., `next build` or `next start`)
  }
  return null;
}
