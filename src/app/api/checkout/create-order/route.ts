import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST() {
  return NextResponse.json(
    {
      error:
        "Direct COD or unverified UTR checkout is disabled. Please reserve with 10% Advance or Pay 100% Online via Razorpay for In-Store Collection.",
    },
    { status: 410 }
  );
}
