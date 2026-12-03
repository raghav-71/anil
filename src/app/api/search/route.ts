import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabase } from "@/lib/supabase/server";
import { db } from "@/lib/database/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = (searchParams.get("q") || "").trim().toLowerCase();

    if (!query) {
      return NextResponse.json({
        success: true,
        popular: ["Moto G37 Power", "Redmi A7 Pro", "boAt Airdopes", "Lava A3", "OPPO A6"],
        products: [],
        categories: [],
        brands: [],
      });
    }

    try {
      const supabase = getServiceSupabase();
      const { data, error } = await supabase
        .from("products")
        .select("id, title, slug, brand_name, category_name, base_price, mrp, images, rating, variants:product_variants(stock_quantity, sku, barcode)")
        .eq("is_active", true)
        .or(`title.ilike.%${query}%,brand_name.ilike.%${query}%,category_name.ilike.%${query}%`)
        .limit(8);

      if (!error && data) {
        const products = data.map((p: any) => ({
          id: p.id,
          title: p.title,
          slug: p.slug,
          brand: p.brand_name,
          category: p.category_name,
          price: Number(p.base_price) || 0,
          mrp: Number(p.mrp) || 0,
          image: p.images?.[0] || "/images/products/fallback-product.svg",
          rating: Number(p.rating) || 4.8,
          stockAvailable: (p.variants || []).reduce(
            (sum: number, v: any) => sum + (Number(v.stock_quantity) || 0),
            0
          ),
        }));

        return NextResponse.json({
          success: true,
          query,
          products,
          categories: [],
          brands: [],
        });
      }
    } catch {}

    const fallbackProducts = db
      .getProducts()
      .filter(
        (p) =>
          p.isActive &&
          (p.title.toLowerCase().includes(query) ||
            p.brandName.toLowerCase().includes(query) ||
            p.categoryName.toLowerCase().includes(query))
      )
      .slice(0, 8)
      .map((p) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        brand: p.brandName,
        category: p.categoryName,
        price: p.basePrice,
        mrp: p.mrp,
        image: p.images[0] || "/images/products/fallback-product.svg",
        rating: p.rating,
        stockAvailable: p.variants.reduce((acc, v) => acc + v.stockQuantity, 0),
      }));

    return NextResponse.json({
      success: true,
      query,
      products: fallbackProducts,
      categories: [],
      brands: [],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Search failed" }, { status: 500 });
  }
}
