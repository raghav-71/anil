"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  RefreshCw,
  CalendarCheck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  CreditCard,
  Percent,
  Wallet,
} from "lucide-react";

export const dynamic = "force-dynamic";

interface DashboardSummary {
  totalBookings: number;
  todaysBookings: number;
  pendingCollections: number;
  partiallyPaidBookings: number;
  fullyPaidBookings: number;
  totalVerifiedAdvancePayments: number;
  totalVerifiedFullPayments: number;
  outstandingCollectionBalances: number;
  collectedOrders: number;
  lowStockProducts: number;
  newEnquiries: number;
  totalProducts: number;
}

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [recentBookings, setRecentBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/dashboard", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setSummary(d.summary);
        setRecentBookings(d.recentBookings || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading || !summary) {
    return (
      <div className="p-10 text-center text-[#8B597B] text-xs">
        Loading live Supabase dashboard metrics...
      </div>
    );
  }

  const cards = [
    { label: "Total Bookings", value: summary.totalBookings, icon: CalendarCheck },
    { label: "Today's Bookings", value: summary.todaysBookings, icon: CalendarCheck },
    { label: "Pending Collections", value: summary.pendingCollections, icon: Clock },
    { label: "Collected Orders", value: summary.collectedOrders, icon: CheckCircle2 },
    { label: "Partially Paid Bookings", value: summary.partiallyPaidBookings, icon: Percent },
    { label: "Fully Paid Bookings", value: summary.fullyPaidBookings, icon: CreditCard },
    {
      label: "Verified Advance Payments",
      value: formatCurrency(summary.totalVerifiedAdvancePayments),
      icon: Wallet,
    },
    {
      label: "Verified Full & Balance Payments",
      value: formatCurrency(summary.totalVerifiedFullPayments),
      icon: CreditCard,
    },
    {
      label: "Outstanding Store Balances",
      value: formatCurrency(summary.outstandingCollectionBalances),
      icon: Wallet,
    },
    { label: "Low-Stock Variants", value: summary.lowStockProducts, icon: AlertTriangle },
    { label: "New Enquiries", value: summary.newEnquiries, icon: MessageSquare },
  ];

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E8D5C5] pb-5">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B597B]">
            Owner Control Center &bull; Live Supabase Data
          </span>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#493129]">
            Store Collection Dashboard
          </h1>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="px-4 py-2 rounded-full bg-[#FFFAF5] border border-[#E8D5C5] hover:bg-[#FFDEC7] text-xs font-bold text-[#493129] inline-flex items-center gap-2 self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="p-4 rounded-2xl bg-[#FFFAF5] border border-[#E8D5C5] space-y-1.5"
            >
              <div className="flex items-center justify-between text-[#806D63]">
                <span className="text-[11px] font-semibold">{c.label}</span>
                <Icon className="w-4 h-4 text-[#8B597B]" />
              </div>
              <div className="text-2xl font-serif font-bold text-[#493129]">{c.value}</div>
            </div>
          );
        })}
      </div>

      {/* Recent Bookings */}
      <div className="rounded-3xl bg-[#FFFAF5] border border-[#E8D5C5] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E8D5C5] flex items-center justify-between">
          <h2 className="font-serif text-lg font-bold text-[#493129]">Recent Bookings</h2>
          <Link href="/admin/orders" className="text-xs font-bold text-[#8B597B] hover:underline">
            Manage All Bookings &rarr;
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FFDEC7]/60 text-[#493129] uppercase text-[10px]">
              <tr>
                <th className="py-3 px-4">Booking ID</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4 text-right">Paid</th>
                <th className="py-3 px-4 text-right">Balance Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8D5C5] bg-white">
              {recentBookings.map((b) => (
                <tr key={b.id}>
                  <td className="py-3 px-4 font-mono font-bold text-[#493129]">
                    #{b.order_number}
                    <div className="text-[10px] font-normal text-[#806D63]">
                      {formatDate(b.created_at)}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#493129]">{b.customer_name}</div>
                    <div className="text-[10px] text-[#806D63]">+91 {b.customer_phone}</div>
                  </td>
                  <td className="py-3 px-4 font-semibold">{b.booking_status}</td>
                  <td className="py-3 px-4">{b.payment_state}</td>
                  <td className="py-3 px-4 text-right font-bold">
                    {formatCurrency(Number(b.amount_paid || 0))}
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-[#8B597B]">
                    {formatCurrency(Number(b.balance_due || 0))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
