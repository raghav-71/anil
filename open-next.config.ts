import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({
  // Using default OpenNext Cloudflare runtime without paid R2/DO cache bindings;
  // dynamic routes remain SSR and public catalog uses Cache-Control headers.
});
