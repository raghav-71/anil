import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase, getServiceSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const serverClient = await createServerSupabase();
    const {
      data: { user },
      error: authErr,
    } = await serverClient.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized. Authentication required." }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.replace(/\D/g, "").slice(0, 15) : null;

    const supabase = getServiceSupabase();
    const { data: roleData } = await supabase
      .from("roles")
      .select("id")
      .eq("name", "customer")
      .single();

    const email = (user.email || "").trim().toLowerCase();
    const resolvedName =
      fullName ||
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      email.split("@")[0] ||
      "Customer";

    const { data: existing } = await supabase
      .from("profiles")
      .select("id, role_id")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (existing) {
      const { data, error } = await supabase
        .from("profiles")
        .update({
          full_name: resolvedName,
          phone: phone || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .select()
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ success: true, profile: data });
    }

    const { data, error } = await supabase
      .from("profiles")
      .upsert(
        {
          auth_user_id: user.id,
          role_id: roleData?.id || null,
          email,
          full_name: resolvedName,
          phone: phone || null,
          avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
          is_active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "email" }
      )
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, profile: data });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to synchronize profile" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const serverClient = await createServerSupabase();
    const {
      data: { user },
      error: authErr,
    } = await serverClient.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = getServiceSupabase();
    const { data, error } = await supabase
      .from("profiles")
      .select("*, role:roles(name)")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json({ success: false, profile: null });
    }

    return NextResponse.json({ success: true, profile: data });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message }, { status: 500 });
  }
}
