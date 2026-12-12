"use client";

import React, { useState, useEffect, useMemo } from "react";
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
  PanelLeftClose,
  PanelLeftOpen,
  ExternalLink,
} from "lucide-react";

const SIDEBAR_COLLAPSED_KEY = "anil_admin_sidebar_collapsed";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "";
  const router = useRouter();
  const { user, logout } = useAuth();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [isSubdomainAdmin, setIsSubdomainAdmin] = useState(false);
  const [storefrontUrl, setStorefrontUrl] = useState("/");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const hostname = window.location.hostname.toLowerCase();
      const configuredAdminHost = (process.env.NEXT_PUBLIC_ADMIN_HOST || "").toLowerCase();
      const subdomainMode =
        hostname.startsWith("admin.") || (Boolean(configuredAdminHost) && hostname === configuredAdminHost);
      setIsSubdomainAdmin(subdomainMode);

      if (process.env.NEXT_PUBLIC_STOREFRONT_URL) {
        setStorefrontUrl(process.env.NEXT_PUBLIC_STOREFRONT_URL);
      } else if (hostname === "admin.localhost") {
        setStorefrontUrl(`${window.location.protocol}//localhost:${window.location.port || "3000"}/`);
      } else if (subdomainMode) {
        setStorefrontUrl(`${window.location.protocol}//${hostname.replace(/^admin\./, "www.")}/`);
      } else {
        setStorefrontUrl("/");
      }

      try {
        const saved = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
        if (saved === "true") setSidebarCollapsed(true);
      } catch {
        // ignore storage restrictions
      }
    }
  }, []);

  const isAuthBypassPage =
    pathname === "/login" ||
    pathname.startsWith("/admin/login") ||
    pathname === "/access-denied" ||
    pathname.startsWith("/admin/access-denied");

  const loginPath = isSubdomainAdmin ? "/login" : "/admin/login";

  useEffect(() => {
    if (isAuthBypassPage) {
      setCheckingAuth(false);
      return;
    }

    let cancelled = false;
    fetch("/api/admin/auth", { cache: "no-store" })
      .then((res) => {
        if (cancelled) return;
        if (!res.ok) {
          router.replace(loginPath);
        } else {
          setCheckingAuth(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          router.replace(loginPath);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthBypassPage, loginPath, router]);

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const navItems = useMemo(
    () => [
      { slug: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { slug: "/products", label: "Products", icon: Smartphone },
      { slug: "/inventory", label: "Inventory", icon: Package },
      { slug: "/orders", label: "Bookings", icon: CalendarCheck },
      { slug: "/payments", label: "Payments", icon: CreditCard },
      { slug: "/enquiries", label: "Customer Enquiries", icon: MessageSquare },
      { slug: "/customers", label: "Customers", icon: Users },
      { slug: "/notifications", label: "Notifications", icon: Bell },
      { slug: "/settings", label: "Store Settings", icon: Settings },
    ],
    []
  );

  if (isAuthBypassPage) {
    return <>{children}</>;
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#FFEDDB] text-[#493129] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-full border-4 border-[#8B597B] border-t-transparent animate-spin mx-auto" />
          <p className="text-xs font-medium text-[#493129]/80">
            Verifying owner session...
          </p>
        </div>
      </div>
    );
  }

  const buildHref = (slug: string) => (isSubdomainAdmin ? slug : `/admin${slug}`);

  const isNavActive = (slug: string) => {
    if (slug === "/dashboard") {
      return (
        pathname === "/" ||
        pathname === "/admin" ||
        pathname === "/dashboard" ||
        pathname === "/admin/dashboard"
      );
    }
    return (
      pathname === slug ||
      pathname.startsWith(`${slug}/`) ||
      pathname === `/admin${slug}` ||
      pathname.startsWith(`/admin${slug}/`)
    );
  };

  return (
    <div className="min-h-screen bg-[#FFEDDB] text-[#493129] flex flex-col md:flex-row antialiased">
      {/* Mobile Top Bar */}
      <header className="md:hidden flex items-center justify-between px-4 py-3.5 bg-[#FFEDDB] border-b border-[#E8D5C5] sticky top-0 z-30">
        <div className="min-w-0">
          <span className="font-serif font-bold text-sm text-[#493129] block leading-tight truncate">
            ANIL COMMUNICATION &amp; ZEROX
          </span>
          <span className="text-[10px] uppercase tracking-wider font-semibold text-[#8B597B]">
            Owner Control Panel
          </span>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={storefrontUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 text-[#8B597B] hover:bg-[#FFDEC7] rounded-full transition"
            title="Open Storefront"
            aria-label="Open Storefront"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen((open) => !open)}
            className="p-2 text-[#493129] hover:bg-[#FFDEC7] rounded-full transition"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileSidebarOpen}
          >
            {mobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#493129]/40 md:hidden"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-40 h-screen bg-[#FFEDDB] border-r border-[#E8D5C5] flex flex-col justify-between transition-all duration-200 ${
          sidebarCollapsed ? "md:w-20 p-3.5" : "w-64 p-5"
        } ${mobileSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
      >
        <div className="space-y-4 overflow-y-auto overflow-x-hidden">
          <div className="flex items-start justify-between gap-2 px-1 pt-1">
            {!sidebarCollapsed ? (
              <div className="min-w-0">
                <span className="font-serif font-bold text-base text-[#493129] block leading-tight">
                  ANIL COMMUNICATION &amp; ZEROX
                </span>
                <span className="text-[10px] uppercase tracking-wider font-semibold text-[#8B597B]">
                  Store Collection Admin
                </span>
              </div>
            ) : (
              <div
                className="w-10 h-10 rounded-2xl bg-[#493129] text-[#FFEDDB] flex items-center justify-center font-serif font-bold text-sm mx-auto"
                title="ANIL COMMUNICATION & ZEROX"
              >
                AC
              </div>
            )}

            <button
              type="button"
              onClick={toggleSidebarCollapse}
              className="hidden md:flex p-1.5 rounded-lg text-[#8B597B] hover:bg-[#FFDEC7] hover:text-[#493129] transition flex-shrink-0"
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {!sidebarCollapsed && (
            <div className="p-3 rounded-2xl bg-[#FFFAF5] border border-[#E8D5C5]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#493129] truncate">
                  {user?.name || "Shop Owner"}
                </span>
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full uppercase bg-[#8B597B]/15 text-[#8B597B] flex-shrink-0">
                  Owner
                </span>
              </div>
              <p className="text-[11px] text-[#806D63] mt-0.5 truncate">
                {user?.email || "anilsdayappanavar001@gmail.com"}
              </p>
            </div>
          )}

          <nav className="space-y-1" aria-label="Admin navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = isNavActive(item.slug);

              return (
                <Link
                  key={item.slug}
                  href={buildHref(item.slug)}
                  onClick={() => setMobileSidebarOpen(false)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`flex items-center ${
                    sidebarCollapsed ? "justify-center px-2.5" : "justify-between px-3.5"
                  } py-2.5 rounded-full text-xs font-semibold transition ${
                    isActive
                      ? "bg-[#493129] text-[#FFEDDB]"
                      : "text-[#493129] hover:bg-[#FFDEC7]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </div>
                  {!sidebarCollapsed && isActive && (
                    <ChevronRight className="w-3.5 h-3.5 opacity-70 flex-shrink-0" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 pt-4 border-t border-[#E8D5C5]">
          <a
            href={storefrontUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={sidebarCollapsed ? "Open Storefront" : undefined}
            className="w-full py-2 px-3 rounded-full border border-[#8B597B]/25 bg-[#FFDEC7]/60 hover:bg-[#EFA3A0]/35 text-xs font-semibold text-[#493129] flex items-center justify-center gap-2 transition"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#8B597B] flex-shrink-0" />
            {!sidebarCollapsed && <span>Open Storefront</span>}
          </a>

          <button
            type="button"
            onClick={async () => {
              await logout();
              window.location.href = loginPath;
            }}
            title={sidebarCollapsed ? "Sign Out" : undefined}
            className="w-full py-2.5 px-3 rounded-full border border-[#E8D5C5] bg-[#FFFAF5] hover:bg-[#FFDEC7] text-xs font-bold text-[#493129] flex items-center justify-center gap-2 transition"
          >
            <LogOut className="w-3.5 h-3.5 flex-shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 overflow-x-hidden">{children}</main>
    </div>
  );
}
