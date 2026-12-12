import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase, getServiceSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const serverClient = await createServerSupabase();
    const {
      data: { user },
      error: authErr,
    } = await serverClient.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const bookingId = searchParams.get("id") || searchParams.get("orderNumber");

    const supabase = getServiceSupabase();
    let query = supabase
      .from("orders")
      .select("*, items:order_items(*)")
      .eq("user_id", user.id);

    if (bookingId) {
      query = query.or(`id.eq.${bookingId},order_number.eq.${bookingId}`);
    }

    const { data, error } = await query.order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      { success: true, bookings: data || [] },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to fetch bookings" }, { status: 500 });
  }
}
