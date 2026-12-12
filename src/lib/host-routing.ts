export const HOST_MODE_HEADER = "x-anil-host-mode";

export function normalizeHostname(hostHeader: string | null | undefined): string {
  if (!hostHeader) return "";
  return hostHeader.split(":")[0].trim().toLowerCase();
}

export function isLocalHostname(hostHeader: string | null | undefined): boolean {
  const host = normalizeHostname(hostHeader);
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host.endsWith(".localhost")
  ) {
    return true;
  }
  if (process.env.ALLOW_LAN_DEV === "true") {
    return (
      host.startsWith("192.168.") ||
      host.startsWith("10.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    );
  }
  return false;
}

export function isAdminHost(hostHeader: string | null | undefined): boolean {
  const host = normalizeHostname(hostHeader);
  if (!host) return false;

  const configuredAdminHost = normalizeHostname(process.env.NEXT_PUBLIC_ADMIN_HOST);
  if (configuredAdminHost) {
    // Exact match against configured admin host; allow admin.localhost only in local dev
    if (host === configuredAdminHost) return true;
    return host === "admin.localhost" && isLocalHostname(host);
  }

  // When NEXT_PUBLIC_ADMIN_HOST is not configured yet, restrict admin subdomain matching to *.localhost
  return host === "admin.localhost";
}

export function shouldBlockAdminOnStorefront(hostHeader: string | null | undefined): boolean {
  if (isAdminHost(hostHeader)) return false;
  if (process.env.ENFORCE_ADMIN_HOST === "true") return true;
  return !isLocalHostname(hostHeader);
}
