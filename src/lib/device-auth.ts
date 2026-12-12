import crypto from "crypto";
import { getAdminStateKV } from "@/lib/cf-kv";

const KV_DEVICE_ID_PREFIX = "device:id:";
const KV_DEVICE_TOKEN_PREFIX = "device:token:";
const KV_LOG_PREFIX = "devicelog:";
const KV_LOG_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

export interface TrustedDevice {
  id: string;
  token: string;
  deviceName: string;
  fingerprint: string;
  enrolledAt: string;
  lastUsedAt: string;
  isRevoked: boolean;
  enrolledBy: string;
  ipAddress?: string;
}

export interface AccessAttemptLog {
  id: string;
  timestamp: string;
  deviceToken?: string;
  ipAddress: string;
  success: boolean;
  reason?: string;
}

// In-Memory & Persistent Device Store
class DeviceAuthManager {
  private devices: TrustedDevice[] = [
    {
      id: "dev-shop-counter-primary",
      token: "tok_anil_shop_primary_admin_terminal_2026_xyz982",
      deviceName: "Anil Shop Primary Admin Workstation (Dell All-in-One)",
      fingerprint: "fp_dell_admin_workstation_01",
      enrolledAt: "2026-01-10T09:00:00Z",
      lastUsedAt: new Date().toISOString(),
      isRevoked: false,
      enrolledBy: "Shop Owner",
      ipAddress: "192.168.1.100",
    },
  ];

  private accessLogs: AccessAttemptLog[] = [];
  private getOwnerMasterPasskey(): string {
    return process.env.ADMIN_PIN || process.env.ADMIN_SESSION_SECRET || "";
  }

  public isDeviceAuthorized(token?: string | null): { authorized: boolean; device?: TrustedDevice; reason?: string } {
    if (!token) {
      return { authorized: false, reason: "No device security token presented. This computer is unregistered." };
    }

    const device = this.devices.find((d) => d.token === token);
    if (!device) {
      return { authorized: false, reason: "Unrecognized device signature. Access denied by shop owner policy." };
    }

    if (device.isRevoked) {
      return { authorized: false, reason: "This device registration has been revoked by the Super Admin." };
    }

    device.lastUsedAt = new Date().toISOString();
    return { authorized: true, device };
  }

  public enrollDevice(params: {
    masterPasskey: string;
    deviceName: string;
    enrolledBy: string;
    ipAddress?: string;
  }): { success: boolean; token?: string; device?: TrustedDevice; error?: string } {
    const validKey = this.getOwnerMasterPasskey();
    if (!validKey || params.masterPasskey.trim() !== validKey) {
      return { success: false, error: "Invalid Owner Master Passkey. Device enrollment refused." };
    }

    const token = `tok_${crypto.randomBytes(24).toString("hex")}`;
    const device: TrustedDevice = {
      id: `dev-${Date.now()}`,
      token,
      deviceName: params.deviceName.trim() || "Shop Billing Computer",
      fingerprint: `fp_${crypto.randomBytes(8).toString("hex")}`,
      enrolledAt: new Date().toISOString(),
      lastUsedAt: new Date().toISOString(),
      isRevoked: false,
      enrolledBy: params.enrolledBy,
      ipAddress: params.ipAddress || "127.0.0.1",
    };

    this.devices.push(device);
    this.logAttempt({
      deviceToken: token,
      ipAddress: params.ipAddress || "127.0.0.1",
      success: true,
      reason: `New device enrolled: ${device.deviceName}`,
    });

    return { success: true, token, device };
  }

  public revokeDevice(deviceId: string): boolean {
    const dev = this.devices.find((d) => d.id === deviceId);
    if (!dev) return false;
    dev.isRevoked = true;
    return true;
  }

  public getTrustedDevices(): TrustedDevice[] {
    return this.devices;
  }

  public getAccessLogs(): AccessAttemptLog[] {
    return this.accessLogs.slice(-50);
  }

  public logAttempt(log: Omit<AccessAttemptLog, "id" | "timestamp">) {
    this.accessLogs.unshift({
      id: `log-${Date.now()}-${Math.random().toString(36).substring(7)}`,
      timestamp: new Date().toISOString(),
      ...log,
    });
  }

  private async ensureSeededInKV(): Promise<void> {
    const kv = await getAdminStateKV();
    if (!kv) return;
    const primary = this.devices[0];
    if (!primary) return;
    const existing = await kv.get(`${KV_DEVICE_ID_PREFIX}${primary.id}`, "json");
    if (!existing) {
      await Promise.all([
        kv.put(`${KV_DEVICE_ID_PREFIX}${primary.id}`, JSON.stringify(primary)),
        kv.put(`${KV_DEVICE_TOKEN_PREFIX}${primary.token}`, JSON.stringify({ deviceId: primary.id })),
      ]);
    }
  }

