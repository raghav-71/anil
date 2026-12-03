"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { useCart } from "@/lib/cart-context";
import { formatCurrency } from "@/lib/utils";
import { BUSINESS } from "@/lib/business-config";
import { ShoppingBag, Trash2, Plus, Minus, ArrowRight, MapPin } from "lucide-react";

export default function CartPage() {
  const {
    items,
    updateQuantity,
    removeItem,
    clearCart,
    grandTotal,
    advance10Amount,
    remainingAtStoreAmount,
  } = useCart();

  if (items.length === 0) {
    return (
      <div className="flex flex-col min-h-screen bg-[#FFEDDB]">
        <Navbar />
        <main className="flex-1 max-w-4xl mx-auto px-4 py-20 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-full bg-[#FFDEC7] text-[#8B597B] flex items-center justify-center mb-4">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <h1 className="font-serif text-3xl text-[#493129]">Your Booking Bag is Empty</h1>
          <p className="text-xs text-[#806D63] mt-2 max-w-md">
            Select a smartphone or accessory from our catalogue to reserve online and collect in-store.
          </p>
          <Link
            href="/catalog"
            className="mt-6 inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#493129] text-[#FFEDDB] font-bold text-xs hover:bg-[#8B597B] transition"
          >
            <span>Browse Catalogue</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-[#FFEDDB]">
      <Navbar />
      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full">
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#E8D5C5]">
          <div>
            <h1 className="font-serif text-3xl text-[#493129]">Booking Bag</h1>
            <p className="text-xs text-[#806D63] mt-1">
              Online Booking &amp; In-Store Collection Only
            </p>
          </div>
          <button
            type="button"
            onClick={clearCart}
            className="text-xs font-semibold text-rose-700 hover:underline"
          >
            Clear Bag
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => (
              <div
                key={item.variantId}
                className="p-4 sm:p-5 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between"
              >
                <div className="flex items-center gap-4">
                  <div className="relative w-20 h-20 rounded-2xl bg-white border border-[#E8D5C5] flex-shrink-0 overflow-hidden">
                    <Image
                      src={item.image || "/images/products/fallback-product.svg"}
                      alt={item.title}
                      fill
                      className="object-contain p-2"
                      sizes="80px"
                    />
                  </div>
                  <div>
                    <h2 className="font-serif text-base font-bold text-[#493129]">{item.title}</h2>
                    <p className="text-xs text-[#806D63]">
                      {[item.color, item.ram, item.storage].filter(Boolean).join(" • ") || "Standard"}
                    </p>
                    <p className="text-sm font-bold text-[#493129] mt-1">
                      {formatCurrency(item.price)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 self-end sm:self-center">
                  <div className="inline-flex items-center border border-[#E8D5C5] rounded-full bg-white">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                      className="p-2 text-[#493129]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 text-xs font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                      className="p-2 text-[#493129]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.variantId)}
                    className="p-2 text-rose-700 hover:bg-rose-50 rounded-full"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="p-6 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] space-y-4">
              <h2 className="font-serif text-xl text-[#493129]">Booking Summary</h2>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#806D63]">Total Selling Price</span>
                  <span className="font-bold text-[#493129]">{formatCurrency(grandTotal)}</span>
                </div>
                <div className="flex justify-between text-[#8B597B] font-semibold">
                  <span>Option A: 10% Advance</span>
                  <span>{formatCurrency(advance10Amount)}</span>
                </div>
                <div className="flex justify-between text-[#806D63]">
                  <span>Remaining at Store</span>
                  <span>{formatCurrency(remainingAtStoreAmount)}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FFDEC7]/50 border border-[#E8D5C5] text-[11px] text-[#493129] space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-[#8B597B]">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Collection Location</span>
                </div>
                <p>{BUSINESS.address.full}</p>
              </div>

              <Link
                href="/checkout"
                className="w-full py-3.5 rounded-full bg-[#493129] hover:bg-[#8B597B] text-[#FFEDDB] font-bold text-xs flex items-center justify-center gap-2 transition"
              >
                <span>Continue to Booking Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
