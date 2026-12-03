import React from "react";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { CatalogClient } from "@/components/storefront/CatalogClient";
import { getCachedStorefrontCatalog } from "@/lib/supabase/catalog";

export const revalidate = 60;

export default async function CatalogPage() {
  const { products } = await getCachedStorefrontCatalog();

  return (
    <div className="flex flex-col min-h-screen bg-[#FFEDDB]">
      <Navbar />
      <CatalogClient initialProducts={products} />
      <Footer />
    </div>
  );
}
