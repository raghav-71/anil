import { NextRequest, NextResponse } from "next/server";
import { deviceAuth } from "@/lib/device-auth";
import { verifyAdminSession } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const isAdmin = verifyAdminSession(req);

  const deviceToken =
    req.headers.get("x-device-token") ||
    req.cookies.get("anil_trusted_device_token")?.value;

  const deviceCheck = deviceToken
    ? await deviceAuth.isDeviceAuthorizedAsync(deviceToken)
    : { authorized: false, reason: "No device token" };

  if (!isAdmin && !deviceCheck.authorized) {
    return NextResponse.json(
      { error: "Invoice Access Denied: Unauthorized admin session or trusted device required." },
      { status: 401 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.toLowerCase();

    const supabase = getServiceSupabase();
    const { data: dbInvoices, error } = await supabase
      .from("invoices")
      .select("*, items:invoice_items(*)")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let invoices = (dbInvoices || []).map((inv: any) => ({
      id: inv.id,
      invoiceNumber: inv.invoice_number,
      invoiceType: inv.invoice_type || "b2c",
      orderId: inv.order_id,
      customerName: inv.customer_name,
      customerPhone: inv.customer_phone,
      customerGstin: inv.customer_gstin,
      subtotal: Number(inv.subtotal) || 0,
      discountAmount: Number(inv.discount_amount) || 0,
      cgstAmount: Number(inv.cgst_amount) || 0,
      sgstAmount: Number(inv.sgst_amount) || 0,
      igstAmount: Number(inv.igst_amount) || 0,
      grandTotal: Number(inv.grand_total) || 0,
      amountReceived: Number(inv.amount_received) || 0,
      changeReturned: Number(inv.change_returned) || 0,
      pdfUrl: inv.pdf_url,
      createdAt: inv.created_at,
      items: (inv.items || []).map((item: any) => ({
        id: item.id,
        productName: item.product_name,
        hsnCode: item.hsn_code,
        quantity: Number(item.quantity) || 1,
        unitPrice: Number(item.unit_price) || 0,
        discount: Number(item.discount) || 0,
        totalPrice: Number(item.total_price) || Number(item.unit_price) * Number(item.quantity || 1),
      })),
    }));

    if (q) {
      invoices = invoices.filter(
        (inv) =>
          inv.invoiceNumber?.toLowerCase().includes(q) ||
          inv.customerName?.toLowerCase().includes(q) ||
          inv.customerPhone?.includes(q) ||
          (inv.customerGstin && inv.customerGstin.toLowerCase().includes(q))
      );
    }

    return NextResponse.json(
      { invoices },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load invoices" }, { status: 500 });
  }
}
