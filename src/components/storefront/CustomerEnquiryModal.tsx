"use client";

import React, { useState, useEffect } from "react";
import { MessageCircle, Send, CheckCircle2, X, Smartphone } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { BUSINESS } from "@/lib/business-config";

interface CustomerEnquiryModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultProduct?: string;
  productId?: string;
  variantId?: string;
}

export function CustomerEnquiryModal({
  isOpen,
  onClose,
  defaultProduct = "",
  productId,
  variantId,
}: CustomerEnquiryModalProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [productOfInterest, setProductOfInterest] = useState(defaultProduct);
  const [message, setMessage] = useState("");
  const [isCallback, setIsCallback] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setProductOfInterest(defaultProduct);
  }, [defaultProduct]);

  useEffect(() => {
    if (!isOpen || !supabase) return;
    supabase.auth.getUser().then(({ data: { user } }: { data: { user: any } }) => {
      if (user) {
        setName(
          (prev) =>
            prev ||
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            user.email?.split("@")[0] ||
            ""
        );
        setPhone((prev) => prev || (user.user_metadata?.phone || "").replace(/\D/g, ""));
      }
    });
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          productId,
          variantId,
          productOfInterest: productOfInterest || defaultProduct || "General Enquiry",
          message,
          isCallbackRequested: isCallback,
          source: productId ? "product_detail_modal" : "storefront_enquiry_modal",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit enquiry");
      }

      setSubmittedTicket(data.ticketNumber);
    } catch (err: any) {
      setError(err?.message || "Failed to submit enquiry.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#493129]/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-[#FFFAF5] border border-[#E8D5C5] rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Modal"
          className="absolute top-5 right-5 p-2 rounded-full text-[#806D63] hover:text-[#493129] hover:bg-[#FFEDDB]"
        >
          <X className="w-5 h-5" />
        </button>

        {submittedTicket ? (
          <div className="text-center py-4 space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#8B597B] px-3 py-1 bg-[#FFDEC7] rounded-full inline-block">
              Ticket ID: {submittedTicket}
            </span>
            <h3 className="font-serif text-2xl font-bold text-[#493129]">
              Enquiry Sent to Store Owner
            </h3>
            <p className="text-xs text-[#806D63] leading-relaxed">
              Thank you, <strong>{name}</strong>. Your enquiry has been saved and forwarded to{" "}
              {BUSINESS.name}. We will reach out on <strong>+91 {phone}</strong>.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmittedTicket(null);
                setMessage("");
                onClose();
              }}
              className="w-full py-3 rounded-full bg-[#493129] text-[#FFEDDB] text-xs font-bold hover:bg-[#8B597B] transition"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <div className="flex items-center gap-2 text-[#8B597B] font-bold uppercase tracking-wider mb-1">
                <Smartphone className="w-4 h-4" />
                <span>Product Enquiry</span>
              </div>
              <h3 className="font-serif text-2xl text-[#493129]">Ask Anil Communication &amp; Zerox</h3>
            </div>

            {error && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-[#493129] block mb-1">Your Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-full bg-white border border-[#E8D5C5]"
                />
              </div>
              <div>
                <label className="font-semibold text-[#493129] block mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit phone"
                  className="w-full px-3.5 py-2.5 rounded-full bg-white border border-[#E8D5C5]"
                />
              </div>
            </div>

            <div>
              <label className="font-semibold text-[#493129] block mb-1">Product</label>
              <input
                type="text"
                value={productOfInterest}
                onChange={(e) => setProductOfInterest(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-full bg-white border border-[#E8D5C5]"
              />
            </div>

            <div>
              <label className="font-semibold text-[#493129] block mb-1">Your Question / Message *</label>
              <textarea
                rows={3}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Ask about availability, colour/storage options, or store collection..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E8D5C5]"
              />
            </div>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isCallback}
                onChange={(e) => setIsCallback(e.target.checked)}
              />
              <span className="text-[#493129]">Request a phone callback from store owner</span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-full bg-[#493129] hover:bg-[#8B597B] text-[#FFEDDB] font-bold flex items-center justify-center gap-2 transition"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? "Sending..." : "Send Enquiry to Store"}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
