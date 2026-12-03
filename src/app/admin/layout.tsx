"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import {
  Smartphone,
  LayoutDashboard,
  Package,
  CalendarCheck,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronRight,
  Users,
  CreditCard,
  MessageSquare,
  Bell,
} from "lucide-react";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    if (pathname?.startsWith("/admin/login") || pathname?.startsWith("/admin/access-denied")) {
      setCheckingAuth(false);
      return;
    }

    fetch("/api/admin/auth", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) {
          router.replace("/admin/login");
        } else {
          setCheckingAuth(false);
        }
      })
      .catch(() => {
        router.replace("/admin/login");
      });
  }, [pathname, router]);

  if (pathname?.startsWith("/admin/login") || pathname?.startsWith("/admin/access-denied")) {
    return <>{children}</>;
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#FFEDDB] text-[#493129] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-full border-3 border-[#8B597B] border-t-transparent animate-spin mx-auto" />
          <p className="text-xs font-medium text-[#493129]/80">
            Verifying owner session...
          </p>
        </div>
      </div>
    );
  }

  // Exact 9 Required Owner Admin Sections
  const navItems = [
    { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/admin/products", label: "Products", icon: Smartphone },
    { href: "/admin/inventory", label: "Inventory", icon: Package },
    { href: "/admin/orders", label: "Bookings", icon: CalendarCheck },
    { href: "/admin/payments", label: "Payments", icon: CreditCard },
    { href: "/admin/enquiries", label: "Customer Enquiries", icon: MessageSquare },
    { href: "/admin/customers", label: "Customers", icon: Users },
    { href: "/admin/notifications", label: "Notifications", icon: Bell },
    { href: "/admin/settings", label: "Store Settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#FFEDDB] text-[#493129] flex flex-col md:flex-row antialiased">
      {/* Mobile Top Bar */}
      <div className="md:hidden flex items-center justify-between p-4 bg-[#FFEDDB] border-b border-[#E8D5C5] sticky top-0 z-30">
        <div>
          <span className="font-serif font-bold text-sm text-[#493129] block leading-tight">
            ANIL COMMUNICATION &amp; ZEROX
          </span>
          <span className="text-[10px] uppercase tracking-wider font-semibold text-[#8B597B]">
            Owner Control Panel
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          className="p-2 text-[#493129] hover:bg-[#FFDEC7] rounded-full"
          aria-label="Toggle menu"
        >
          {mobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`fixed md:sticky top-0 z-40 h-screen w-64 bg-[#FFEDDB] border-r border-[#E8D5C5] flex flex-col justify-between p-5 transition-transform duration-200 ${
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="space-y-5 overflow-y-auto">
          <div className="px-1 pt-1">
            <span className="font-serif font-bold text-base text-[#493129] block leading-tight">
              ANIL COMMUNICATION &amp; ZEROX
            </span>
            <span className="text-[10px] uppercase tracking-wider font-semibold text-[#8B597B]">
              Store Collection Admin
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-[#FFFAF5] border border-[#E8D5C5]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#493129] truncate">
                {user?.name || "Shop Owner"}
              </span>
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full uppercase bg-[#8B597B]/15 text-[#8B597B]">
                Owner
              </span>
            </div>
            <p className="text-[11px] text-[#806D63] mt-0.5 truncate">
              {user?.email || "anilsdayappanavar001@gmail.com"}
            </p>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/admin/dashboard"
                  ? pathname === "/admin" || pathname === "/admin/dashboard"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileSidebarOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-full text-xs font-semibold transition ${
                    isActive
                      ? "bg-[#493129] text-[#FFEDDB]"
                      : "text-[#493129] hover:bg-[#FFDEC7]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    <span>{item.label}</span>
                  </div>
                  {isActive && <ChevronRight className="w-3.5 h-3.5 opacity-70" />}
                </Link>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => {
            logout();
            router.replace("/admin/login");
          }}
          className="w-full py-2.5 px-4 rounded-full border border-[#E8D5C5] bg-[#FFFAF5] hover:bg-[#FFDEC7] text-xs font-bold text-[#493129] flex items-center justify-center gap-2 transition"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </aside>

      <main className="flex-1 min-w-0 overflow-x-hidden">{children}</main>
    </div>
  );
}
