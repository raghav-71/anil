"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { BookingReceipt } from "@/components/storefront/BookingReceipt";
import { formatCurrency, formatDate } from "@/lib/utils";
import { CalendarCheck, Loader2, XCircle, ChevronDown, ChevronUp } from "lucide-react";

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadBookings = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/orders/user", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setBookings(data.bookings || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, []);

  const handleRequestCancel = async (orderId: string) => {
    const reason = prompt("Please enter reason for requesting cancellation:");
    if (!reason) return;
    const res = await fetch("/api/orders/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, action: "cancel", reason }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      loadBookings();
    } else {
      alert(data.error || "Unable to submit cancellation request.");
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#FFEDDB]">
      <Navbar />
      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 py-10 w-full space-y-6">
        <div className="flex items-center justify-between border-b border-[#E8D5C5] pb-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8B597B]">
              In-Store Collection Portal
            </span>
            <h1 className="font-serif text-3xl text-[#493129]">My Bookings &amp; Receipts</h1>
          </div>
          <Link
            href="/catalog"
            className="px-5 py-2.5 rounded-full bg-[#493129] text-[#FFEDDB] text-xs font-bold hover:bg-[#8B597B] transition"
          >
            New Booking
          </Link>
        </div>

        {feedback && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs">
            {feedback}
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-[#8B597B]">
            <Loader2 className="w-7 h-7 animate-spin mx-auto mb-2" />
            <p className="text-xs">Loading your bookings...</p>
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-12 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] text-center space-y-3">
            <CalendarCheck className="w-10 h-10 text-[#8B597B] mx-auto" />
            <h2 className="font-serif text-xl text-[#493129]">No Bookings Yet</h2>
            <p className="text-xs text-[#806D63]">
              Browse our smartphones and accessories to reserve with 10% advance or 100% online payment.
            </p>
            <Link
              href="/catalog"
              className="inline-block mt-2 px-6 py-2.5 rounded-full bg-[#EFA3A0] text-[#493129] text-xs font-bold"
            >
              Browse Catalogue
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((b) => {
              const isOpen = expandedId === b.id;
              const receiptModel = {
                orderNumber: b.order_number,
                customerName: b.customer_name,
                customerPhone: b.customer_phone,
                customerEmail: b.customer_email,
                bookingStatus: b.booking_status || "Reserved",
                paymentState: b.payment_state || "Unpaid",
                paymentOption: b.payment_option,
                grandTotal: Number(b.grand_total),
                amountPaid: Number(b.amount_paid || 0),
                balanceDue: Number(b.balance_due || 0),
                razorpayPaymentId: b.razorpay_payment_id,
                collectionPaymentMethod: b.collection_payment_method,
                reservedAt: b.reserved_at,
                reservationExpiresAt: b.reservation_expires_at,
                collectedAt: b.collected_at,
                createdAt: b.created_at,
                items: (b.items || []).map((it: any) => ({
                  productTitle: it.product_title || it.product_name,
                  variantName: it.variant_name || it.variant_details,
                  quantity: it.quantity,
                  unitPrice: Number(it.unit_price),
                  totalPrice: Number(it.total_price),
                })),
              };

              return (
                <div
                  key={b.id}
                  className="rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-sm text-[#493129]">
                          #{b.order_number}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FFDEC7] text-[#493129]">
                          {b.booking_status}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            b.payment_state === "Fully Paid"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          {b.payment_state}
                        </span>
                      </div>
                      <p className="text-xs text-[#806D63] mt-1">
                        {formatDate(b.created_at)} &bull; Paid: {formatCurrency(Number(b.amount_paid || 0))} &bull; Balance at Store: {formatCurrency(Number(b.balance_due || 0))}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {["Reserved", "Awaiting Store Collection"].includes(b.booking_status) && (
                        <button
                          type="button"
                          onClick={() => handleRequestCancel(b.id)}
                          className="px-3.5 py-2 rounded-full border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Request Cancel</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? null : b.id)}
                        className="px-4 py-2 rounded-full bg-[#493129] text-[#FFEDDB] text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <span>{isOpen ? "Hide Receipt" : "View & Download Receipt"}</span>
                        {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {isOpen && <BookingReceipt booking={receiptModel} />}
                </div>
              );
            })}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