  public async isDeviceAuthorizedAsync(
    token?: string | null
  ): Promise<{ authorized: boolean; device?: TrustedDevice; reason?: string }> {
    if (!token) {
      return { authorized: false, reason: "No device security token presented. This computer is unregistered." };
    }
    const kv = await getAdminStateKV();
    if (!kv) {
      return this.isDeviceAuthorized(token);
    }
    await this.ensureSeededInKV();
    const tokenRef = (await kv.get(`${KV_DEVICE_TOKEN_PREFIX}${token}`, "json")) as { deviceId?: string } | null;
    if (!tokenRef?.deviceId) {
      return { authorized: false, reason: "Unrecognized device signature. Access denied by shop owner policy." };
    }
    const device = (await kv.get(`${KV_DEVICE_ID_PREFIX}${tokenRef.deviceId}`, "json")) as TrustedDevice | null;
    if (!device) {
      return { authorized: false, reason: "Unrecognized device signature. Access denied by shop owner policy." };
    }
    if (device.isRevoked) {
      return { authorized: false, reason: "This device registration has been revoked by the Super Admin." };
    }
    device.lastUsedAt = new Date().toISOString();
    await kv.put(`${KV_DEVICE_ID_PREFIX}${device.id}`, JSON.stringify(device));
    return { authorized: true, device };
  }

  public async enrollDeviceAsync(params: {
    masterPasskey: string;
    deviceName: string;
    enrolledBy: string;
    ipAddress?: string;
  }): Promise<{ success: boolean; token?: string; device?: TrustedDevice; error?: string }> {
    const validKey = this.getOwnerMasterPasskey();
    if (!validKey || params.masterPasskey.trim() !== validKey) {
      return { success: false, error: "Invalid Owner Master Passkey. Device enrollment refused." };
    }
    const kv = await getAdminStateKV();
    if (!kv) {
      return this.enrollDevice(params);
    }
    await this.ensureSeededInKV();
    const token = `tok_${crypto.randomBytes(24).toString("hex")}`;
    const device: TrustedDevice = {
      id: `dev-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
      token,
      deviceName: params.deviceName.trim() || "Shop Billing Computer",
      fingerprint: `fp_${crypto.randomBytes(8).toString("hex")}`,
      enrolledAt: new Date().toISOString(),
      lastUsedAt: new Date().toISOString(),
      isRevoked: false,
      enrolledBy: params.enrolledBy,
      ipAddress: params.ipAddress || "127.0.0.1",
    };
    await Promise.all([
      kv.put(`${KV_DEVICE_ID_PREFIX}${device.id}`, JSON.stringify(device)),
      kv.put(`${KV_DEVICE_TOKEN_PREFIX}${device.token}`, JSON.stringify({ deviceId: device.id })),
    ]);
    await this.logAttemptAsync({
      deviceToken: token,
      ipAddress: params.ipAddress || "127.0.0.1",
      success: true,
      reason: `New device enrolled: ${device.deviceName}`,
    });
    return { success: true, token, device };
  }

  public async revokeDeviceAsync(deviceId: string): Promise<boolean> {
    const kv = await getAdminStateKV();
    if (!kv) {
      return this.revokeDevice(deviceId);
    }
    await this.ensureSeededInKV();
    const dev = (await kv.get(`${KV_DEVICE_ID_PREFIX}${deviceId}`, "json")) as TrustedDevice | null;
    if (!dev) return false;
    dev.isRevoked = true;
    await Promise.all([
      kv.put(`${KV_DEVICE_ID_PREFIX}${dev.id}`, JSON.stringify(dev)),
      kv.delete(`${KV_DEVICE_TOKEN_PREFIX}${dev.token}`),
    ]);
    return true;
  }

  public async getTrustedDevicesAsync(): Promise<TrustedDevice[]> {
    const kv = await getAdminStateKV();
    if (!kv || typeof kv.list !== "function") {
      return this.getTrustedDevices();
    }
    await this.ensureSeededInKV();
    const listed = await kv.list({ prefix: KV_DEVICE_ID_PREFIX, limit: 100 });
    const items = await Promise.all(
      listed.keys.map((k) => kv.get(k.name, "json") as Promise<TrustedDevice | null>)
    );
    return items.filter((d): d is TrustedDevice => Boolean(d));
  }

  public async getAccessLogsAsync(): Promise<AccessAttemptLog[]> {
    const kv = await getAdminStateKV();
    if (!kv || typeof kv.list !== "function") {
      return this.getAccessLogs();
    }
    const listed = await kv.list({ prefix: KV_LOG_PREFIX, limit: 50 });
    const items = await Promise.all(
      listed.keys.map((k) => kv.get(k.name, "json") as Promise<AccessAttemptLog | null>)
    );
    return items.filter((l): l is AccessAttemptLog => Boolean(l));
  }

  public async logAttemptAsync(log: Omit<AccessAttemptLog, "id" | "timestamp">): Promise<void> {
    const kv = await getAdminStateKV();
    if (!kv) {
      this.logAttempt(log);
      return;
    }
    const now = Date.now();
    const reverseTs = String(9999999999999 - now).padStart(13, "0");
    const rand = crypto.randomBytes(3).toString("hex");
    const entry: AccessAttemptLog = {
      id: `log-${now}-${rand}`,
      timestamp: new Date(now).toISOString(),
      ...log,
    };
    await kv.put(`${KV_LOG_PREFIX}${reverseTs}_${rand}`, JSON.stringify(entry), {
      expirationTtl: KV_LOG_TTL_SECONDS,
    });
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __deviceAuthManager: DeviceAuthManager | undefined;
}

export const deviceAuth: DeviceAuthManager = globalThis.__deviceAuthManager || new DeviceAuthManager();
if (process.env.NODE_ENV !== "production") {
  globalThis.__deviceAuthManager = deviceAuth;
}

