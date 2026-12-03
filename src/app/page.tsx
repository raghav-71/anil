import React from "react";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { HomeStorefront } from "@/components/storefront/HomeStorefront";
import { getCachedStorefrontCatalog } from "@/lib/supabase/catalog";

export const revalidate = 60;

export default async function HomePage() {
  const { products } = await getCachedStorefrontCatalog();

  return (
    <div className="flex flex-col min-h-screen bg-[#FFEDDB]">
      <Navbar />
      <HomeStorefront initialProducts={products} />
      <Footer />
    </div>
  );
}
