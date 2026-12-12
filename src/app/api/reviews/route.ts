import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase, getServiceSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get("productId") || undefined;

    const supabase = getServiceSupabase();
    let query = supabase.from("reviews").select("*").order("created_at", { ascending: false });
    if (productId) query = query.eq("product_id", productId);
    const { data: dbReviews, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const reviews = (dbReviews || []).map((r: any) => ({
      id: r.id,
      productId: r.product_id,
      productName: r.product_name,
      userName: r.user_name,
      rating: r.rating,
      title: r.title,
      comment: r.comment,
      isVerifiedPurchase: r.is_verified_purchase,
      helpfulVotes: r.helpful_votes,
      date: r.created_at ? r.created_at.split("T")[0] : new Date().toISOString().split("T")[0],
    }));

    return NextResponse.json({ success: true, reviews });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to fetch reviews" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const serverClient = await createServerSupabase();
    const {
      data: { user },
      error: authErr,
    } = await serverClient.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json({ error: "Authentication required to post a review" }, { status: 401 });
    }

    const body = await req.json();
    const { productId, productName, userName, rating, title, comment } = body;

    if (!productId || !userName || !rating || !comment) {
      return NextResponse.json({ error: "Missing required review fields" }, { status: 400 });
    }

    if (rating < 1 || rating > 5) {
      return NextResponse.json({ error: "Rating must be between 1 and 5" }, { status: 400 });
    }

    const supabase = getServiceSupabase();

    const { data: inserted, error: insertErr } = await supabase
      .from("reviews")
      .insert([
        {
          product_id: productId,
          product_name: productName || "Product",
          user_name: userName.trim(),
          rating: Number(rating),
          title: title?.trim() || "Customer Review",
          comment: comment.trim(),
          is_verified_purchase: true,
          helpful_votes: 0,
        },
      ])
      .select()
      .single();

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      review: {
        id: inserted.id,
        productId: inserted.product_id,
        productName: inserted.product_name,
        userName: inserted.user_name,
        rating: inserted.rating,
        title: inserted.title,
        comment: inserted.comment,
        isVerifiedPurchase: inserted.is_verified_purchase,
        helpfulVotes: inserted.helpful_votes,
        date: inserted.created_at ? inserted.created_at.split("T")[0] : new Date().toISOString().split("T")[0],
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to submit review" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const serverClient = await createServerSupabase();
    const {
      data: { user },
      error: authErr,
    } = await serverClient.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json({ error: "Authentication required to vote" }, { status: 401 });
    }

    const body = await req.json();
    const { reviewId } = body;
    if (!reviewId) {
      return NextResponse.json({ error: "Review ID required" }, { status: 400 });
    }

    const supabase = getServiceSupabase();
    const { data: existing, error: fetchErr } = await supabase
      .from("reviews")
      .select("id, helpful_votes")
      .eq("id", reviewId)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: fetchErr?.message || "Review not found" }, { status: 404 });
    }

    const { error } = await supabase
      .from("reviews")
      .update({ helpful_votes: (Number(existing.helpful_votes) || 0) + 1 })
      .eq("id", reviewId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to vote" }, { status: 500 });
  }
}
