"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { useCart } from "@/lib/cart-context";
import { formatCurrency } from "@/lib/utils";
import { X, Plus, Minus, Trash2, ShoppingBag, ArrowRight, MapPin } from "lucide-react";

export function CartDrawer() {
  const {
    items,
    isCartOpen,
    setIsCartOpen,
    updateQuantity,
    removeItem,
    grandTotal,
    advance10Amount,
    remainingAtStoreAmount,
  } = useCart();

  if (!isCartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans">
      <div
        className="absolute inset-0 bg-[#493129]/40 backdrop-blur-xs"
        onClick={() => setIsCartOpen(false)}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div className="w-screen max-w-md bg-[#FFFAF5] border-l border-[#E8D5C5] shadow-2xl flex flex-col">
          <div className="p-5 border-b border-[#E8D5C5] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#8B597B]" />
              <h2 className="font-serif text-xl text-[#493129]">Your Booking Bag</h2>
              <span className="bg-[#FFDEC7] text-[#493129] text-[11px] px-2.5 py-0.5 rounded-full font-bold">
                {items.reduce((acc, i) => acc + i.quantity, 0)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsCartOpen(false)}
              className="p-2 rounded-full hover:bg-[#FFEDDB] text-[#806D63] hover:text-[#493129]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-5 py-3 bg-[#FFDEC7]/55 border-b border-[#E8D5C5] flex items-center gap-2 text-xs text-[#493129]">
            <MapPin className="w-4 h-4 text-[#8B597B] flex-shrink-0" />
            <span>In-Store Collection Only • Reserve with 10% Advance or Pay 100%</span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
            {items.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-center py-6 text-[#806D63]">
                <ShoppingBag className="w-12 h-12 stroke-1 text-[#806D63]/40 mb-2" />
                <p className="font-serif text-lg text-[#493129]">Your booking bag is empty</p>
                <Link
                  href="/catalog"
                  onClick={() => setIsCartOpen(false)}
                  className="mt-4 inline-flex items-center gap-1.5 bg-[#493129] hover:bg-[#8B597B] text-[#FFEDDB] text-xs font-semibold px-5 py-2.5 rounded-full transition"
                >
                  <span>Browse Catalogue</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.variantId}
                  className="p-3.5 rounded-2xl bg-[#FFEDDB]/60 border border-[#E8D5C5] space-y-2.5"
                >
                  <div className="flex gap-3">
                    <div className="relative w-16 h-16 rounded-xl bg-white border border-[#E8D5C5] flex-shrink-0 overflow-hidden">
                      <Image
                        src={item.image || "/images/products/fallback-product.svg"}
                        alt={item.title}
                        fill
                        className="object-contain p-1"
                        sizes="64px"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-serif text-sm text-[#493129] font-bold truncate">
                        {item.title}
                      </h3>
                      <p className="text-[11px] text-[#806D63]">
                        {[item.color, item.ram, item.storage].filter(Boolean).join(" • ") || "Standard"}
                      </p>
                      <p className="text-sm font-bold text-[#493129] mt-1">
                        {formatCurrency(item.price * item.quantity)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="inline-flex items-center border border-[#E8D5C5] rounded-full bg-white">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                        className="p-1.5 text-[#493129] hover:text-[#8B597B]"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-3 text-xs font-bold text-[#493129]">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                        className="p-1.5 text-[#493129] hover:text-[#8B597B]"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.variantId)}
                      className="text-xs text-rose-700 hover:underline inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {items.length > 0 && (
            <div className="p-5 border-t border-[#E8D5C5] bg-white space-y-3">
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#806D63]">Total Product Value</span>
                  <span className="font-bold text-[#493129]">{formatCurrency(grandTotal)}</span>
                </div>
                <div className="flex justify-between text-[#8B597B] font-semibold">
                  <span>10% Advance Option</span>
                  <span>
                    {formatCurrency(advance10Amount)} now ({formatCurrency(remainingAtStoreAmount)} at store)
                  </span>
                </div>
              </div>

              <Link
                href="/checkout"
                onClick={() => setIsCartOpen(false)}
                className="w-full py-3.5 rounded-full bg-[#493129] hover:bg-[#8B597B] text-[#FFEDDB] font-bold text-xs flex items-center justify-center gap-2 transition"
              >
                <span>Proceed to Store Booking</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
