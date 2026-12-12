import React from "react";
import Link from "next/link";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { ProductDetailClient } from "@/components/storefront/ProductDetailClient";
import { getProductBySlugServer } from "@/lib/supabase/catalog";

export const revalidate = 60;

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlugServer(slug);

  if (!product) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FFEDDB]">
        <Navbar />
        <main className="flex-1 flex flex-col items-center justify-center text-center p-8">
          <h1 className="font-serif text-2xl text-[#493129]">Product Not Found</h1>
          <p className="text-xs text-[#806D63] mt-1">
            This item is currently unavailable in our store catalogue.
          </p>
          <Link
            href="/catalog"
            className="mt-4 px-6 py-2.5 bg-[#EFA3A0] text-[#493129] rounded-full text-xs font-bold"
          >
            Browse Catalogue
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FFEDDB]">
      <Navbar />
      <ProductDetailClient product={product} />
      <Footer />
    </div>
  );
}
