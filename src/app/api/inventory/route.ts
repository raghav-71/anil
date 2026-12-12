import { NextRequest, NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!verifyAdminSession(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = getServiceSupabase();
    const { data: dbVariants, error } = await supabase
      .from("product_variants")
      .select("*, products(id, title, brand_name, category_name)");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const inventoryList = (dbVariants || []).map((v: any) => {
      const stockQuantity = Number(v.stock_quantity) || 0;
      const lowStockThreshold = Number(v.low_stock_threshold) || 5;
      const sellingPrice = Number(v.selling_price) || 0;
      const costPrice = Number(v.cost_price) || 0;
      return {
        productId: v.product_id,
        productTitle: v.products?.title || "Product",
        brandName: v.products?.brand_name || "General",
        categoryName: v.products?.category_name || "General",
        variantId: v.id,
        sku: v.sku,
        barcode: v.barcode,
        variantName: `${v.color || ""} ${v.storage || ""}`.trim() || "Standard",
        stockQuantity,
        lowStockThreshold,
        sellingPrice,
        costPrice,
        stockValue: stockQuantity * (costPrice || sellingPrice * 0.8),
        isLowStock: stockQuantity <= lowStockThreshold && stockQuantity > 0,
        isOutOfStock: stockQuantity === 0,
      };
    });

    const { data: dbMovements, error: movErr } = await supabase
      .from("inventory_movements")
      .select("*")
      .order("created_at", { ascending: false });

    if (movErr) {
      return NextResponse.json({ error: movErr.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        inventoryList,
        movements: dbMovements || [],
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load inventory" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!verifyAdminSession(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { variantId, quantityChange, type, notes, performedBy } = body;
    const delta = Number(quantityChange);

    if (!variantId || Number.isNaN(delta) || delta === 0) {
      return NextResponse.json(
        { error: "Valid variantId and non-zero quantityChange are required." },
        { status: 400 }
      );
    }

    const supabase = getServiceSupabase();
    const { data: variant, error: vErr } = await supabase
      .from("product_variants")
      .select("id, stock_quantity")
      .eq("id", variantId)
      .maybeSingle();

    if (vErr || !variant) {
      return NextResponse.json(
        { error: "Stock adjustment failed. Invalid variant ID." },
        { status: 400 }
      );
    }

    const newStock = Number(variant.stock_quantity || 0) + delta;
    if (newStock < 0) {
      return NextResponse.json(
        { error: "Stock adjustment failed. Insufficient stock." },
        { status: 400 }
      );
    }

    const { error: updateErr } = await supabase
      .from("product_variants")
      .update({ stock_quantity: newStock })
      .eq("id", variantId);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    const { error: movErr } = await supabase.from("inventory_movements").insert([
      {
        variant_id: variantId,
        quantity_change: delta,
        movement_type: type || "manual_adjustment",
        notes: notes || "Manual stock adjustment",
        performed_by: performedBy || "Shop Owner",
      },
    ]);

    if (movErr) {
      console.warn("[Inventory] Movement log warning:", movErr.message);
    }

    return NextResponse.json(
      { success: true, stockQuantity: newStock },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
