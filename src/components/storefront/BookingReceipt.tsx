"use client";

import React, { useEffect, useState } from "react";
import { Download, MapPin, CheckCircle2, Clock } from "lucide-react";
import { BUSINESS } from "@/lib/business-config";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  downloadBookingReceiptPdf,
  generateBookingQrDataUrl,
  ReceiptBookingData,
} from "@/lib/receipt-generator";

export function BookingReceipt({ booking }: { booking: ReceiptBookingData }) {
  const [qrUrl, setQrUrl] = useState<string>("");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    generateBookingQrDataUrl(booking.orderNumber)
      .then(setQrUrl)
      .catch(() => {});
  }, [booking.orderNumber]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadBookingReceiptPdf(booking);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="bg-[#FFFAF5] border border-[#493129]/15 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#493129]/10 pb-5">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8B597B]">
            Official Store Collection Receipt
          </span>
          <h2 className="font-serif text-2xl font-bold text-[#493129] mt-0.5">
            Booking #{booking.orderNumber}
          </h2>
          <p className="text-xs text-[#493129]/70 mt-1">
            Booked on {formatDate(booking.createdAt)}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {qrUrl && (
            <img
              src={qrUrl}
              alt={`QR Code for ${booking.orderNumber}`}
              className="w-16 h-16 rounded-xl border border-[#493129]/15 bg-white p-1"
            />
          )}
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#493129] hover:bg-[#8B597B] text-[#FFEDDB] text-xs font-bold transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloading ? "Generating PDF..." : "Download PDF Receipt"}</span>
          </button>
        </div>
      </div>

      {/* Status Pills */}
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFDEC7] text-[#493129] font-bold">
          <Clock className="w-3.5 h-3.5 text-[#8B597B]" />
          Status: {booking.bookingStatus}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold ${
            booking.paymentState === "Fully Paid"
              ? "bg-emerald-100 text-emerald-800"
              : booking.paymentState === "Partially Paid"
              ? "bg-amber-100 text-amber-900"
              : "bg-rose-100 text-rose-800"
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          Payment: {booking.paymentState.toUpperCase()}
        </span>
      </div>

      {/* Customer & Collection Location */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="p-4 rounded-2xl bg-[#FFEDDB]/60 border border-[#493129]/10 space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#8B597B] block">
            Customer Details
          </span>
          <p className="font-bold text-[#493129] text-sm">{booking.customerName}</p>
          <p className="text-[#493129]/80">Phone: +91 {booking.customerPhone}</p>
          {booking.customerEmail && (
            <p className="text-[#493129]/80">{booking.customerEmail}</p>
          )}
          {booking.razorpayPaymentId && (
            <p className="text-[11px] font-mono text-[#8B597B] pt-1">
              Payment Ref: {booking.razorpayPaymentId}
            </p>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-[#FFEDDB]/60 border border-[#493129]/10 space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#8B597B] flex items-center gap-1">
            <MapPin className="w-3 h-3" />
            Collection Location
          </span>
          <p className="font-bold text-[#493129]">{BUSINESS.name}</p>
          <p className="text-[#493129]/80 leading-relaxed">{BUSINESS.address.full}</p>
          <p className="text-[11px] text-[#8B597B] font-semibold">
            Contact: {BUSINESS.phone.primary}
          </p>
        </div>
      </div>

      {/* Items */}
      <div className="border border-[#493129]/10 rounded-2xl overflow-hidden">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FFDEC7]/70 text-[#493129] font-bold uppercase text-[10px]">
            <tr>
              <th className="py-2.5 px-4">Product &amp; Variant</th>
              <th className="py-2.5 px-4 text-right">Qty</th>
              <th className="py-2.5 px-4 text-right">Price</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#493129]/10 bg-white">
            {booking.items.map((item, idx) => (
              <tr key={idx}>
                <td className="py-3 px-4">
                  <p className="font-semibold text-[#493129]">
                    {item.productTitle || item.productName}
                  </p>
                  <p className="text-[11px] text-[#493129]/65">
                    {item.variantName || item.variantDetails || "Standard"}
                  </p>
                </td>
                <td className="py-3 px-4 text-right font-mono">{item.quantity}</td>
                <td className="py-3 px-4 text-right font-semibold">
                  {formatCurrency(item.totalPrice)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Payment Breakdown */}
      <div className="p-4 rounded-2xl bg-[#FFDEC7]/40 border border-[#493129]/10 space-y-2 text-xs">
        <div className="flex justify-between">
          <span className="text-[#493129]/80">Total Selling Price</span>
          <span className="font-bold text-[#493129]">{formatCurrency(booking.grandTotal)}</span>
        </div>
        <div className="flex justify-between text-emerald-800 font-bold">
          <span>Amount Paid Online</span>
          <span>{formatCurrency(booking.amountPaid)}</span>
        </div>
        <div className="flex justify-between text-sm font-bold border-t border-[#493129]/10 pt-2">
          <span className="text-[#493129]">Remaining Balance Payable at Store</span>
          <span className={booking.balanceDue > 0 ? "text-[#8B597B]" : "text-emerald-700"}>
            {formatCurrency(booking.balanceDue)}
          </span>
        </div>
      </div>

      {/* Instructions */}
      <div className="text-[11px] text-[#493129]/80 bg-white p-4 rounded-2xl border border-[#493129]/10 leading-relaxed">
        <strong className="text-[#493129]">Collection Instructions: </strong>
        {BUSINESS.booking.collectionInstructions}
      </div>
    </div>
  );
}
