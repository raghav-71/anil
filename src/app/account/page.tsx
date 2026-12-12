"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { supabase } from "@/lib/supabase/client";
import { useCart } from "@/lib/cart-context";
import { formatCurrency, formatDate } from "@/lib/utils";
import { User, CalendarCheck, LogOut, CheckCircle2, Loader2, Save } from "lucide-react";

export default function CustomerAccountPage() {
  const router = useRouter();
  const { resetSessionState } = useCart();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [bookings, setBookings] = useState<any[]>([]);

  useEffect(() => {
    async function load() {
      try {
        if (supabase) {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (user) {
            setUserEmail(user.email || "");
            setFullName(
              user.user_metadata?.full_name ||
                user.user_metadata?.name ||
                user.email?.split("@")[0] ||
                ""
            );
            setAvatarUrl(user.user_metadata?.avatar_url || user.user_metadata?.picture || null);
          }
        }

        const [profRes, bkRes] = await Promise.all([
          fetch("/api/auth/sync-profile", { cache: "no-store" }),
          fetch("/api/orders/user", { cache: "no-store" }),
        ]);

        if (profRes.ok) {
          const profData = await profRes.json();
          if (profData?.profile) {
            setFullName((prev) => profData.profile.full_name || prev);
            setPhone(profData.profile.phone || "");
          }
        }
        if (bkRes.ok) {
          const bkData = await bkRes.json();
          setBookings(bkData.bookings || []);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/auth/sync-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, phone }),
      });
      if (res.ok) {
        setSavedMsg("Profile updated successfully.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    resetSessionState();
    setBookings([]);
    setFullName("");
    setPhone("");
    setUserEmail("");
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.replace("/login");
    router.refresh();
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#FFEDDB]">
      <Navbar />
      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 py-10 w-full space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E8D5C5] pb-5">
          <div className="flex items-center gap-3.5">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={fullName}
                className="w-12 h-12 rounded-full border border-[#493129]/20"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#493129] text-[#FFEDDB] flex items-center justify-center">
                <User className="w-6 h-6" />
              </div>
            )}
            <div>
              <h1 className="font-serif text-2xl sm:text-3xl text-[#493129]">
                {fullName || "Customer Account"}
              </h1>
              <p className="text-xs text-[#806D63]">{userEmail}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FFFAF5] border border-[#E8D5C5] hover:bg-[#FFDEC7] text-xs font-bold text-[#493129] self-start sm:self-auto"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-[#8B597B]">
            <Loader2 className="w-6 h-6 animate-spin mx-auto" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Profile Form */}
            <form
              onSubmit={handleSaveProfile}
              className="lg:col-span-5 p-6 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] space-y-4 h-fit"
            >
              <h2 className="font-serif text-xl text-[#493129]">Profile Details</h2>
              {savedMsg && (
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{savedMsg}</span>
                </div>
              )}

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold text-[#493129] block mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-full bg-white border border-[#E8D5C5] text-[#493129]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#493129] block mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full px-4 py-2.5 rounded-full bg-white border border-[#E8D5C5] text-[#493129]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#493129] block mb-1">Google Email</label>
                  <input
                    type="email"
                    readOnly
                    value={userEmail}
                    className="w-full px-4 py-2.5 rounded-full bg-[#FFEDDB]/60 border border-[#E8D5C5] text-[#806D63]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-full bg-[#493129] hover:bg-[#8B597B] text-[#FFEDDB] text-xs font-bold flex items-center justify-center gap-2 transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? "Saving..." : "Save Contact Info"}</span>
              </button>
            </form>

            {/* Recent Bookings */}
            <div className="lg:col-span-7 p-6 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl text-[#493129]">Recent Store Bookings</h2>
                <Link
                  href="/orders"
                  className="text-xs font-bold text-[#8B597B] hover:underline"
                >
                  View All ({bookings.length})
                </Link>
              </div>

              {bookings.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#806D63] space-y-2">
                  <CalendarCheck className="w-8 h-8 text-[#8B597B] mx-auto" />
                  <p>No bookings found for your account yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {bookings.slice(0, 5).map((b) => (
                    <Link
                      key={b.id}
                      href="/orders"
                      className="block p-4 rounded-2xl bg-white border border-[#E8D5C5] hover:border-[#8B597B] transition text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-[#493129]">#{b.order_number}</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FFDEC7] text-[#493129] font-bold text-[10px]">
                          {b.booking_status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-1.5 text-[#806D63]">
                        <span>{formatDate(b.created_at)}</span>
                        <span>
                          Paid: <strong className="text-[#493129]">{formatCurrency(Number(b.amount_paid || 0))}</strong>
                          {Number(b.balance_due || 0) > 0 && (
                            <> &bull; Due at Store: {formatCurrency(Number(b.balance_due))}</>
                          )}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
