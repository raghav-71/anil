"use client";

import React, { useState, useEffect } from "react";
import { Save, CheckCircle2, Mail, MessageSquare, Clock, MapPin } from "lucide-react";
import { BUSINESS } from "@/lib/business-config";

export const dynamic = "force-dynamic";

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [serviceStatus, setServiceStatus] = useState<any>(null);
  const [testResult, setTestResult] = useState<string | null>(null);

  const [form, setForm] = useState({
    storeName: BUSINESS.name as string,
    tagline: BUSINESS.tagline as string,
    phone: BUSINESS.phone.primary as string,
    email: "anilsdayappanavar001@gmail.com",
    collectionAddress: BUSINESS.address.full as string,
    reservationExpiryHours: 48,
    ownerNotificationEmail: "anilsdayappanavar001@gmail.com",
    ownerWhatsAppNumber: "919380124254",
    whatsappOrderAlertsEnabled: true,
  });

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((res) => res.json())
      .then((d) => {
        if (d.settings) setForm((prev) => ({ ...prev, ...d.settings }));
        if (d.status) setServiceStatus(d.status);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: form }),
      });
      if (res.ok) setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  const handleTestGmail = async () => {
    setTestResult("Sending test Gmail...");
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "test_email", email: form.ownerNotificationEmail }),
    });
    const d = await res.json();
    setTestResult(d.message || d.error);
  };

  const handleTestWhatsApp = async () => {
    setTestResult("Sending test WhatsApp...");
    const res = await fetch("/api/admin/whatsapp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "test_notification" }),
    });
    const d = await res.json();
    setTestResult(d.message || d.error);
  };

  if (loading) {
    return <div className="p-10 text-center text-xs text-[#8B597B]">Loading store settings...</div>;
  }

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-4xl mx-auto">
      <div className="border-b border-[#E8D5C5] pb-5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B597B]">
          Configuration
        </span>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#493129]">
          Store Collection &amp; Notification Settings
        </h1>
      </div>

      {saved && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>Settings saved to Supabase.</span>
        </div>
      )}

      {testResult && (
        <div className="p-3.5 rounded-2xl bg-[#FFFAF5] border border-[#8B597B]/30 text-[#493129] text-xs">
          {testResult}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6 text-xs">
        <div className="p-6 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] space-y-4">
          <h2 className="font-serif text-lg font-bold text-[#493129] flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#8B597B]" />
            <span>Store Collection &amp; Reservation Rules</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-semibold block mb-1">Store Name</label>
              <input
                value={form.storeName}
                onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-white border border-[#E8D5C5]"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#8B597B]" />
                <span>Reservation Expiry (Hours)</span>
              </label>
              <input
                type="number"
                min={1}
                max={720}
                value={form.reservationExpiryHours}
                onChange={(e) =>
                  setForm({ ...form, reservationExpiryHours: Number(e.target.value) || 48 })
                }
                className="w-full px-4 py-2.5 rounded-full bg-white border border-[#E8D5C5]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold block mb-1">Store Collection Address</label>
              <input
                value={form.collectionAddress}
                onChange={(e) => setForm({ ...form, collectionAddress: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-white border border-[#E8D5C5]"
              />
            </div>
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] space-y-4">
          <h2 className="font-serif text-lg font-bold text-[#493129]">Owner Notifications</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="font-semibold block flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#8B597B]" />
                <span>Owner Gmail</span>
              </label>
              <input
                type="email"
                value={form.ownerNotificationEmail}
                onChange={(e) => setForm({ ...form, ownerNotificationEmail: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-white border border-[#E8D5C5]"
              />
              <p className="text-[11px] text-[#806D63]">
                {serviceStatus?.email?.statusLabel || "Checking status..."}
              </p>
              <button
                type="button"
                onClick={handleTestGmail}
                className="px-4 py-1.5 rounded-full bg-[#FFDEC7] text-[#493129] font-bold"
              >
                Send Test Gmail
              </button>
            </div>

            <div className="space-y-2">
              <label className="font-semibold block flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#8B597B]" />
                <span>Owner WhatsApp Number</span>
              </label>
              <input
                value={form.ownerWhatsAppNumber}
                onChange={(e) => setForm({ ...form, ownerWhatsAppNumber: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-white border border-[#E8D5C5]"
              />
              <p className="text-[11px] text-[#806D63]">
                {serviceStatus?.whatsapp?.statusLabel || "Checking status..."}
              </p>
              <button
                type="button"
                onClick={handleTestWhatsApp}
                className="px-4 py-1.5 rounded-full bg-[#FFDEC7] text-[#493129] font-bold"
              >
                Send Test WhatsApp
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-7 py-3 rounded-full bg-[#493129] hover:bg-[#8B597B] text-[#FFEDDB] font-bold inline-flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? "Saving..." : "Save Store Settings"}</span>
        </button>
      </form>
    </div>
  );
}
