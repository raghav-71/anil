import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { verifyAdminSession } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase/server";
import { mapDbProduct } from "@/lib/supabase/catalog";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const brand = searchParams.get("brand");
  const q = searchParams.get("q")?.toLowerCase();
  const sort = searchParams.get("sort") || "featured";
  const inStockOnly = searchParams.get("inStock") === "true";
  const includeUnpublished = searchParams.get("includeUnpublished") === "true";

  // Require admin session if requesting unpublished products
  if (includeUnpublished && !verifyAdminSession(req)) {
    return NextResponse.json(
      { error: "Unauthorized. Admin authentication required for unpublished products." },
      { status: 401 }
    );
  }

  try {
    const supabase = getServiceSupabase();
    const [{ data: dbProducts, error: pErr }, { data: dbCats }, { data: dbBrands }] =
      await Promise.all([
        supabase.from("products").select("*, variants:product_variants(*)"),
        supabase.from("categories").select("*"),
        supabase.from("brands").select("*"),
      ]);

    if (pErr) {
      return NextResponse.json({ error: pErr.message }, { status: 500 });
    }

    let products = (dbProducts || []).map(mapDbProduct);
    const categories = dbCats || [];
    const brands = dbBrands || [];

    if (!includeUnpublished) {
      products = products.filter((p) => p.isActive);
    }

    if (category && category !== "all") {
      products = products.filter(
        (p) =>
          p.categoryId === category ||
          p.categoryName?.toLowerCase() === category.toLowerCase()
      );
    }

    if (brand && brand !== "all") {
      products = products.filter(
        (p) =>
          p.brandId === brand ||
          p.brandName?.toLowerCase() === brand.toLowerCase()
      );
    }

    if (q) {
      products = products.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.brandName?.toLowerCase().includes(q) ||
          p.variants.some(
            (v: any) =>
              v.barcode?.includes(q) || v.sku?.toLowerCase().includes(q)
          )
      );
    }

    if (inStockOnly) {
      products = products.filter((p) =>
        p.variants.some((v: any) => v.stockQuantity > 0)
      );
    }

    if (sort === "price-low") {
      products.sort((a, b) => a.basePrice - b.basePrice);
    } else if (sort === "price-high") {
      products.sort((a, b) => b.basePrice - a.basePrice);
    } else if (sort === "rating") {
      products.sort((a, b) => b.rating - a.rating);
    } else if (sort === "newest") {
      products.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }

    return NextResponse.json(
      { products, categories, brands },
      {
        headers: {
          "Cache-Control": includeUnpublished
            ? "private, no-store, no-cache, must-revalidate"
            : "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch products" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!verifyAdminSession(req)) {
    return NextResponse.json(
      { error: "Unauthorized. Admin authentication required to create products." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const supabase = getServiceSupabase();

    if (body.categoryName) {
      const { data: existingCats } = await supabase
        .from("categories")
        .select("id, name");
      const existingCat = (existingCats || []).find(
        (c: any) =>
          c.name.toLowerCase() === body.categoryName.toLowerCase() ||
          c.id === body.categoryId
      );
      if (!existingCat) {
        const catSlug = body.categoryName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        const catId = body.categoryId || `cat-${catSlug}`;
        await supabase.from("categories").upsert({
          id: catId,
          name: body.categoryName,
          slug: catSlug,
          description: `${body.categoryName} department`,
          is_active: true,
        });
        body.categoryId = catId;
      } else {
        body.categoryId = existingCat.id;
      }
    }

    if (body.brandName) {
      const { data: existingBrands } = await supabase
        .from("brands")
        .select("id, name");
      const existingBrand = (existingBrands || []).find(
        (b: any) =>
          b.name.toLowerCase() === body.brandName.toLowerCase() ||
          b.id === body.brandId
      );
      if (!existingBrand) {
        const brandSlug = body.brandName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        const brandId = body.brandId || `b-${brandSlug}`;
        await supabase.from("brands").upsert({
          id: brandId,
          name: body.brandName,
          slug: brandSlug,
          is_featured: false,
        });
        body.brandId = brandId;
      } else {
        body.brandId = existingBrand.id;
      }
    }

    const slug =
      body.slug ||
      (body.title
        ? body.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "")
        : `product-${Date.now()}`);
    const productId = body.id || `prod-${slug}`;
    const now = new Date().toISOString();

    const { data: insertedProduct, error: prodErr } = await supabase
      .from("products")
      .upsert({
        id: productId,
        title: body.title,
        slug,
        brand_id: body.brandId,
        brand_name: body.brandName,
        category_id: body.categoryId,
        category_name: body.categoryName,
        short_description: body.shortDescription || "",
        description: body.description || "",
        base_price: Number(body.basePrice) || 0,
        mrp: Number(body.mrp) || 0,
        hsn_code: body.hsnCode || "85171300",
        gst_rate: Number(body.gstRate ?? 0),
        images: Array.isArray(body.images) ? body.images : [],
        is_featured: Boolean(body.isFeatured),
        is_active: body.isActive !== undefined ? Boolean(body.isActive) : true,
        warranty_summary: body.warrantySummary || "1 Year Brand Warranty",
        rating: Number(body.rating) || 4.8,
        review_count: Number(body.reviewCount) || 0,
        highlights: Array.isArray(body.highlights) ? body.highlights : [],
        specifications: body.specifications || {},
        return_policy: body.returnPolicy || null,
        updated_at: now,
      })
      .select()
      .single();

    if (prodErr) {
      return NextResponse.json({ error: prodErr.message }, { status: 400 });
    }

    if (Array.isArray(body.variants) && body.variants.length > 0) {
      const { error: varErr } = await supabase.from("product_variants").upsert(
        body.variants.map((v: any, idx: number) => ({
          id: v.id || `var-${productId}-${idx + 1}`,
          product_id: productId,
          sku: v.sku || `SKU-${productId}-${idx + 1}`,
          barcode: v.barcode || v.sku || `BC-${productId}-${idx + 1}`,
          color: v.color || "Standard",
          color_code: v.colorCode || "#493129",
          ram: v.ram || "",
          storage: v.storage || "",
          selling_price: Number(v.sellingPrice) || Number(body.basePrice) || 0,
          mrp: Number(v.mrp) || Number(body.mrp) || 0,
          cost_price: Number(v.costPrice) || 0,
          stock_quantity: Number(v.stockQuantity) || 0,
          low_stock_threshold: Number(v.lowStockThreshold) || 5,
          is_active: v.isActive !== undefined ? Boolean(v.isActive) : true,
        }))
      );
      if (varErr) {
        return NextResponse.json({ error: varErr.message }, { status: 400 });
      }
    }

    const { data: fullProduct } = await supabase
      .from("products")
      .select("*, variants:product_variants(*)")
      .eq("id", productId)
      .single();

    try {
      revalidatePath("/", "layout");
      revalidatePath("/shop");
      revalidatePath("/catalog");
      revalidatePath("/mobiles");
      revalidatePath("/accessories");
      revalidatePath(`/product/${slug}`);
    } catch {
      // ignore in non-request contexts
    }

    return NextResponse.json(
      { success: true, product: fullProduct ? mapDbProduct(fullProduct) : insertedProduct },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  if (!verifyAdminSession(req)) {
    return NextResponse.json(
      { error: "Unauthorized. Admin authentication required to modify products." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const { id, ...updates } = body;
    if (!id) return NextResponse.json({ error: "Product ID required" }, { status: 400 });

    const supabase = getServiceSupabase();
    const { data: existing } = await supabase
      .from("products")
      .select("id, slug")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const sbUpdate: any = {};
    if (updates.title) sbUpdate.title = updates.title.trim();
    if (updates.slug) sbUpdate.slug = updates.slug.trim();
    if (updates.brandId) sbUpdate.brand_id = updates.brandId;
    if (updates.brandName) sbUpdate.brand_name = updates.brandName;
    if (updates.categoryId) sbUpdate.category_id = updates.categoryId;
    if (updates.categoryName) sbUpdate.category_name = updates.categoryName;
    if (updates.shortDescription !== undefined) sbUpdate.short_description = updates.shortDescription;
    if (updates.description !== undefined) sbUpdate.description = updates.description;
    if (updates.basePrice !== undefined) sbUpdate.base_price = Number(updates.basePrice);
    if (updates.mrp !== undefined) sbUpdate.mrp = Number(updates.mrp);
    if (updates.hsnCode) sbUpdate.hsn_code = updates.hsnCode;
    if (updates.gstRate !== undefined) sbUpdate.gst_rate = Number(updates.gstRate);
    if (updates.images) sbUpdate.images = updates.images;
    if (updates.isFeatured !== undefined) sbUpdate.is_featured = Boolean(updates.isFeatured);
    if (updates.isActive !== undefined) sbUpdate.is_active = Boolean(updates.isActive);
    if (updates.warrantySummary) sbUpdate.warranty_summary = updates.warrantySummary;
    if (updates.returnPolicy !== undefined) sbUpdate.return_policy = updates.returnPolicy;
    if (updates.highlights) sbUpdate.highlights = updates.highlights;
    if (updates.specifications) sbUpdate.specifications = updates.specifications;

    if (Object.keys(sbUpdate).length > 0) {
      sbUpdate.updated_at = new Date().toISOString();
      const { error: upErr } = await supabase.from("products").update(sbUpdate).eq("id", id);
      if (upErr) {
        return NextResponse.json({ error: upErr.message }, { status: 400 });
      }
    }

    if (updates.variants && Array.isArray(updates.variants) && updates.variants.length > 0) {
      for (const v of updates.variants) {
        const vId = v.id || `var-${id}-${Math.random().toString(36).substring(2, 7)}`;
        const vSellingPrice = Number(v.sellingPrice) || Number(updates.basePrice) || 0;
        const vMrp = Number(v.mrp) || Number(updates.mrp) || 0;

        await supabase.from("product_variants").upsert({
          id: vId,
          product_id: id,
          sku: v.sku || `SKU-${id}-${vId}`,
          barcode: v.barcode || v.sku || `BC-${vId}`,
          color: v.color || "Standard",
          color_code: v.colorCode || "#493129",
          ram: v.ram || "",
          storage: v.storage || "",
          selling_price: vSellingPrice,
          mrp: vMrp,
          cost_price: Number(v.costPrice) || 0,
          stock_quantity: Number(v.stockQuantity) || 0,
          low_stock_threshold: Number(v.lowStockThreshold) || 5,
          is_active: v.isActive !== undefined ? Boolean(v.isActive) : true,
        });
      }
    } else if (updates.basePrice !== undefined || updates.mrp !== undefined) {
      const varUpdate: any = {};
      if (updates.basePrice !== undefined) varUpdate.selling_price = Number(updates.basePrice);
      if (updates.mrp !== undefined) varUpdate.mrp = Number(updates.mrp);
      await supabase.from("product_variants").update(varUpdate).eq("product_id", id);
    }

    const { data: fullProduct } = await supabase
      .from("products")
      .select("*, variants:product_variants(*)")
      .eq("id", id)
      .single();

    try {
      revalidatePath("/", "layout");
      revalidatePath("/shop");
      revalidatePath("/catalog");
      revalidatePath("/mobiles");
      revalidatePath("/accessories");
      if (fullProduct?.slug || existing.slug) {
        revalidatePath(`/product/${fullProduct?.slug || existing.slug}`);
      }
    } catch {
      // ignore
    }

    return NextResponse.json(
      { success: true, product: fullProduct ? mapDbProduct(fullProduct) : null },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!verifyAdminSession(req)) {
    return NextResponse.json(
      { error: "Unauthorized. Admin authentication required to delete products." },
      { status: 401 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Product ID required" }, { status: 400 });

    const supabase = getServiceSupabase();
    const { data: existing } = await supabase
      .from("products")
      .select("id, slug")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const { error } = await supabase
      .from("products")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    try {
      revalidatePath("/", "layout");
      revalidatePath("/shop");
      revalidatePath("/catalog");
      revalidatePath("/mobiles");
      revalidatePath("/accessories");
      if (existing.slug) revalidatePath(`/product/${existing.slug}`);
    } catch {
      // ignore
    }

    return NextResponse.json(
      { success: true },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
