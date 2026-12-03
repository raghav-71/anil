import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      addresses: [],
      discontinued: true,
      message: "Delivery addresses are disabled under the In-Store Collection model.",
    },
    { status: 410 }
  );
}

export async function POST() {
  return NextResponse.json(
    { error: "Delivery addresses are disabled under the In-Store Collection model." },
    { status: 410 }
  );
}

export async function DELETE() {
  return NextResponse.json(
    { error: "Delivery addresses are disabled under the In-Store Collection model." },
    { status: 410 }
  );
}

export async function PATCH() {
  return NextResponse.json(
    { error: "Delivery addresses are disabled under the In-Store Collection model." },
    { status: 410 }
  );
}
