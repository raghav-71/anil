"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { BUSINESS } from "@/lib/business-config";
import {
  MapPin,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Store,
  CheckCircle2,
} from "lucide-react";

function sanitizeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

function GoogleLoginContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const nextPath = sanitizeNext(searchParams.get("next"));
  const urlError = searchParams.get("error");
  const setupRequired = searchParams.get("setup") === "required";

  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState<string | null>(urlError);

  const isConfigured = Boolean(
    supabase &&
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("your-supabase-project")
  );

  useEffect(() => {
    if (!supabase || setupRequired) {
      setCheckingSession(false);
      return;
    }

    supabase.auth
      .getUser()
      .then(({ data: { user } }: { data: { user: any } }) => {
        if (user) {
          router.replace(nextPath);
        } else {
          setCheckingSession(false);
        }
      })
      .catch(() => setCheckingSession(false));
  }, [nextPath, router, setupRequired]);

  const handleGoogleSignIn = async () => {
    if (!isConfigured || !supabase) {
      setError("Google OAuth / Supabase authentication is not configured yet.");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (oauthErr) {
        const msg = oauthErr.message || "";
        if (msg.toLowerCase().includes("provider is not enabled")) {
          throw new Error(
            "Google Sign-In is not enabled in Supabase Auth yet. Enable Google under Supabase Authentication -> Sign In / Providers -> Google and add your Google OAuth Client ID & Secret."
          );
        }
        throw new Error(msg);
      }
    } catch (err: any) {
      setError(
        err?.message ||
          "Unable to start Google Sign-In. Please verify Google OAuth is enabled in Supabase Auth."
      );
      setLoading(false);
    }
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#FFEDDB] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#8B597B] mx-auto" />
          <p className="text-xs font-medium text-[#493129]/70">Checking session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFEDDB] text-[#493129] flex flex-col justify-between p-4 sm:p-6">
      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-md bg-[#FFFAF5] border border-[#493129]/15 rounded-3xl p-7 sm:p-10 shadow-sm space-y-6">
          {/* Store Branding */}
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-[#493129] text-[#FFEDDB] flex items-center justify-center mx-auto">
              <Store className="w-7 h-7" />
            </div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#8B597B]">
              In-Store Product Booking &amp; Collection
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl text-[#493129] font-bold tracking-tight">
              {BUSINESS.name}
            </h1>
            <p className="text-xs text-[#493129]/75 leading-relaxed">
              Sign in with your Google account to browse our catalogue, book products with 10% advance or 100% online payment, and collect in-store.
            </p>
          </div>

          {/* Setup Requirement Notice (never bypasses auth) */}
          {(!isConfigured || setupRequired) && (
            <div className="p-4 rounded-2xl bg-[#FFDEC7]/70 border border-[#8B597B]/30 text-xs text-[#493129] space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-[#8B597B]">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>Google OAuth Setup Required</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#493129]/80">
                Supabase Google OAuth credentials must be configured in environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) and enabled under Supabase Auth Providers before customers can sign in.
              </p>
            </div>
          )}

          {/* Error Feedback */}
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Official Google OAuth Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading || !isConfigured || setupRequired}
            className="w-full py-3.5 px-5 rounded-full bg-[#493129] hover:bg-[#8B597B] disabled:opacity-50 text-[#FFEDDB] font-bold text-sm flex items-center justify-center gap-3 transition shadow-sm"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Redirecting to Google...</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#FFEDDB"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#EFA3A0"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FFDEC7"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#FFEDDB"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>Continue with Google</span>
              </>
            )}
          </button>

          {/* Key Highlights */}
          <div className="pt-2 border-t border-[#493129]/10 space-y-2 text-[11px] text-[#493129]/80">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#8B597B] flex-shrink-0" />
              <span>Reserve with 10% Advance or Pay 100% Online via Razorpay</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#8B597B] flex-shrink-0" />
              <span>Verified Stock Reservation &amp; Downloadable Collection Receipt</span>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#8B597B] flex-shrink-0 mt-0.5" />
              <span>Collection: {BUSINESS.address.full}</span>
            </div>
          </div>
        </div>
      </div>

      <footer className="text-center text-[11px] text-[#493129]/60 py-4">
        {BUSINESS.copyright()}
      </footer>
    </div>
  );
}

export default function CustomerLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FFEDDB] flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#8B597B]" />
        </div>
      }
    >
      <GoogleLoginContent />
    </Suspense>
  );
}
