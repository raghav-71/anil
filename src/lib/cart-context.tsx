"use client";

import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from "react";
import { CartItem, Coupon } from "@/types";
import { supabase } from "@/lib/supabase/client";

const LEGACY_KEYS = [
  "anil_cart",
  "anil_saved_for_later",
  "anil_wishlist",
  "anil_recently_viewed",
  "anil_compare",
  "anil_coupon",
];

const GUEST_CART_KEY = "anil_guest_cart_v2";

interface CartContextType {
  items: CartItem[];
  savedForLater: CartItem[];
  wishlist: string[];
  recentlyViewed: string[];
  compareList: string[];
  appliedCoupon: Coupon | null;
  discountAmount: number;
  activeUserId: string | null;
  authLoading: boolean;
  addItem: (item: CartItem) => void;
  removeItem: (variantId: string) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  clearCart: () => void;
  saveForLater: (variantId: string) => void;
  moveToCart: (variantId: string) => void;
  removeSavedItem: (variantId: string) => void;
  toggleWishlist: (productId: string) => void;
  isInWishlist: (productId: string) => boolean;
  addRecentlyViewed: (productId: string) => void;
  toggleCompare: (productId: string) => boolean;
  isInCompare: (productId: string) => boolean;
  clearCompare: () => void;
  applyCoupon: (code: string) => { success: boolean; message: string };
  removeCoupon: () => void;
  resetSessionState: () => void;
  totalItems: number;
  subtotal: number;
  shippingFee: number;
  taxAmount: number;
  grandTotal: number;
  advance10Amount: number;
  remainingAtStoreAmount: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function clearLegacySharedStorage() {
  if (typeof window === "undefined") return;
  for (const k of LEGACY_KEYS) {
    try {
      localStorage.removeItem(k);
    } catch {}
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [activeUserId, setActiveUserId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [items, setItems] = useState<CartItem[]>([]);
  const [savedForLater, setSavedForLater] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const activeUserRef = useRef<string | null>(null);
  const requestSeqRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);

  const wipeMemoryState = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    requestSeqRef.current += 1;
    setItems([]);
    setSavedForLater([]);
    setWishlist([]);
    setRecentlyViewed([]);
    setIsCartOpen(false);
    clearLegacySharedStorage();
  }, []);

