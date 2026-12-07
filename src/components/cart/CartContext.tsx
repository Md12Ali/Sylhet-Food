"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export interface CartLine {
  key: string;
  foodItemId: string;
  name: string;
  imageUrl?: string | null;
  variantId: string | null;
  variantName: string | null;
  addonIds: string[];
  addonNames: string[];
  /** display-only estimate; the server re-prices everything */
  unitPrice: number;
  quantity: number;
  instructions: string | null;
}

export interface CartState {
  restaurant: { id: string; name: string; slug: string } | null;
  lines: CartLine[];
}

interface CartApi extends CartState {
  count: number;
  estimate: number;
  /** returns false when the line belongs to another restaurant (caller must confirm clearing) */
  add: (restaurant: NonNullable<CartState["restaurant"]>, line: Omit<CartLine, "key">) => boolean;
  replaceWith: (restaurant: NonNullable<CartState["restaurant"]>, lines: CartLine[]) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  setInstructions: (key: string, text: string) => void;
  clear: () => void;
  ready: boolean;
}

const CartCtx = createContext<CartApi | null>(null);
const STORAGE = "sf_cart_v1";

export const lineKey = (l: Pick<CartLine, "foodItemId" | "variantId" | "addonIds" | "instructions">) =>
  `${l.foodItemId}:${l.variantId ?? ""}:${[...l.addonIds].sort().join(",")}:${l.instructions ?? ""}`;

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CartState>({ restaurant: null, lines: [] });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) setState(JSON.parse(raw));
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE, JSON.stringify(state));
    } catch {}
  }, [state, ready]);

  const add = useCallback<CartApi["add"]>(
    (restaurant, line) => {
      if (state.restaurant && state.restaurant.id !== restaurant.id && state.lines.length > 0) return false;
      const key = lineKey(line);
      setState((s) => {
        const existing = s.lines.find((l) => l.key === key);
        const lines = existing
          ? s.lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, l.quantity + line.quantity) } : l))
          : [...s.lines, { ...line, key }];
        return { restaurant, lines };
      });
      return true;
    },
    [state.restaurant, state.lines.length],
  );

  const api = useMemo<CartApi>(
    () => ({
      ...state,
      ready,
      count: state.lines.reduce((s, l) => s + l.quantity, 0),
      estimate: state.lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0),
      add,
      replaceWith: (restaurant, lines) => setState({ restaurant, lines }),
      setQty: (key, qty) =>
        setState((s) => {
          const lines = qty <= 0 ? s.lines.filter((l) => l.key !== key) : s.lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, qty) } : l));
          return { restaurant: lines.length ? s.restaurant : null, lines };
        }),
      remove: (key) =>
        setState((s) => {
          const lines = s.lines.filter((l) => l.key !== key);
          return { restaurant: lines.length ? s.restaurant : null, lines };
        }),
      setInstructions: (key, text) =>
        setState((s) => ({ ...s, lines: s.lines.map((l) => (l.key === key ? { ...l, instructions: text || null } : l)) })),
      clear: () => setState({ restaurant: null, lines: [] }),
    }),
    [state, ready, add],
  );

  return <CartCtx.Provider value={api}>{children}</CartCtx.Provider>;
}

export function useCart() {
  const c = useContext(CartCtx);
  if (!c) throw new Error("useCart outside CartProvider");
  return c;
}
