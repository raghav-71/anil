"use client";

import React, { useState, useEffect } from "react";
import { formatDate } from "@/lib/utils";
import { MessageSquare, RefreshCw } from "lucide-react";

export const dynamic = "force-dynamic";

export default function AdminEnquiriesPage() {
  const [enquiries, setEnquiries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadEnquiries = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/enquiries", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setEnquiries(d.enquiries || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEnquiries();
  }, []);

  const updateStatus = async (id: string, status: string) => {
    const res = await fetch("/api/enquiries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) loadEnquiries();
  };

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between border-b border-[#E8D5C5] pb-5">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B597B]">
            Customer Support
          </span>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#493129]">
            Customer Enquiries
          </h1>
        </div>
        <button
          type="button"
          onClick={loadEnquiries}
          className="px-4 py-2 rounded-full bg-[#FFFAF5] border border-[#E8D5C5] text-xs font-bold inline-flex items-center gap-2"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="space-y-3">
        {enquiries.length === 0 ? (
          <div className="p-10 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] text-center text-xs text-[#806D63]">
            <MessageSquare className="w-6 h-6 mx-auto mb-1 text-[#8B597B]" />
            No customer enquiries recorded yet.
          </div>
        ) : (
          enquiries.map((e) => (
            <div
              key={e.id}
              className="p-5 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-[#493129]">{e.ticket_number}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FFDEC7] text-[#493129] font-bold text-[10px]">
                    {e.status}
                  </span>
                  {e.is_callback_requested && (
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">
                      Callback Requested
                    </span>
                  )}
                </div>
                <p className="font-bold text-[#493129] text-sm">
                  {e.name} &bull; +91 {e.phone} {e.email ? `(${e.email})` : ""}
                </p>
                {e.product_of_interest && (
                  <p className="text-[#8B597B] font-semibold">Product: {e.product_of_interest}</p>
                )}
                <p className="text-[#30241F] bg-white p-3 rounded-2xl border border-[#E8D5C5] mt-1">
                  {e.message}
                </p>
                <p className="text-[10px] text-[#806D63]">{formatDate(e.created_at)}</p>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                <select
                  value={e.status}
                  onChange={(ev) => updateStatus(e.id, ev.target.value)}
                  className="px-3 py-2 rounded-full bg-white border border-[#E8D5C5] font-semibold"
                >
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="resolved">Resolved</option>
                  <option value="spam">Spam</option>
                </select>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
