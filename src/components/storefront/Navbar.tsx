"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCart } from "@/lib/cart-context";
import { supabase } from "@/lib/supabase/client";
import { BUSINESS } from "@/lib/business-config";
import {
  ShoppingBag,
  Menu,
  X,
  User,
  CalendarCheck,
  LogOut,
  MapPin,
} from "lucide-react";
import { SearchAutocomplete } from "./SearchAutocomplete";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { totalItems, setIsCartOpen, resetSessionState } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [customerUser, setCustomerUser] = useState<{
    name: string;
    email: string;
    avatarUrl?: string;
  } | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data: { user } }: { data: { user: any } }) => {
      if (user) {
        setCustomerUser({
          name:
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            user.email?.split("@")[0] ||
            "Customer",
          email: user.email || "",
          avatarUrl: user.user_metadata?.avatar_url || user.user_metadata?.picture,
        });
      }
    });
  }, []);

  const handleSignOut = async () => {
    resetSessionState();
    setCustomerUser(null);
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.replace("/login");
    router.refresh();
  };

  const navLinks = [
    { href: "/catalog", label: "Catalogue" },
    { href: "/mobiles", label: "Smartphones" },
    { href: "/accessories", label: "Accessories" },
    { href: "/orders", label: "My Bookings" },
    { href: "/contact", label: "Enquiry" },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FFEDDB]/95 backdrop-blur-md border-b border-[#E8D5C5]">
      {/* Store Collection Banner */}
      <div className="bg-[#493129] text-[#FFEDDB] text-[11px] py-1.5 px-4 text-center font-medium tracking-wide flex items-center justify-center gap-1.5">
        <MapPin className="w-3 h-3 text-[#EFA3A0] flex-shrink-0 hidden sm:inline" />
        <span>
          Online Booking &amp; In-Store Collection Only • {BUSINESS.address.short}
        </span>
      </div>

      {/* Main Navigation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-3">
          <Link href="/" className="flex items-center gap-2 flex-shrink-0">
            <div>
              <span className="font-serif text-lg sm:text-2xl font-normal tracking-tight text-[#493129] block leading-none">
                {BUSINESS.name}
              </span>
              <span className="text-[10px] uppercase font-sans tracking-[0.2em] text-[#8B597B] font-medium block mt-1">
                Book Online • Collect at Store
              </span>
            </div>
          </Link>

          <nav className="hidden xl:flex items-center gap-6 text-sm font-medium text-[#493129]">
            {navLinks.map((link) => {
              const isActive =
                pathname === link.href || (link.href !== "/" && pathname.startsWith(link.href));
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`py-1 transition ${
                    isActive
                      ? "text-[#8B597B] font-semibold border-b-2 border-[#8B597B]"
                      : "text-[#493129] hover:text-[#8B597B]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden md:block flex-1 max-w-xs mx-2">
            <SearchAutocomplete />
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/orders"
              className="hidden lg:flex items-center gap-1.5 text-xs font-semibold text-[#8B597B] hover:text-[#493129] transition px-3 py-1.5 rounded-full hover:bg-[#FFDEC7]"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>My Bookings</span>
            </Link>

            <Link
              href="/account"
              className="flex items-center gap-2 p-1.5 sm:px-3 sm:py-1.5 rounded-full hover:bg-[#FFDEC7] text-[#493129] transition text-xs font-semibold"
              title={customerUser?.email || "My Account"}
            >
              {customerUser?.avatarUrl ? (
                <img
                  src={customerUser.avatarUrl}
                  alt={customerUser.name}
                  className="w-6 h-6 rounded-full border border-[#493129]/20"
                />
              ) : (
                <User className="w-4 h-4 text-[#493129]" />
              )}
              <span className="hidden sm:inline max-w-[100px] truncate">
                {customerUser?.name || "Account"}
              </span>
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              className="hidden sm:inline-flex p-2 rounded-full hover:bg-[#FFDEC7] text-[#493129]/80 hover:text-[#493129] transition"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative p-2 rounded-full hover:bg-[#FFDEC7] text-[#493129] transition"
              aria-label="View Booking Bag"
            >
              <ShoppingBag className="w-4 h-4 text-[#493129]" />
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#EFA3A0] text-[#493129] text-[10px] font-bold rounded-full flex items-center justify-center">
                  {totalItems}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="xl:hidden p-2 rounded-full text-[#493129] hover:bg-[#FFDEC7] transition"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-[#E8D5C5] bg-[#FFEDDB] px-5 py-5 space-y-4">
          <SearchAutocomplete />
          <div className="flex flex-col space-y-2.5 font-serif text-base text-[#493129]">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 border-b border-[#E8D5C5] flex items-center justify-between hover:text-[#8B597B]"
              >
                <span>{link.label}</span>
              </Link>
            ))}
            <Link
              href="/account"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 border-b border-[#E8D5C5] font-sans text-xs text-[#493129]"
            >
              My Account ({customerUser?.email || "Profile"})
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="py-2 text-left font-sans text-xs font-semibold text-[#8B597B]"
            >
              Sign Out
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
