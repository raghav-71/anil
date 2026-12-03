import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      valid: false,
      discontinued: true,
      error:
        "Home delivery has been discontinued. Anil Communication & Zerox operates exclusively via Online Booking & In-Store Collection at Bagalkot Main Road, Pant Nagar, Near Canara Bank, PIN 591103.",
    },
    { status: 410 }
  );
}
