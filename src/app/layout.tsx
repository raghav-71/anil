import type { Metadata } from "next";
import { headers } from "next/headers";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/lib/cart-context";
import { AuthProvider } from "@/lib/auth-context";
import { CartDrawer } from "@/components/storefront/CartDrawer";
import { WhatsAppButton } from "@/components/storefront/WhatsAppButton";
import { HOST_MODE_HEADER, isAdminHost } from "@/lib/host-routing";

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ANIL COMMUNICATION & ZEROX | Mobile Phones & Accessories Store",
  description:
    "Shop authentic smartphones, keypad phones, wireless earbuds, neckbands, and headphones with 100% manufacturer warranty and fast delivery. Near Canara Bank, Belagavi, Karnataka.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headersList = await headers();
  const hostMode = headersList.get(HOST_MODE_HEADER);
  const host =
    (process.env.TRUST_FORWARDED_HOST === "true"
      ? headersList.get("x-forwarded-host")
      : null) || headersList.get("host");
  const isAdminExperience = hostMode === "admin" || isAdminHost(host);

  return (
    <html lang="en" className="scroll-smooth">
      <body
        className={`${playfair.variable} ${jakarta.variable} font-sans antialiased bg-[#ffeedb] text-[#493129] min-h-screen flex flex-col selection:bg-[#efa3a0] selection:text-[#493129]`}
      >
        <AuthProvider>
          {isAdminExperience ? (
            children
          ) : (
            <CartProvider>
              {children}
              <CartDrawer />
              <WhatsAppButton />
            </CartProvider>
          )}
        </AuthProvider>
      </body>
    </html>
  );
}
