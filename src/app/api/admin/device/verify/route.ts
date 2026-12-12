import { NextRequest, NextResponse } from "next/server";
import { deviceAuth } from "@/lib/device-auth";
import { verifyAdminSession } from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  try {
    const { token } = await req.json();
    const result = await deviceAuth.isDeviceAuthorizedAsync(token);

    if (!result.authorized) {
      await deviceAuth.logAttemptAsync({
        deviceToken: token || "NONE",
        ipAddress:
          req.headers.get("cf-connecting-ip") ||
          req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
          "127.0.0.1",
        success: false,
        reason: result.reason,
      });
      return NextResponse.json(
        { authorized: false, reason: result.reason },
        { status: 403, headers: { "Cache-Control": "private, no-store, no-cache, must-revalidate" } }
      );
    }

    return NextResponse.json(
      { authorized: true, device: result.device },
      { headers: { "Cache-Control": "private, no-store, no-cache, must-revalidate" } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  if (!verifyAdminSession(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json(
    {
      devices: await deviceAuth.getTrustedDevicesAsync(),
      logs: await deviceAuth.getAccessLogsAsync(),
    },
    { headers: { "Cache-Control": "private, no-store, no-cache, must-revalidate" } }
  );
}