  const loadUserCartFromServer = useCallback(async (userId: string) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++requestSeqRef.current;

    setAuthLoading(true);
    try {
      const res = await fetch("/api/cart", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) throw new Error("Cart fetch failed");
      const data = await res.json();

      // Discard stale async response if user switched or logged out
      if (
        reqId !== requestSeqRef.current ||
        activeUserRef.current !== userId ||
        data.userId !== userId
      ) {
        return;
      }

      setItems(Array.isArray(data.items) ? data.items : []);
      setSavedForLater(Array.isArray(data.savedForLater) ? data.savedForLater : []);
      setWishlist(Array.isArray(data.wishlist) ? data.wishlist : []);
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      if (reqId === requestSeqRef.current && activeUserRef.current === userId) {
        // Fallback to user-namespaced storage only if Supabase table migration is pending
        try {
          const cached = localStorage.getItem(`anil_cart_u_${userId}`);
          if (cached) {
            const parsed = JSON.parse(cached);
            setItems(Array.isArray(parsed.items) ? parsed.items : []);
            setSavedForLater(Array.isArray(parsed.savedForLater) ? parsed.savedForLater : []);
            setWishlist(Array.isArray(parsed.wishlist) ? parsed.wishlist : []);
          }
        } catch {}
      }
    } finally {
      if (reqId === requestSeqRef.current) {
        setAuthLoading(false);
      }
    }
  }, []);

  const loadGuestCart = useCallback(() => {
    try {
      const raw = localStorage.getItem(GUEST_CART_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setItems(Array.isArray(parsed.items) ? parsed.items : []);
      } else {
        setItems([]);
      }
    } catch {
      setItems([]);
    }
    setSavedForLater([]);
    setWishlist([]);
    setAuthLoading(false);
  }, []);

  // Keep user-namespaced local cache synced ONLY for the active user
  useEffect(() => {
    if (authLoading || typeof window === "undefined") return;
    if (activeUserId) {
      try {
        localStorage.setItem(
          `anil_cart_u_${activeUserId}`,
          JSON.stringify({ items, savedForLater, wishlist })
        );
      } catch {}
    } else {
      try {
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify({ items }));
      } catch {}
    }
  }, [items, savedForLater, wishlist, activeUserId, authLoading]);

  // Listen to Supabase Auth session & account switching
  useEffect(() => {
    clearLegacySharedStorage();

    if (!supabase) {
      activeUserRef.current = null;
      setActiveUserId(null);
      loadGuestCart();
      return;
    }

    let mounted = true;

    const handleSessionUser = (userId: string | null) => {
      if (!mounted) return;
      const prevUserId = activeUserRef.current;

      if (!userId) {
        activeUserRef.current = null;
        setActiveUserId(null);
        wipeMemoryState();
        loadGuestCart();
        return;
      }

      if (prevUserId !== userId) {
        wipeMemoryState();
        activeUserRef.current = userId;
        setActiveUserId(userId);
        loadUserCartFromServer(userId);
      } else {
        setAuthLoading(false);
      }
    };

    supabase.auth
      .getUser()
      .then(({ data: { user } }: { data: { user: any } }) => {
        handleSessionUser(user?.id || null);
      })
      .catch(() => {
        handleSessionUser(null);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event: string, session: any) => {
      if (event === "SIGNED_OUT") {
        handleSessionUser(null);
      } else if (session?.user?.id) {
        handleSessionUser(session.user.id);
      }
    });

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, [wipeMemoryState, loadUserCartFromServer, loadGuestCart]);

  const syncCartApi = async (payload: Record<string, any>) => {
    if (!activeUserRef.current) return;
    try {
      await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {}
  };

  const addItem = (newItem: CartItem) => {
    const uid = activeUserRef.current;
    let finalQty = newItem.quantity;

    setItems((prev) => {
      const existing = prev.find((i) => i.variantId === newItem.variantId);
      if (existing) {
        finalQty = Math.min(existing.quantity + newItem.quantity, newItem.stockAvailable);
        return prev.map((i) => (i.variantId === newItem.variantId ? { ...i, quantity: finalQty } : i));
      }
      return [...prev, newItem];
    });
    setSavedForLater((prev) => prev.filter((i) => i.variantId !== newItem.variantId));
    setIsCartOpen(true);

    if (uid) {
      syncCartApi({
        action: "upsert_item",
        productId: newItem.productId,
        variantId: newItem.variantId,
        quantity: finalQty,
        savedForLater: false,
      });
    }
  };

  const removeItem = (variantId: string) => {
    setItems((prev) => prev.filter((i) => i.variantId !== variantId));
    if (activeUserRef.current) {
      syncCartApi({ action: "remove_item", variantId, savedForLater: false });
    }
  };

  const updateQuantity = (variantId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(variantId);
      return;
    }
    const target = items.find((i) => i.variantId === variantId);
    const validQty = target ? Math.min(quantity, target.stockAvailable) : quantity;
    setItems((prev) =>
      prev.map((i) => (i.variantId === variantId ? { ...i, quantity: validQty } : i))
    );
    if (activeUserRef.current && target) {
      syncCartApi({
        action: "upsert_item",
        productId: target.productId,
        variantId,
        quantity: validQty,
        savedForLater: false,
      });
    }
  };

  const clearCart = () => {
    setItems([]);
    if (activeUserRef.current) {
      syncCartApi({ action: "clear_cart" });
    }
  };

  const saveForLater = (variantId: string) => {
    const item = items.find((i) => i.variantId === variantId);
    if (item) {
      setItems((prev) => prev.filter((i) => i.variantId !== variantId));
      setSavedForLater((prev) =>
        prev.some((s) => s.variantId === variantId) ? prev : [...prev, item]
      );
      if (activeUserRef.current) {
        syncCartApi({ action: "remove_item", variantId, savedForLater: false });
        syncCartApi({
          action: "upsert_item",
          productId: item.productId,
          variantId,
          quantity: item.quantity,
          savedForLater: true,
        });
      }
    }
  };

  const moveToCart = (variantId: string) => {
    const item = savedForLater.find((i) => i.variantId === variantId);
    if (item) {
      setSavedForLater((prev) => prev.filter((i) => i.variantId !== variantId));
      if (activeUserRef.current) {
        syncCartApi({ action: "remove_item", variantId, savedForLater: true });
      }
      addItem(item);
    }
  };

  const removeSavedItem = (variantId: string) => {
    setSavedForLater((prev) => prev.filter((i) => i.variantId !== variantId));
    if (activeUserRef.current) {
      syncCartApi({ action: "remove_item", variantId, savedForLater: true });
    }
  };

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
    if (activeUserRef.current) {
      syncCartApi({ action: "toggle_wishlist", productId });
    }
  };

  const isInWishlist = (productId: string) => wishlist.includes(productId);

  const addRecentlyViewed = (productId: string) => {
    setRecentlyViewed((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 10));
  };

  const resetSessionState = useCallback(() => {
    const prevId = activeUserRef.current;
    activeUserRef.current = null;
    setActiveUserId(null);
    if (prevId && typeof window !== "undefined") {
      try {
        localStorage.removeItem(`anil_cart_u_${prevId}`);
      } catch {}
    }
    wipeMemoryState();
  }, [wipeMemoryState]);

  const totalItems = items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotal = items.reduce((acc, i) => acc + i.price * i.quantity, 0);
  const grandTotal = Math.max(0, subtotal);
  const advance10Amount = Math.round(grandTotal * 0.1 * 100) / 100;
  const remainingAtStoreAmount = Math.max(0, Math.round((grandTotal - advance10Amount) * 100) / 100);

  return (
    <CartContext.Provider
      value={{
        items,
        savedForLater,
        wishlist,
        recentlyViewed,
        compareList: [],
        appliedCoupon: null,
        discountAmount: 0,
        activeUserId,
        authLoading,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        saveForLater,
        moveToCart,
        removeSavedItem,
        toggleWishlist,
        isInWishlist,
        addRecentlyViewed,
        toggleCompare: () => false,
        isInCompare: () => false,
        clearCompare: () => {},
        applyCoupon: () => ({ success: false, message: "Store booking prices are final." }),
        removeCoupon: () => {},
        resetSessionState,
        totalItems,
        subtotal,
        shippingFee: 0,
        taxAmount: 0,
        grandTotal,
        advance10Amount,
        remainingAtStoreAmount,
        isCartOpen,
        setIsCartOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
