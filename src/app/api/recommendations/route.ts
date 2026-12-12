import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabase } from "@/lib/supabase/server";
import { mapDbProduct } from "@/lib/supabase/catalog";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get("productId");
    const supabase = getServiceSupabase();

    const { data: dbProducts, error } = await supabase
      .from("products")
      .select("*, variants:product_variants(*)")
      .eq("is_active", true)
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const all = (dbProducts || []).map(mapDbProduct);

    if (productId) {
      const target = all.find((p) => p.id === productId);
      const similar = all
        .filter((p) => p.id !== productId && p.categoryId === target?.categoryId)
        .slice(0, 4);

      const accessories = all
        .filter(
          (p) =>
            p.id !== productId &&
            (p.categoryId === "cat-earbuds" ||
              p.categoryId === "cat-neckbands" ||
              p.categoryId === "cat-headphones" ||
              p.categoryName?.toLowerCase().includes("earbud") ||
              p.categoryName?.toLowerCase().includes("headphone"))
        )
        .slice(0, 3);

      const bundle = target ? [target, ...accessories.slice(0, 2)] : accessories.slice(0, 2);

      return NextResponse.json({
        success: true,
        bundle,
        similar,
      });
    }

    const trending = all.filter((p) => p.isFeatured).slice(0, 4);
    const bestSellers = all.slice(0, 4);

    return NextResponse.json({
      success: true,
      trending,
      bestSellers,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to fetch recommendations" },
      { status: 500 }
    );
  }
}
