"use client";

import React, { useState, useEffect, useCallback } from "react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { downloadBookingReceiptPdf } from "@/lib/receipt-generator";
import {
  Search,
  RefreshCw,
  CheckCircle2,
  X,
  Download,
  RotateCcw,
  Clock,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selected, setSelected] = useState<any | null>(null);
  const [collectMethod, setCollectMethod] = useState<"cash" | "upi" | "card">("upi");
  const [collectRef, setCollectRef] = useState("");
  const [collectNotes, setCollectNotes] = useState("");
  const [processing, setProcessing] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      const res = await fetch(`/api/orders?${params.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setBookings(d.bookings || []);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    const t = setTimeout(loadBookings, 200);
    return () => clearTimeout(t);
  }, [loadBookings]);

  const handleConfirmCollection = async () => {
    if (!selected) return;
    setProcessing(true);
    try {
      const res = await fetch("/api/admin/bookings/collect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: selected.id,
          paymentMethod: Number(selected.balance_due) > 0 ? collectMethod : "none",
          paymentReference: collectRef,
          notes: collectNotes,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Collection confirmation failed");
      setSelected(d.booking);
      loadBookings();
    } catch (err: any) {
      alert(err?.message || "Failed to confirm collection.");
    } finally {
      setProcessing(false);
    }
  };

  const handleReleaseOrRefund = async (action: "expire" | "cancel" | "approve_refund") => {
    if (!selected) return;
    const reason = prompt(`Enter reason for ${action}:`);
    if (!reason) return;
    setProcessing(true);
    try {
      const res = await fetch("/api/admin/bookings/refund", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: selected.id, action, reason }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Action failed");
      alert(d.message);
      setSelected(null);
      loadBookings();
    } catch (err: any) {
      alert(err?.message || "Action failed");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E8D5C5] pb-5">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B597B]">
            In-Store Collection Management
          </span>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#493129]">
            Customer Bookings
          </h1>
        </div>
        <button
          type="button"
          onClick={loadBookings}
          className="px-4 py-2 rounded-full bg-[#FFFAF5] border border-[#E8D5C5] text-xs font-bold inline-flex items-center gap-2 self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Search & Status Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8B597B]" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Booking ID, Customer Phone, Name, or Product..."
            className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-[#E8D5C5] text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-full bg-white border border-[#E8D5C5] text-xs font-semibold"
        >
          <option value="all">All Statuses</option>
          <option value="Reserved">Reserved</option>
          <option value="Awaiting Store Collection">Awaiting Store Collection</option>
          <option value="Collected">Collected</option>
          <option value="Cancellation Requested">Cancellation Requested</option>
          <option value="Cancelled">Cancelled</option>
          <option value="Refund Pending">Refund Pending</option>
          <option value="Refunded">Refunded</option>
          <option value="Expired">Expired</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FFDEC7]/60 text-[#493129] uppercase text-[10px]">
              <tr>
                <th className="py-3 px-4">Booking ID</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Products</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4 text-right">Paid</th>
                <th className="py-3 px-4 text-right">Balance Due</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8D5C5] bg-white">
              {bookings.map((b) => (
                <tr key={b.id} className="hover:bg-[#FFEDDB]/30">
                  <td className="py-3 px-4 font-mono font-bold">
                    #{b.order_number}
                    <div className="text-[10px] font-normal text-[#806D63]">
                      {formatDate(b.created_at)}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold">{b.customer_name}</div>
                    <div className="text-[10px] text-[#806D63]">+91 {b.customer_phone}</div>
                  </td>
                  <td className="py-3 px-4 max-w-[200px] truncate">
                    {(b.items || []).map((i: any) => `${i.product_title || i.product_name} x${i.quantity}`).join(", ")}
                  </td>
                  <td className="py-3 px-4 font-semibold">{b.booking_status}</td>
                  <td className="py-3 px-4">{b.payment_state}</td>
                  <td className="py-3 px-4 text-right font-bold">
                    {formatCurrency(Number(b.amount_paid || 0))}
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-[#8B597B]">
                    {formatCurrency(Number(b.balance_due || 0))}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setSelected(b)}
                      className="px-3 py-1.5 rounded-full bg-[#493129] text-[#FFEDDB] font-bold text-[11px]"
                    >
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Collection & Verification Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-[#493129]/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FFFAF5] border border-[#E8D5C5] rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E8D5C5] pb-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-[#493129]">
                  Booking #{selected.order_number}
                </h2>
                <p className="text-xs text-[#806D63]">
                  {selected.customer_name} &bull; +91 {selected.customer_phone} &bull; {selected.customer_email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 rounded-full hover:bg-[#FFDEC7]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-white border border-[#E8D5C5]">
                <span className="text-[10px] uppercase text-[#806D63] font-bold">Total Price</span>
                <p className="font-bold text-sm mt-0.5">{formatCurrency(Number(selected.grand_total))}</p>
              </div>
              <div className="p-3 rounded-2xl bg-white border border-[#E8D5C5]">
                <span className="text-[10px] uppercase text-[#806D63] font-bold">Paid Online</span>
                <p className="font-bold text-sm text-emerald-700 mt-0.5">
                  {formatCurrency(Number(selected.amount_paid || 0))}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-white border border-[#E8D5C5]">
                <span className="text-[10px] uppercase text-[#806D63] font-bold">Balance Due</span>
                <p className="font-bold text-sm text-[#8B597B] mt-0.5">
                  {formatCurrency(Number(selected.balance_due || 0))}
                </p>
              </div>
            </div>

            {/* Store Collection Confirmation */}
            {["Reserved", "Awaiting Store Collection"].includes(selected.booking_status) && (
              <div className="p-4 rounded-2xl bg-[#FFDEC7]/45 border border-[#E8D5C5] space-y-3 text-xs">
                <h3 className="font-bold text-[#493129] uppercase tracking-wider text-[11px]">
                  Confirm In-Store Collection
                </h3>
                {Number(selected.balance_due) > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">In-Store Balance Method</label>
                      <select
                        value={collectMethod}
                        onChange={(e) => setCollectMethod(e.target.value as any)}
                        className="w-full px-3 py-2 rounded-full bg-white border border-[#E8D5C5]"
                      >
                        <option value="upi">UPI</option>
                        <option value="cash">Cash</option>
                        <option value="card">Card</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Payment Ref / Notes</label>
                      <input
                        value={collectRef}
                        onChange={(e) => setCollectRef(e.target.value)}
                        placeholder="UPI Ref / Receipt note"
                        className="w-full px-3 py-2 rounded-full bg-white border border-[#E8D5C5]"
                      />
                    </div>
                  </div>
                )}
                <input
                  value={collectNotes}
                  onChange={(e) => setCollectNotes(e.target.value)}
                  placeholder="Optional handover notes (e.g. IMEI verified by customer)"
                  className="w-full px-3 py-2 rounded-full bg-white border border-[#E8D5C5]"
                />
                <button
                  type="button"
                  disabled={processing}
                  onClick={handleConfirmCollection}
                  className="w-full py-3 rounded-full bg-[#493129] hover:bg-[#8B597B] text-[#FFEDDB] font-bold flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {Number(selected.balance_due) > 0
                      ? `Collect ${formatCurrency(Number(selected.balance_due))} & Mark Collected`
                      : "Verify Customer & Mark Collected"}
                  </span>
                </button>
              </div>
            )}

            {/* Footer Actions */}
            <div className="flex flex-wrap gap-2 justify-between pt-2 border-t border-[#E8D5C5]">
              <button
                type="button"
                onClick={() =>
                  downloadBookingReceiptPdf({
                    orderNumber: selected.order_number,
                    customerName: selected.customer_name,
                    customerPhone: selected.customer_phone,
                    customerEmail: selected.customer_email,
                    bookingStatus: selected.booking_status,
                    paymentState: selected.payment_state,
                    grandTotal: Number(selected.grand_total),
                    amountPaid: Number(selected.amount_paid || 0),
                    balanceDue: Number(selected.balance_due || 0),
                    razorpayPaymentId: selected.razorpay_payment_id,
                    collectionPaymentMethod: selected.collection_payment_method,
                    collectedAt: selected.collected_at,
                    createdAt: selected.created_at,
                    items: (selected.items || []).map((i: any) => ({
                      productTitle: i.product_title || i.product_name,
                      variantName: i.variant_name || i.variant_details,
                      quantity: i.quantity,
                      unitPrice: Number(i.unit_price),
                      totalPrice: Number(i.total_price),
                    })),
                  })
                }
                className="px-4 py-2 rounded-full bg-[#FFDEC7] text-[#493129] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Final Receipt PDF</span>
              </button>

              {!["Collected", "Cancelled", "Expired", "Refunded"].includes(selected.booking_status) && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => handleReleaseOrRefund("expire")}
                    className="px-3.5 py-2 rounded-full border border-amber-300 text-amber-900 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Mark Expired</span>
                  </button>
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => handleReleaseOrRefund("approve_refund")}
                    className="px-3.5 py-2 rounded-full border border-rose-300 text-rose-800 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Approve Refund &amp; Restock</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
