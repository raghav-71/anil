import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase, getServiceSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/";
  }
  return rawNext;
}

export async function GET(req: NextRequest) {
  const { searchParams, origin } = new URL(req.url);
  const code = searchParams.get("code");
  const nextPath = sanitizeNextPath(searchParams.get("next"));
  const oauthError = searchParams.get("error_description") || searchParams.get("error");

  if (oauthError) {
    const rawCode = searchParams.get("error") || "";
    const friendly =
      rawCode === "access_denied"
        ? "Google sign-in was cancelled. Click Continue with Google to try again."
        : oauthError;
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(friendly)}`
    );
  }

  if (!code) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent("Missing authentication authorization code.")}`
    );
  }

  try {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data?.user) {
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent(error?.message || "Google sign-in failed.")}`
      );
    }

    // Ensure customer profile exists in Supabase `profiles` with strict 'customer' role
    try {
      const service = getServiceSupabase();
      const user = data.user;
      const email = (user.email || "").trim().toLowerCase();
      const fullName =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        email.split("@")[0] ||
        "Customer";
      const avatarUrl = user.user_metadata?.avatar_url || user.user_metadata?.picture || null;

      // Check by auth_user_id first, then by email to avoid duplicate profiles
      const { data: byAuthId } = await service
        .from("profiles")
        .select("id, auth_user_id, role_id")
        .eq("auth_user_id", user.id)
        .maybeSingle();

      const { data: byEmail } = !byAuthId && email
        ? await service
            .from("profiles")
            .select("id, auth_user_id, role_id")
            .eq("email", email)
            .maybeSingle()
        : { data: null };

      const existingProfile = byAuthId || byEmail;

      if (!existingProfile) {
        const { data: customerRole } = await service
          .from("roles")
          .select("id")
          .eq("name", "customer")
          .single();

        await service.from("profiles").insert({
          auth_user_id: user.id,
          role_id: customerRole?.id || null,
          full_name: fullName,
          email,
          avatar_url: avatarUrl,
          is_active: true,
          updated_at: new Date().toISOString(),
        });
      } else {
        // Restore/link auth_user_id if missing and refresh display info, never altering role_id
        await service
          .from("profiles")
          .update({
            auth_user_id: existingProfile.auth_user_id || user.id,
            full_name: fullName,
            avatar_url: avatarUrl,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existingProfile.id);
      }
    } catch (profileErr) {
      console.warn("[Auth Callback] Profile sync warning:", profileErr);
    }

    return NextResponse.redirect(`${origin}${nextPath}`);
  } catch (err: any) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(err?.message || "Authentication callback error.")}`
    );
  }
}
