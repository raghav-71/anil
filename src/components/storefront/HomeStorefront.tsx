"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { useCart } from "@/lib/cart-context";
import { formatCurrency } from "@/lib/utils";
import { BUSINESS } from "@/lib/business-config";
import { Product } from "@/types";
import { ArrowRight, MapPin, ShieldCheck, Percent, Smartphone, Headphones, Radio, Star } from "lucide-react";

export function HomeStorefront({ initialProducts }: { initialProducts: Product[] }) {
  const { addItem } = useCart();

  const smartphones = initialProducts.filter((p) => p.categoryId === "cat-smartphones");
  const featured = initialProducts.filter((p) => p.isFeatured).slice(0, 8);
  const displayList = featured.length > 0 ? featured : initialProducts.slice(0, 8);
  const heroProduct = smartphones[0] || initialProducts[0];
  const heroVariant = heroProduct?.variants?.[0];
  const heroPrice = (heroVariant ? heroVariant.sellingPrice : heroProduct?.basePrice) || 0;

  const handleQuickBook = (product: Product, e: React.MouseEvent) => {
    e.preventDefault();
    const v = product.variants?.[0];
    if (!v || v.sellingPrice <= 0 || v.stockQuantity <= 0) return;

    addItem({
      variantId: v.id,
      productId: product.id,
      title: product.title,
      color: v.color,
      storage: v.storage,
      ram: v.ram,
      image: product.images[0] || "/images/products/fallback-product.svg",
      price: v.sellingPrice,
      mrp: v.mrp,
      quantity: 1,
      stockAvailable: v.stockQuantity,
      sku: v.sku,
      barcode: v.barcode,
      gstRate: 0,
    });
  };

  return (
    <main className="flex-1">
      {/* Compact Hero */}
      <section className="pt-10 pb-14 border-b border-[#493129]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFDEC7] text-[#493129] text-[11px] font-bold uppercase tracking-[0.18em]">
              <MapPin className="w-3.5 h-3.5 text-[#8B597B]" />
              <span>Online Booking &bull; In-Store Collection Only</span>
            </div>

            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-normal text-[#493129] leading-[1.08]">
              Reserve Online, <br />
              <span className="italic text-[#8B597B]">Collect In-Store.</span>
            </h1>

            <p className="text-sm sm:text-base text-[#493129]/80 max-w-xl leading-relaxed">
              Browse genuine smartphones, keypad phones, and audio accessories. Reserve with just a{" "}
              <strong>10% advance</strong> or pay <strong>100% online</strong>, and collect directly at{" "}
              {BUSINESS.address.full}
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/catalog"
                className="inline-flex items-center gap-2 bg-[#EFA3A0] hover:bg-[#e58e8b] text-[#493129] font-bold text-xs sm:text-sm px-6 py-3 rounded-full transition"
              >
                <span>Browse Catalogue</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/orders"
                className="inline-flex items-center gap-2 bg-[#FFFAF5] hover:bg-[#FFDEC7] text-[#493129] font-semibold text-xs sm:text-sm px-6 py-3 rounded-full border border-[#493129]/15 transition"
              >
                <span>My Bookings</span>
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#493129]/10 max-w-lg text-xs">
              <div className="flex items-center gap-2">
                <Percent className="w-4 h-4 text-[#8B597B] flex-shrink-0" />
                <span className="font-semibold text-[#493129]">10% Advance Booking</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#8B597B] flex-shrink-0" />
                <span className="font-semibold text-[#493129]">100% Genuine Stock</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#8B597B] flex-shrink-0" />
                <span className="font-semibold text-[#493129]">PIN 591103 Store</span>
              </div>
            </div>
          </div>

          {heroProduct && (
            <div className="lg:col-span-5">
              <div className="rounded-3xl p-6 bg-[#FFFAF5] border border-[#493129]/10 space-y-4">
                <div className="relative h-64 w-full rounded-2xl bg-[#FFEDDB]/60 overflow-hidden">
                  <Image
                    src={heroProduct.images?.[0] || "/images/products/fallback-product.svg"}
                    alt={heroProduct.title}
                    fill
                    priority
                    className="object-contain p-5"
                    sizes="(max-width: 1024px) 100vw, 400px"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold uppercase tracking-wider text-[#8B597B]">
                      {heroProduct.brandName}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#493129]">
                      <Star className="w-3.5 h-3.5 fill-[#EFA3A0] text-[#EFA3A0]" />
                      {heroProduct.rating || 4.8}
                    </span>
                  </div>
                  <h2 className="font-serif text-2xl text-[#493129]">{heroProduct.title}</h2>
                  <div className="flex items-baseline justify-between pt-1">
                    {heroPrice > 0 ? (
                      <span className="font-serif text-xl font-bold text-[#493129]">
                        {formatCurrency(heroPrice)}
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-[#8B597B]">Enquire for price</span>
                    )}
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#FFDEC7] text-[#493129]">
                      Store Collection
                    </span>
                  </div>
                  <div className="pt-2 flex gap-2">
                    <Link
                      href={`/product/${heroProduct.slug}`}
                      className="flex-1 py-2.5 rounded-full bg-[#493129] hover:bg-[#8B597B] text-[#FFEDDB] text-xs font-semibold text-center transition"
                    >
                      View &amp; Book
                    </Link>
                    <Link
                      href="/contact"
                      className="px-4 py-2.5 rounded-full bg-[#EFA3A0] text-[#493129] text-xs font-bold"
                    >
                      Enquire
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Categories Strip */}
      <section className="py-10 bg-[#FFFAF5] border-b border-[#493129]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            { title: "Smartphones", href: "/mobiles", icon: Smartphone },
            { title: "Keypad Phones", href: "/shop?category=cat-keypad", icon: Radio },
            { title: "Earbuds", href: "/accessories", icon: Headphones },
            { title: "Neckbands", href: "/shop?category=cat-neckbands", icon: Headphones },
            { title: "Headphones", href: "/shop?category=cat-headphones", icon: Headphones },
          ].map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.title}
                href={cat.href}
                className="p-4 rounded-2xl bg-[#FFEDDB]/60 border border-[#E8D5C5] hover:border-[#8B597B] flex items-center gap-3 transition"
              >
                <Icon className="w-5 h-5 text-[#8B597B] flex-shrink-0" />
                <span className="font-serif font-bold text-sm text-[#493129]">{cat.title}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Products */}
      <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8B597B]">
              Available for Reservation
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl text-[#493129]">Featured Devices</h2>
          </div>
          <Link href="/catalog" className="text-xs font-bold text-[#8B597B] hover:underline">
            View Full Catalogue ({initialProducts.length}) &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {displayList.map((product) => {
            const primary = product.variants?.[0];
            const price = (primary ? primary.sellingPrice : product.basePrice) || 0;
            const totalStock = (product.variants || []).reduce((s, v) => s + v.stockQuantity, 0);

            return (
              <div
                key={product.id}
                className="rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] overflow-hidden flex flex-col justify-between"
              >
                <Link
                  href={`/product/${product.slug}`}
                  className="relative h-48 bg-[#FFEDDB]/50 block border-b border-[#E8D5C5]/60"
                >
                  <Image
                    src={product.images?.[0] || "/images/products/fallback-product.svg"}
                    alt={product.title}
                    fill
                    loading="lazy"
                    className="object-contain p-4"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  />
                </Link>
                <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#8B597B]">
                      {product.brandName} &bull; {product.categoryName}
                    </p>
                    <Link href={`/product/${product.slug}`}>
                      <h3 className="font-serif text-base font-bold text-[#493129] line-clamp-1 hover:text-[#8B597B]">
                        {product.title}
                      </h3>
                    </Link>
                  </div>

                  <div className="pt-2 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[#493129]">
                        {price > 0 ? formatCurrency(price) : "Enquire"}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          totalStock > 0
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {totalStock > 0 ? `${totalStock} in store` : "Out of stock"}
                      </span>
                    </div>

                    {price > 0 && totalStock > 0 ? (
                      <button
                        type="button"
                        onClick={(e) => handleQuickBook(product, e)}
                        className="w-full py-2 rounded-full bg-[#493129] hover:bg-[#8B597B] text-[#FFEDDB] text-xs font-bold transition"
                      >
                        Add to Booking Bag
                      </button>
                    ) : (
                      <Link
                        href={`/product/${product.slug}`}
                        className="block w-full py-2 rounded-full bg-[#FFDEC7] text-[#493129] text-xs font-bold text-center"
                      >
                        View / Enquire
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
