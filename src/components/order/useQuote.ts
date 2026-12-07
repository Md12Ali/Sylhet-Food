"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { CartLine } from "../cart/CartContext";

export interface QuoteResponse {
  lines: { foodItemId: string; name: string; variantName: string | null; quantity: number; unitPrice: number; lineTotal: number }[];
  quote: { subtotal: number; deliveryFee: number; serviceCharge: number; discount: number; total: number };
  distanceKm: number | null;
  errors: string[];
  notices: string[];
  coupon: { code: string; savings: number } | null;
}

/** Server quote — the only source of truth for prices, fees and discounts. */
export function useQuote(restaurantId: string | undefined, lines: CartLine[], loc: { lat: number; lng: number } | null, couponCode: string | null) {
  const [data, setData] = useState<QuoteResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const key = JSON.stringify([restaurantId, lines.map((l) => [l.foodItemId, l.variantId, l.addonIds, l.quantity]), loc, couponCode]);

  useEffect(() => {
    if (!restaurantId || !lines.length) return setData(null);
    let cancelled = false;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await api<QuoteResponse>("/api/cart/quote", {
          body: {
            restaurantId,
            lines: lines.map((l) => ({ foodItemId: l.foodItemId, variantId: l.variantId, addonIds: l.addonIds, quantity: l.quantity, instructions: l.instructions })),
            lat: loc?.lat,
            lng: loc?.lng,
            couponCode: couponCode || undefined,
          },
        });
        if (!cancelled) {
          setData(r);
          setError("");
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not price your cart");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { data, error, loading };
}
