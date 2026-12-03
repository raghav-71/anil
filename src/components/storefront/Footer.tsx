import React from "react";
import Link from "next/link";
import { MapPin, Phone, ShieldCheck, Clock, Award, MessageCircle } from "lucide-react";
import { BUSINESS } from "@/lib/business-config";

export function Footer() {
  return (
    <footer className="bg-[#493129] text-[#ffdec7] border-t border-[#493129]">
      <div className="border-b border-[#ffdec7]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-[#35221b]/40 border border-[#ffdec7]/10">
            <Award className="w-5 h-5 text-[#efa3a0] flex-shrink-0" />
            <div>
              <h4 className="text-xs font-semibold text-[#ffeedb] uppercase tracking-wider">100% Genuine</h4>
              <p className="text-[11px] text-[#ffdec7]/75">Factory-sealed devices with official brand warranty</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-[#35221b]/40 border border-[#ffdec7]/10">
            <ShieldCheck className="w-5 h-5 text-[#efa3a0] flex-shrink-0" />
            <div>
              <h4 className="text-xs font-semibold text-[#ffeedb] uppercase tracking-wider">10% Advance Booking</h4>
              <p className="text-[11px] text-[#ffdec7]/75">Reserve online &amp; pay remaining 90% at store</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-[#35221b]/40 border border-[#ffdec7]/10">
            <Clock className="w-5 h-5 text-[#efa3a0] flex-shrink-0" />
            <div>
              <h4 className="text-xs font-semibold text-[#ffeedb] uppercase tracking-wider">Quick Store Handover</h4>
              <p className="text-[11px] text-[#ffdec7]/75">Inspect your device in person before final collection</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-[#35221b]/40 border border-[#ffdec7]/10">
            <MapPin className="w-5 h-5 text-[#efa3a0] flex-shrink-0" />
            <div>
              <h4 className="text-xs font-semibold text-[#ffeedb] uppercase tracking-wider">In-Store Collection</h4>
              <p className="text-[11px] text-[#ffdec7]/75">Pant Nagar, Near Canara Bank, PIN 591103</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="space-y-3">
          <span className="font-serif text-xl font-normal text-[#ffeedb] block">
            {BUSINESS.name}
          </span>
          <p className="text-xs leading-relaxed text-[#ffdec7]/80">
            Reserve smartphones, keypad phones, earbuds, neckbands, and headphones online with 10% advance or 100% payment, and collect directly from our Pant Nagar store.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-semibold text-[#FFEDDB] uppercase tracking-[0.2em] mb-3">Catalogue</h4>
          <ul className="space-y-2 text-xs text-[#FFDEC7]">
            <li><Link href="/catalog" className="text-[#EFA3A0] hover:text-white">All Products</Link></li>
            <li><Link href="/mobiles" className="text-[#EFA3A0] hover:text-white">Smartphones</Link></li>
            <li><Link href="/accessories" className="text-[#EFA3A0] hover:text-white">Accessories</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold text-[#FFEDDB] uppercase tracking-[0.2em] mb-3">Bookings</h4>
          <ul className="space-y-2 text-xs text-[#FFDEC7]">
            <li><Link href="/orders" className="text-[#EFA3A0] hover:text-white">My Bookings &amp; Receipts</Link></li>
            <li><Link href="/contact" className="text-[#EFA3A0] hover:text-white">Product Enquiry</Link></li>
            <li><Link href="/account" className="text-[#EFA3A0] hover:text-white">Customer Account</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold text-[#FFEDDB] uppercase tracking-[0.2em] mb-3">Collection Store</h4>
          <div className="space-y-2.5 text-xs text-[#FFDEC7]">
            <div className="flex items-start gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#EFA3A0] flex-shrink-0 mt-0.5" />
              <address className="not-italic leading-relaxed">
                {BUSINESS.address.full}
              </address>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-[#EFA3A0] flex-shrink-0" />
              <span className="font-mono">{BUSINESS.phone.primary}</span>
            </div>
            <a
              href={BUSINESS.whatsapp.link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#EFA3A0] hover:text-white font-semibold pt-1"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp Support ({BUSINESS.phone.primary})</span>
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-[#ffdec7]/10 py-5 px-4 text-center text-[11px] text-[#ffdec7]/60">
        {BUSINESS.copyright()}
      </div>
    </footer>
  );
}
