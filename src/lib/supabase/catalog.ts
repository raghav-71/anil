import { unstable_cache } from "next/cache";
import { getServiceSupabase } from "@/lib/supabase/server";
import { db } from "@/lib/database/store";
import { Product, Category, Brand } from "@/types";

function mapDbProduct(p: any): Product {
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    brandId: p.brand_id,
    brandName: p.brand_name,
    categoryId: p.category_id,
    categoryName: p.category_name,
    shortDescription: p.short_description,
    description: p.description,
    basePrice: Number(p.base_price) || 0,
    mrp: Number(p.mrp) || 0,
    hsnCode: p.hsn_code || "85171300",
    gstRate: Number(p.gst_rate) || 0,
    images: Array.isArray(p.images) ? p.images : [],
    isFeatured: Boolean(p.is_featured),
    isActive: Boolean(p.is_active),
    warrantySummary: p.warranty_summary || "1 Year Brand Warranty",
    rating: Number(p.rating) || 4.8,
    reviewCount: Number(p.review_count) || 0,
    variants: (p.variants || []).map((v: any) => ({
      id: v.id,
      productId: v.product_id,
      sku: v.sku,
      barcode: v.barcode,
      color: v.color,
      colorCode: v.color_code,
      ram: v.ram,
      storage: v.storage,
      sellingPrice: Number(v.selling_price) || 0,
      mrp: Number(v.mrp) || 0,
      costPrice: Number(v.cost_price) || 0,
      stockQuantity: Number(v.stock_quantity) || 0,
      lowStockThreshold: Number(v.low_stock_threshold) || 5,
      isActive: Boolean(v.is_active),
    })),
    highlights: Array.isArray(p.highlights) ? p.highlights : [],
    specifications: p.specifications || {},
    returnPolicy: p.return_policy,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  };
}

export const getCachedStorefrontCatalog = unstable_cache(
  async (): Promise<{ products: Product[]; categories: Category[]; brands: Brand[] }> => {
    try {
      const supabase = getServiceSupabase();
      const [{ data: dbProducts, error: pErr }, { data: dbCats }, { data: dbBrands }] =
        await Promise.all([
          supabase
            .from("products")
            .select("*, variants:product_variants(*)")
            .eq("is_active", true)
            .order("created_at", { ascending: false }),
          supabase.from("categories").select("*").eq("is_active", true).order("sort_order"),
          supabase.from("brands").select("*").order("name"),
        ]);

      if (!pErr && dbProducts && dbProducts.length > 0) {
        return {
          products: dbProducts.map(mapDbProduct),
          categories:
            dbCats && dbCats.length > 0
              ? dbCats.map((c: any) => ({
                  id: c.id,
                  name: c.name,
                  slug: c.slug,
                  description: c.description,
                  imageUrl: c.image_url,
                  isActive: Boolean(c.is_active),
                }))
              : db.getCategories(),
          brands:
            dbBrands && dbBrands.length > 0
              ? dbBrands.map((b: any) => ({
                  id: b.id,
                  name: b.name,
                  slug: b.slug,
                  logoUrl: b.logo_url,
                  bannerUrl: b.banner_url,
                  isFeatured: Boolean(b.is_featured),
                }))
              : db.getBrands(),
        };
      }
    } catch (err) {
      console.warn("[Catalog SSR] Falling back to local catalog snapshot:", err);
    }

    return {
      products: db.getProducts().filter((p) => p.isActive),
      categories: db.getCategories(),
      brands: db.getBrands(),
    };
  },
  ["storefront-catalog-v1"],
  { revalidate: 60 }
);

export async function getProductBySlugServer(slug: string): Promise<Product | null> {
  try {
    const supabase = getServiceSupabase();
    const { data, error } = await supabase
      .from("products")
      .select("*, variants:product_variants(*)")
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();

    if (!error && data) {
      return mapDbProduct(data);
    }
  } catch {}

  const fallback = db.getProducts().find((p) => p.slug === slug && p.isActive);
  return fallback || null;
}
