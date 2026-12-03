"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Script from "next/script";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { BookingReceipt } from "@/components/storefront/BookingReceipt";
import { useCart } from "@/lib/cart-context";
import { formatCurrency } from "@/lib/utils";
import { BUSINESS } from "@/lib/business-config";
import { supabase } from "@/lib/supabase/client";
import {
  MapPin,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  Lock,
  CheckCircle2,
  CreditCard,
  Percent,
  Loader2,
} from "lucide-react";

export default function CheckoutPage() {
  const { items, grandTotal, advance10Amount, remainingAtStoreAmount, clearCart } = useCart();

  const [paymentOption, setPaymentOption] = useState<"advance_10" | "full_100">("advance_10");
  const [idempotencyKey] = useState(
    () => `bk_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
  );
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");

  const [sdkReady, setSdkReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<any | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data: { user } }: { data: { user: any } }) => {
      if (user) {
        setCustomerName(
          user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            user.email?.split("@")[0] ||
            ""
        );
        setCustomerEmail(user.email || "");
        setCustomerPhone((user.user_metadata?.phone || "").replace(/\D/g, ""));
      }
    });
  }, []);

  const payableNow = paymentOption === "advance_10" ? advance10Amount : grandTotal;
  const dueAtStore = paymentOption === "advance_10" ? remainingAtStoreAmount : 0;

  const handleConfirmAndPay = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanPhone = customerPhone.replace(/\D/g, "");
    if (!customerName.trim() || customerName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (cleanPhone.length < 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (items.length === 0) {
      setError("Your booking bag is empty.");
      return;
    }
    if (typeof window === "undefined" || !(window as any).Razorpay) {
      setError("Razorpay payment SDK is still loading. Please wait a moment and try again.");
      return;
    }

    setLoading(true);
    try {
      // 1. Server creates Razorpay order from authoritative Supabase prices
      const createRes = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentOption,
          customerName: customerName.trim(),
          customerPhone: cleanPhone,
          items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        }),
      });

      const createData = await createRes.json();
      if (!createRes.ok || !createData.order_id) {
        throw new Error(createData.error || "Failed to initialize Razorpay booking order.");
      }

      const options = {
        key: createData.keyId,
        amount: createData.amount,
        currency: createData.currency || "INR",
        name: BUSINESS.name,
        description:
          paymentOption === "advance_10"
            ? "10% Advance Store Reservation"
            : "100% Online Booking Payment",
        order_id: createData.order_id,
        prefill: {
          name: customerName.trim(),
          email: customerEmail,
          contact: cleanPhone,
        },
        theme: { color: "#493129" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            setLoading(true);
            const verifyRes = await fetch("/api/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                bookingDetails: {
                  customerName: customerName.trim(),
                  customerPhone: cleanPhone,
                  paymentOption,
                  items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
                  idempotencyKey,
                },
              }),
            });

            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.verified || !verifyData.booking) {
              throw new Error(verifyData.error || "Server payment verification failed.");
            }

            setConfirmedBooking(verifyData.booking);
            clearCart();
          } catch (verifyErr: any) {
            setError(verifyErr?.message || "Payment verification failed.");
          } finally {
            setLoading(false);
          }
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
          },
        },
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on("payment.failed", (resp: any) => {
        setError(resp?.error?.description || "Payment was declined or cancelled.");
        setLoading(false);
      });
      rzp.open();
    } catch (err: any) {
      setError(err?.message || "Unable to start payment.");
      setLoading(false);
    }
  };

  if (confirmedBooking) {
    const receiptModel = {
      orderNumber: confirmedBooking.order_number,
      customerName: confirmedBooking.customer_name,
      customerPhone: confirmedBooking.customer_phone,
      customerEmail: confirmedBooking.customer_email,
      bookingStatus: confirmedBooking.booking_status,
      paymentState: confirmedBooking.payment_state,
      paymentOption: confirmedBooking.payment_option,
      grandTotal: Number(confirmedBooking.grand_total),
      amountPaid: Number(confirmedBooking.amount_paid),
      balanceDue: Number(confirmedBooking.balance_due),
      razorpayPaymentId: confirmedBooking.razorpay_payment_id,
      reservedAt: confirmedBooking.reserved_at,
      reservationExpiresAt: confirmedBooking.reservation_expires_at,
      createdAt: confirmedBooking.created_at,
      items: (confirmedBooking.items || []).map((it: any) => ({
        productTitle: it.product_title || it.product_name,
        variantName: it.variant_name || it.variant_details,
        quantity: it.quantity,
        unitPrice: Number(it.unit_price),
        totalPrice: Number(it.total_price),
      })),
    };

    return (
      <div className="flex flex-col min-h-screen bg-[#FFEDDB]">
        <Navbar />
        <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 py-10 w-full space-y-6">
          <div className="p-5 rounded-3xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-emerald-900">
            <CheckCircle2 className="w-6 h-6 text-emerald-700 flex-shrink-0" />
            <div>
              <h1 className="font-serif text-xl font-bold">Store Reservation Confirmed!</h1>
              <p className="text-xs">
                Your product is reserved at Anil Communication &amp; Zerox. Download your receipt below and bring it when collecting at the shop.
              </p>
            </div>
          </div>

          <BookingReceipt booking={receiptModel} />

          <div className="flex flex-wrap gap-3 justify-center">
            <Link
              href="/orders"
              className="px-6 py-3 rounded-full bg-[#493129] text-[#FFEDDB] text-xs font-bold hover:bg-[#8B597B] transition"
            >
              View All My Bookings
            </Link>
            <Link
              href="/catalog"
              className="px-6 py-3 rounded-full bg-[#FFDEC7] text-[#493129] text-xs font-bold hover:bg-[#EFA3A0] transition"
            >
              Continue Browsing
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-[#FFEDDB]">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        onLoad={() => setSdkReady(true)}
      />
      <Navbar />

      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full">
        <div className="mb-8">
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8B597B]">
            Online Booking &amp; In-Store Collection
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#493129] mt-1">
            Reserve &amp; Collect at Store
          </h1>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleConfirmAndPay} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column */}
          <div className="lg:col-span-7 space-y-6">
            {/* Mandatory Collection Location Banner */}
            <div className="p-5 sm:p-6 rounded-3xl bg-[#FFFAF5] border border-[#8B597B]/30 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#8B597B]">
                <MapPin className="w-4 h-4" />
                <span>Collection Location (In-Store Pickup Only)</span>
              </div>
              <p className="font-serif text-lg font-bold text-[#493129]">{BUSINESS.name}</p>
              <p className="text-xs text-[#493129]/85 leading-relaxed">
                Bagalkot Main Road, Pant Nagar, Near Canara Bank, PIN 591103, Karnataka, India.
              </p>
              <p className="text-[11px] text-[#806D63]">
                No home delivery. Products are inspected and handed over directly at our counter.
              </p>
            </div>

            {/* Customer Contact Details */}
            <div className="p-6 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] space-y-4">
              <h2 className="font-serif text-xl text-[#493129]">Customer Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="font-semibold text-[#493129] block mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-4 py-2.5 rounded-full bg-white border border-[#E8D5C5] text-[#493129] focus:outline-none focus:border-[#8B597B]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#493129] block mb-1">10-Digit Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full px-4 py-2.5 rounded-full bg-white border border-[#E8D5C5] text-[#493129] focus:outline-none focus:border-[#8B597B]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-semibold text-[#493129] block mb-1">Verified Google Email</label>
                  <input
                    type="email"
                    readOnly
                    value={customerEmail}
                    className="w-full px-4 py-2.5 rounded-full bg-[#FFEDDB]/60 border border-[#E8D5C5] text-[#493129]/80"
                  />
                </div>
              </div>
            </div>

            {/* TWO PAYMENT OPTIONS */}
            <div className="p-6 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] space-y-4">
              <h2 className="font-serif text-xl text-[#493129]">Choose Payment Option</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Option A: 10% Advance */}
                <button
                  type="button"
                  onClick={() => setPaymentOption("advance_10")}
                  className={`p-5 rounded-2xl border-2 text-left transition space-y-2 ${
                    paymentOption === "advance_10"
                      ? "border-[#8B597B] bg-[#FFDEC7]/45"
                      : "border-[#E8D5C5] bg-white hover:border-[#8B597B]/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#8B597B]">
                      <Percent className="w-3.5 h-3.5" />
                      Option A
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                      PARTIALLY PAID
                    </span>
                  </div>
                  <div className="font-serif text-lg font-bold text-[#493129]">
                    Reserve with 10% Advance
                  </div>
                  <div className="text-xs text-[#493129]/80 space-y-0.5">
                    <p>Pay Now: <strong className="text-[#493129]">{formatCurrency(advance10Amount)}</strong></p>
                    <p>Pay at Store: <strong>{formatCurrency(remainingAtStoreAmount)}</strong></p>
                  </div>
                </button>

                {/* Option B: 100% Online */}
                <button
                  type="button"
                  onClick={() => setPaymentOption("full_100")}
                  className={`p-5 rounded-2xl border-2 text-left transition space-y-2 ${
                    paymentOption === "full_100"
                      ? "border-[#8B597B] bg-[#FFDEC7]/45"
                      : "border-[#E8D5C5] bg-white hover:border-[#8B597B]/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#8B597B]">
                      <CreditCard className="w-3.5 h-3.5" />
                      Option B
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      FULLY PAID
                    </span>
                  </div>
                  <div className="font-serif text-lg font-bold text-[#493129]">
                    Pay 100% Online
                  </div>
                  <div className="text-xs text-[#493129]/80 space-y-0.5">
                    <p>Pay Now: <strong className="text-[#493129]">{formatCurrency(grandTotal)}</strong></p>
                    <p>Pay at Store: <strong>₹0 (Nothing due at pickup)</strong></p>
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Booking Summary */}
          <div className="lg:col-span-5">
            <div className="p-6 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] space-y-5 sticky top-24">
              <h2 className="font-serif text-xl text-[#493129]">Booking Breakdown</h2>

              <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                {items.map((item) => (
                  <div key={item.variantId} className="flex justify-between text-xs border-b border-[#E8D5C5]/60 pb-2">
                    <div>
                      <p className="font-semibold text-[#493129]">{item.title}</p>
                      <p className="text-[11px] text-[#806D63]">
                        {[item.color, item.ram, item.storage].filter(Boolean).join(" • ")} &times; {item.quantity}
                      </p>
                    </div>
                    <span className="font-bold text-[#493129]">
                      {formatCurrency(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 text-xs pt-2 border-t border-[#E8D5C5]">
                <div className="flex justify-between">
                  <span className="text-[#806D63]">Total Product Price</span>
                  <span className="font-bold text-[#493129]">{formatCurrency(grandTotal)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-[#8B597B]">
                  <span>
                    {paymentOption === "advance_10" ? "10% Advance Payable Now" : "100% Full Payment Now"}
                  </span>
                  <span>{formatCurrency(payableNow)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#806D63]">Remaining Balance at Store</span>
                  <span className="font-bold text-[#493129]">{formatCurrency(dueAtStore)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || items.length === 0 || !sdkReady}
                className="w-full py-3.5 rounded-full bg-[#493129] hover:bg-[#8B597B] disabled:opacity-50 text-[#FFEDDB] font-bold text-xs flex items-center justify-center gap-2 transition"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying Payment...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Pay {formatCurrency(payableNow)} via Razorpay &amp; Reserve</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-2 text-[11px] text-[#806D63]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#8B597B]" />
                <span>Server-verified Razorpay payment &amp; instant stock reservation</span>
              </div>
            </div>
          </div>
        </form>
      </main>
      <Footer />
    </div>
  );
}
