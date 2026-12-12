import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function mapCartRow(row: any) {
  const v = row.product_variants;
  const p = row.products;
  if (!v || !p) return null;
  return {
    variantId: v.id,
    productId: p.id,
    title: p.title,
    color: v.color,
    storage: v.storage,
    ram: v.ram,
    image: (Array.isArray(p.images) && p.images[0]) || "/images/products/fallback-product.svg",
    price: Number(v.selling_price) || 0,
    mrp: Number(v.mrp) || 0,
    quantity: Number(row.quantity) || 1,
    stockAvailable: Number(v.stock_quantity) || 0,
    sku: v.sku,
    barcode: v.barcode,
    gstRate: 0,
    savedForLater: Boolean(row.saved_for_later),
  };
}

export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [{ data: cartRows, error: cartErr }, { data: wishRows }] = await Promise.all([
      supabase
        .from("cart_items")
        .select(
          "id, quantity, saved_for_later, product_variants(id, sku, barcode, color, ram, storage, selling_price, mrp, stock_quantity), products(id, title, images)"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: true }),
      supabase.from("wishlists").select("product_id").eq("user_id", user.id),
    ]);

    if (cartErr) {
      return NextResponse.json({ error: cartErr.message }, { status: 500 });
    }

    const mapped = (cartRows || []).map(mapCartRow).filter(Boolean) as any[];
    const items = mapped.filter((m) => !m.savedForLater);
    const savedForLater = mapped.filter((m) => m.savedForLater);
    const wishlist = (wishRows || []).map((w: any) => w.product_id);

    return NextResponse.json(
      { userId: user.id, items, savedForLater, wishlist },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load cart" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { action } = body;

    // Ensure user has a cart header row (RLS enforces auth.uid() = user_id)
    const ensureCartId = async (): Promise<string> => {
      const { data: existing } = await supabase
        .from("customer_carts")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (existing?.id) return existing.id;

      const { data: created, error: cErr } = await supabase
        .from("customer_carts")
        .insert({ user_id: user.id })
        .select("id")
        .single();
      if (cErr || !created) throw new Error(cErr?.message || "Failed to initialize cart");
      return created.id;
    };

    if (action === "upsert_item") {
      const { productId, variantId, quantity = 1, savedForLater = false } = body;
      if (!productId || !variantId) {
        return NextResponse.json({ error: "productId and variantId required" }, { status: 400 });
      }
      const cartId = await ensureCartId();
      const qty = Math.max(1, Math.min(20, Number(quantity) || 1));

      const { error } = await supabase.from("cart_items").upsert(
        {
          cart_id: cartId,
          user_id: user.id,
          product_id: productId,
          variant_id: variantId,
          quantity: qty,
          saved_for_later: Boolean(savedForLater),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,variant_id,saved_for_later" }
      );
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    if (action === "remove_item") {
      const { variantId, savedForLater = false } = body;
      const { error } = await supabase
        .from("cart_items")
        .delete()
        .eq("user_id", user.id)
        .eq("variant_id", variantId)
        .eq("saved_for_later", Boolean(savedForLater));
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    if (action === "clear_cart") {
      const { error } = await supabase
        .from("cart_items")
        .delete()
        .eq("user_id", user.id)
        .eq("saved_for_later", false);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    if (action === "toggle_wishlist") {
      const { productId } = body;
      if (!productId) return NextResponse.json({ error: "productId required" }, { status: 400 });
      const { data: existing } = await supabase
        .from("wishlists")
        .select("id")
        .eq("user_id", user.id)
        .eq("product_id", productId)
        .maybeSingle();

      if (existing?.id) {
        await supabase.from("wishlists").delete().eq("id", existing.id).eq("user_id", user.id);
      } else {
        await supabase.from("wishlists").insert({ user_id: user.id, product_id: productId });
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Invalid cart action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Cart operation failed" }, { status: 500 });
  }
}
