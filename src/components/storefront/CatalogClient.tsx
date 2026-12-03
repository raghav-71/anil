"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Product } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { useCart } from "@/lib/cart-context";
import { Search } from "lucide-react";

const CATEGORIES = [
  "All",
  "Smartphones",
  "Keypad Phones",
  "Earbuds",
  "Neckbands",
  "Headphones",
] as const;

const PAGE_SIZE = 12;

export function CatalogClient({ initialProducts }: { initialProducts: Product[] }) {
  const { addItem } = useCart();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [rawQuery, setRawQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(rawQuery.trim().toLowerCase());
      setPage(1);
    }, 200);
    return () => clearTimeout(t);
  }, [rawQuery]);

  const filtered = useMemo(() => {
    return initialProducts.filter((p) => {
      const catMatch =
        category === "All" ||
        p.categoryName === category ||
        (category === "Headphones" && p.categoryName?.includes("Headphones"));
      if (!catMatch) return false;
      if (!debouncedQuery) return true;
      const hay = [
        p.title,
        p.brandName,
        p.categoryName,
        ...p.variants.map((v) => `${v.ram || ""} ${v.storage || ""} ${v.color || ""}`),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(debouncedQuery);
    });
  }, [initialProducts, category, debouncedQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full">
      <header className="text-center max-w-2xl mx-auto mb-8 space-y-3">
        <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#8B597B]">
          ANIL COMMUNICATION &amp; ZEROX &bull; IN-STORE COLLECTION
        </p>
        <h1 className="font-serif text-3xl sm:text-5xl text-[#493129]">Product Catalogue</h1>
        <div className="pt-2 relative max-w-lg mx-auto">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-[#8B597B]" />
          <input
            value={rawQuery}
            onChange={(e) => setRawQuery(e.target.value)}
            placeholder="Search smartphones, earbuds, neckbands..."
            className="w-full pl-11 pr-4 py-3 rounded-full border border-[#E8D5C5] bg-white text-xs sm:text-sm text-[#493129] focus:outline-none focus:border-[#8B597B]"
          />
        </div>
      </header>

      <nav className="flex justify-center flex-wrap gap-2 mb-8">
        {CATEGORIES.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => {
              setCategory(item);
              setPage(1);
            }}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition ${
              category === item
                ? "bg-[#493129] text-[#FFEDDB]"
                : "bg-[#FFFAF5] text-[#493129] border border-[#E8D5C5] hover:bg-[#FFDEC7]"
            }`}
          >
            {item}
          </button>
        ))}
      </nav>

      {paged.length === 0 ? (
        <div className="text-center py-16 text-xs text-[#806D63]">
          No matching products found.
        </div>
      ) : (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {paged.map((product) => {
              const primary = product.variants?.[0];
              const price = (primary ? primary.sellingPrice : product.basePrice) || 0;
              const stock = (product.variants || []).reduce((s, v) => s + v.stockQuantity, 0);

              return (
                <article
                  key={product.id}
                  className="rounded-3xl border border-[#E8D5C5] bg-[#FFFAF5] overflow-hidden flex flex-col justify-between"
                >
                  <Link
                    href={`/product/${product.slug}`}
                    className="relative h-48 bg-[#FFEDDB]/50 block border-b border-[#E8D5C5]/50"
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
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#8B597B]">
                        {product.brandName} &bull; {product.categoryName}
                      </p>
                      <Link href={`/product/${product.slug}`}>
                        <h2 className="font-serif text-base font-bold text-[#493129] line-clamp-1 hover:text-[#8B597B]">
                          {product.title}
                        </h2>
                      </Link>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-[#493129]">
                          {price > 0 ? formatCurrency(price) : "Enquire"}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            stock > 0 ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {stock > 0 ? `${stock} in store` : "Out of stock"}
                        </span>
                      </div>
                      {price > 0 && stock > 0 && primary ? (
                        <button
                          type="button"
                          onClick={() =>
                            addItem({
                              variantId: primary.id,
                              productId: product.id,
                              title: product.title,
                              color: primary.color,
                              storage: primary.storage,
                              ram: primary.ram,
                              image: product.images?.[0] || "/images/products/fallback-product.svg",
                              price: primary.sellingPrice,
                              mrp: primary.mrp,
                              quantity: 1,
                              stockAvailable: primary.stockQuantity,
                              sku: primary.sku,
                              barcode: primary.barcode,
                              gstRate: 0,
                            })
                          }
                          className="w-full py-2 rounded-full bg-[#493129] hover:bg-[#8B597B] text-[#FFEDDB] text-xs font-bold transition"
                        >
                          Add to Booking Bag
                        </button>
                      ) : (
                        <Link
                          href={`/product/${product.slug}`}
                          className="block w-full py-2 rounded-full bg-[#FFDEC7] text-[#493129] text-xs font-bold text-center"
                        >
                          View Details
                        </Link>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-8 text-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-4 py-2 rounded-full bg-[#FFFAF5] border border-[#E8D5C5] disabled:opacity-40 font-semibold"
              >
                Previous
              </button>
              <span className="text-[#493129] font-semibold">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-4 py-2 rounded-full bg-[#FFFAF5] border border-[#E8D5C5] disabled:opacity-40 font-semibold"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
