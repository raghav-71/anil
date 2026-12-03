"use client";

import React, { useState, useEffect } from "react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { CreditCard, RefreshCw } from "lucide-react";

export const dynamic = "force-dynamic";

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadPayments = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/payments", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setPayments(d.payments || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, []);

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between border-b border-[#E8D5C5] pb-5">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B597B]">
            Verified Payment Ledger
          </span>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#493129]">
            Payments &amp; Advance Records
          </h1>
        </div>
        <button
          type="button"
          onClick={loadPayments}
          className="px-4 py-2 rounded-full bg-[#FFFAF5] border border-[#E8D5C5] text-xs font-bold inline-flex items-center gap-2"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FFDEC7]/60 text-[#493129] uppercase text-[10px]">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Booking ID</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">Gateway / Method</th>
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8D5C5] bg-white">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#806D63]">
                    <CreditCard className="w-6 h-6 mx-auto mb-1 text-[#8B597B]" />
                    No verified booking payments recorded yet.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 text-[#806D63]">{formatDate(p.created_at)}</td>
                    <td className="py-3 px-4 font-mono font-bold">
                      #{p.orders?.order_number || p.order_id}
                    </td>
                    <td className="py-3 px-4">{p.orders?.customer_name || "Customer"}</td>
                    <td className="py-3 px-4 font-semibold">{p.payment_stage}</td>
                    <td className="py-3 px-4 uppercase">
                      {p.gateway} {p.in_store_method ? `(${p.in_store_method})` : ""}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px]">
                      {p.razorpay_payment_id || "-"}
                    </td>
                    <td className="py-3 px-4 font-bold">{p.status}</td>
                    <td className="py-3 px-4 text-right font-bold text-[#493129]">
                      {formatCurrency(Number(p.amount || 0))}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
