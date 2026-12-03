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

    const [
      { data: ordersData },
      { data: paymentsData },
      { data: variantsData },
      { count: newEnquiriesCount },
      { count: totalProductsCount },
    ] = await Promise.all([
      supabase
        .from("orders")
        .select("*, items:order_items(*)")
        .order("created_at", { ascending: false }),
      supabase.from("booking_payments").select("*").in("status", ["verified", "captured"]),
      supabase.from("product_variants").select("id, stock_quantity, low_stock_threshold, is_active"),
      supabase
        .from("customer_enquiries")
        .select("*", { count: "exact", head: true })
        .eq("status", "new"),
      supabase.from("products").select("*", { count: "exact", head: true }).eq("is_active", true),
    ]);

    const orders = ordersData || [];
    const payments = paymentsData || [];
    const variants = (variantsData || []).filter((v: any) => v.is_active);

    const todayStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const todaysBookings = orders.filter((o: any) => {
      const d = new Date(o.created_at).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      return d === todayStr;
    }).length;

    const pendingCollections = orders.filter((o: any) =>
      ["Reserved", "Awaiting Store Collection"].includes(o.booking_status)
    ).length;

    const partiallyPaidBookings = orders.filter(
      (o: any) => o.payment_state === "Partially Paid"
    ).length;

    const fullyPaidBookings = orders.filter((o: any) => o.payment_state === "Fully Paid").length;

    const collectedOrders = orders.filter((o: any) => o.booking_status === "Collected").length;

    const totalVerifiedAdvancePayments = payments
      .filter((p: any) => p.payment_stage === "online_advance_10")
      .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);

    const totalVerifiedFullPayments = payments
      .filter((p: any) => p.payment_stage === "online_full_100" || p.payment_stage === "store_balance")
      .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);

    const outstandingCollectionBalances = orders
      .filter((o: any) => ["Reserved", "Awaiting Store Collection"].includes(o.booking_status))
      .reduce((sum: number, o: any) => sum + Number(o.balance_due || 0), 0);

    const lowStockProducts = variants.filter(
      (v: any) => Number(v.stock_quantity) <= Number(v.low_stock_threshold || 5)
    ).length;

    return NextResponse.json(
      {
        summary: {
          totalBookings: orders.length,
          todaysBookings,
          pendingCollections,
          partiallyPaidBookings,
          fullyPaidBookings,
          totalVerifiedAdvancePayments,
          totalVerifiedFullPayments,
          outstandingCollectionBalances,
          collectedOrders,
          lowStockProducts,
          newEnquiries: newEnquiriesCount || 0,
          totalProducts: totalProductsCount || 0,
        },
        recentBookings: orders.slice(0, 12),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load dashboard metrics" },
      { status: 500 }
    );
  }
}
