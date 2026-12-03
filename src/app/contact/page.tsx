"use client";

import React, { useState, useEffect } from "react";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { supabase } from "@/lib/supabase/client";
import { BUSINESS } from "@/lib/business-config";
import { MapPin, Phone, Send, CheckCircle2, MessageCircle } from "lucide-react";

const FAQ_ITEMS = [
  {
    q: "How does Online Booking & In-Store Collection work?",
    a: "Browse our catalogue, select your product, and choose either Option A (Reserve with 10% Advance) or Option B (Pay 100% Online). Once payment is verified, your unit is reserved in-store. Bring your Booking ID / Receipt to Anil Communication & Zerox to inspect and collect your product.",
  },
  {
    q: "Do you offer home delivery?",
    a: "No. Anil Communication & Zerox operates exclusively via Online Booking & In-Store Collection at Bagalkot Main Road, Pant Nagar, Near Canara Bank, PIN 591103.",
  },
  {
    q: "How do I pay the remaining 90% if I choose 10% Advance?",
    a: "You can pay the remaining 90% balance directly at the shop counter via Cash, UPI, or Card when you inspect and collect your reserved product.",
  },
  {
    q: "What if I want to cancel a reservation?",
    a: "Open 'My Bookings' and click Request Cancel. Our store owner will review your cancellation request and process any approved refund.",
  },
];

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [ticketId, setTicketId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    productOfInterest: "",
    query: "",
    isCallbackRequested: false,
  });

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data: { user } }: { data: { user: any } }) => {
      if (user) {
        setForm((prev) => ({
          ...prev,
          name:
            prev.name ||
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            user.email?.split("@")[0] ||
            "",
          phone: prev.phone || (user.user_metadata?.phone || "").replace(/\D/g, ""),
        }));
      }
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          productOfInterest: form.productOfInterest,
          message: form.query,
          isCallbackRequested: form.isCallbackRequested,
          source: "contact_page",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit enquiry");
      setTicketId(data.ticketNumber);
      setSubmitted(true);
    } catch (err: any) {
      setError(err?.message || "Failed to send enquiry.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#FFEDDB]">
      <Navbar />
      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-[10px] uppercase font-bold tracking-[0.25em] text-[#8B597B]">
            Product Enquiry &amp; Store Support
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl text-[#493129]">
            Contact Our Store
          </h1>
          <p className="text-xs sm:text-sm text-[#806D63]">
            Send a product enquiry directly to the shop owner via Gmail &amp; WhatsApp, or visit us for in-store collection.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-4">
            <div className="p-6 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] space-y-3 text-xs">
              <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-[#8B597B]">
                Collection Store Address
              </span>
              <div className="flex items-start gap-2.5 text-[#493129]">
                <MapPin className="w-4 h-4 text-[#8B597B] flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-serif font-bold text-base">{BUSINESS.name}</p>
                  <p className="mt-1 leading-relaxed">{BUSINESS.address.full}</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 pt-2 text-[#493129]">
                <Phone className="w-4 h-4 text-[#8B597B]" />
                <span className="font-mono font-bold">{BUSINESS.phone.primary}</span>
              </div>
              <a
                href={BUSINESS.whatsapp.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#493129] text-[#FFEDDB] font-bold hover:bg-[#8B597B] transition mt-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>

            <div className="p-6 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] space-y-3">
              <h2 className="font-serif text-lg text-[#493129]">Store Collection FAQs</h2>
              <div className="space-y-3 text-xs">
                {FAQ_ITEMS.map((item, i) => (
                  <div key={i} className="border-b border-[#E8D5C5]/70 pb-2.5 last:border-0">
                    <p className="font-bold text-[#493129]">{item.q}</p>
                    <p className="text-[#806D63] mt-1 leading-relaxed">{item.a}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="p-6 sm:p-10 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] space-y-5">
              <h2 className="font-serif text-2xl text-[#493129]">Send a Product Enquiry</h2>

              {submitted ? (
                <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2 text-xs">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    <span>Enquiry Submitted (#{ticketId})</span>
                  </div>
                  <p>
                    Your enquiry has been saved and forwarded to the shop owner. We will contact you on +91 {form.phone}.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                  {error && (
                    <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800">
                      {error}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="font-semibold text-[#493129] block mb-1">Full Name *</label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-full bg-white border border-[#E8D5C5]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#493129] block mb-1">10-Digit Mobile *</label>
                      <input
                        type="tel"
                        required
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-full bg-white border border-[#E8D5C5]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-semibold text-[#493129] block mb-1">
                      Product Name / Model (Optional)
                    </label>
                    <input
                      type="text"
                      value={form.productOfInterest}
                      onChange={(e) => setForm({ ...form, productOfInterest: e.target.value })}
                      placeholder="e.g. Moto G37 Power, boAt Airdopes 156..."
                      className="w-full px-4 py-2.5 rounded-full bg-white border border-[#E8D5C5]"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-[#493129] block mb-1">Enquiry Message *</label>
                    <textarea
                      rows={4}
                      required
                      value={form.query}
                      onChange={(e) => setForm({ ...form, query: e.target.value })}
                      placeholder="Ask about price, stock, variants, or store collection timing..."
                      className="w-full px-4 py-3 rounded-2xl bg-white border border-[#E8D5C5]"
                    />
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isCallbackRequested}
                      onChange={(e) => setForm({ ...form, isCallbackRequested: e.target.checked })}
                    />
                    <span className="text-[#493129]">Request a phone callback</span>
                  </label>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 rounded-full bg-[#493129] hover:bg-[#8B597B] text-[#FFEDDB] font-bold flex items-center justify-center gap-2 transition"
                  >
                    <Send className="w-4 h-4" />
                    <span>{submitting ? "Sending..." : "Submit Enquiry"}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
