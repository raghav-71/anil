"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/cart-context";
import { formatCurrency } from "@/lib/utils";
import { BUSINESS } from "@/lib/business-config";
import { Product, ProductVariant } from "@/types";
import { CustomerEnquiryModal } from "./CustomerEnquiryModal";
import {
  MapPin,
  ShoppingBag,
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  Percent,
  ShieldCheck,
} from "lucide-react";

export function ProductDetailClient({ product }: { product: Product }) {
  const router = useRouter();
  const { addItem } = useCart();

  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(
    product.variants?.[0] || null
  );
  const [selectedImage, setSelectedImage] = useState<string>(
    product.images?.[0] || "/images/products/fallback-product.svg"
  );
  const [isEnquiryOpen, setIsEnquiryOpen] = useState(false);

  const price = selectedVariant?.sellingPrice || product.basePrice || 0;
  const stock = selectedVariant?.stockQuantity ?? 0;
  const advance10 = Math.round(price * 0.1 * 100) / 100;
  const balance90 = Math.max(0, price - advance10);

  const handleAddToBooking = (goCheckout = false) => {
    if (!selectedVariant || price <= 0 || stock <= 0) return;
    addItem({
      variantId: selectedVariant.id,
      productId: product.id,
      title: product.title,
      color: selectedVariant.color,
      storage: selectedVariant.storage,
      ram: selectedVariant.ram,
      image: selectedImage,
      price,
      mrp: selectedVariant.mrp || product.mrp,
      quantity: 1,
      stockAvailable: stock,
      sku: selectedVariant.sku,
      barcode: selectedVariant.barcode,
      gstRate: 0,
    });
    if (goCheckout) {
      router.push("/checkout");
    }
  };

  return (
    <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 w-full">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Image Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="relative h-80 sm:h-96 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] overflow-hidden">
            <Image
              src={selectedImage}
              alt={product.title}
              fill
              priority
              className="object-contain p-6"
              sizes="(max-width: 1024px) 100vw, 500px"
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelectedImage(img)}
                  className={`relative w-16 h-16 rounded-xl border bg-white overflow-hidden flex-shrink-0 ${
                    selectedImage === img ? "border-[#8B597B] ring-2 ring-[#8B597B]/30" : "border-[#E8D5C5]"
                  }`}
                >
                  <Image src={img} alt={`${product.title} ${i + 1}`} fill className="object-contain p-1" sizes="64px" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info & Booking Actions */}
        <div className="lg:col-span-6 space-y-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8B597B]">
              {product.brandName} &bull; {product.categoryName}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#493129] mt-1">
              {product.title}
            </h1>
            {product.shortDescription && (
              <p className="text-xs sm:text-sm text-[#806D63] mt-2 leading-relaxed">
                {product.shortDescription}
              </p>
            )}
          </div>

          <div className="p-5 rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="font-serif text-3xl font-bold text-[#493129]">
                {price > 0 ? formatCurrency(price) : "Price on Enquiry"}
              </span>
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full ${
                  stock > 0 ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                }`}
              >
                {stock > 0 ? `${stock} Available in Store` : "Out of Stock"}
              </span>
            </div>

            {price > 0 && (
              <div className="text-xs text-[#8B597B] font-semibold flex items-center gap-1.5 pt-1">
                <Percent className="w-3.5 h-3.5" />
                <span>
                  Reserve with 10% Advance ({formatCurrency(advance10)}) &bull; Pay{" "}
                  {formatCurrency(balance90)} at store
                </span>
              </div>
            )}
          </div>

          {/* Variants */}
          {product.variants.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-[#493129] uppercase tracking-wider">
                Select Variant
              </span>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => {
                  const active = selectedVariant?.id === v.id;
                  const label = [v.color, v.ram, v.storage].filter(Boolean).join(" / ") || v.sku;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariant(v)}
                      className={`px-4 py-2 rounded-full text-xs font-semibold border transition ${
                        active
                          ? "bg-[#493129] text-[#FFEDDB] border-[#493129]"
                          : "bg-white text-[#493129] border-[#E8D5C5] hover:border-[#8B597B]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            {price > 0 && stock > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => handleAddToBooking(true)}
                  className="flex-1 py-3.5 px-6 rounded-full bg-[#493129] hover:bg-[#8B597B] text-[#FFEDDB] font-bold text-xs flex items-center justify-center gap-2 transition"
                >
                  <span>Reserve Now</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleAddToBooking(false)}
                  className="py-3.5 px-5 rounded-full bg-[#FFDEC7] hover:bg-[#EFA3A0] text-[#493129] font-bold text-xs flex items-center justify-center gap-2 transition"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Add to Bag</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setIsEnquiryOpen(true)}
              className="py-3.5 px-5 rounded-full border border-[#493129]/20 bg-white hover:bg-[#FFDEC7]/50 text-[#493129] font-bold text-xs flex items-center justify-center gap-2 transition"
            >
              <MessageCircle className="w-4 h-4 text-[#8B597B]" />
              <span>Enquire</span>
            </button>
          </div>

          {/* Collection Location Box */}
          <div className="p-4 rounded-2xl bg-[#FFFAF5] border border-[#E8D5C5] text-xs space-y-1.5">
            <div className="font-bold text-[#8B597B] flex items-center gap-1.5 uppercase tracking-wider text-[10px]">
              <MapPin className="w-3.5 h-3.5" />
              <span>In-Store Collection Only</span>
            </div>
            <p className="text-[#493129] font-medium">{BUSINESS.address.full}</p>
            <div className="flex items-center gap-2 text-[#806D63] text-[11px] pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#8B597B]" />
              <span>{product.warrantySummary || "Official Brand Warranty"}</span>
            </div>
          </div>

          {product.highlights && product.highlights.length > 0 && (
            <div className="space-y-1.5 pt-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#493129]">Highlights</h3>
              <ul className="space-y-1 text-xs text-[#493129]/80">
                {product.highlights.map((h, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#8B597B] flex-shrink-0" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <CustomerEnquiryModal
        isOpen={isEnquiryOpen}
        onClose={() => setIsEnquiryOpen(false)}
        defaultProduct={product.title}
        productId={product.id}
        variantId={selectedVariant?.id}
      />
    </main>
  );
}
