"use client";
import { create } from "zustand";
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from "zustand/middleware";
import {
  MAX_CART_LINES,
  MAX_CART_QUANTITY,
  lineKey,
  parseIntent,
  sanitizePersisted,
  validInteger,
  MAX_UNIT_PRICE,
  type CartIntent,
} from "./catalog-cart";

type Store = {
  lines: CartIntent[];
  ready: boolean;
  add: (intent: CartIntent) => boolean;
  remove: (key: string) => void;
  setQuantity: (key: string, quantity: number) => void;
  acceptPrice: (key: string, unitPrice: number) => void;
};
// Storage may be disabled or full (privacy mode). Keep the current tab usable.
const safeStorage: StateStorage = {
  getItem: (key) => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      window.localStorage.setItem(key, value);
    } catch {}
  },
  removeItem: (key) => {
    try {
      window.localStorage.removeItem(key);
    } catch {}
  },
};
export const useCatalogCart = create<Store>()(
  persist(
    (set, get) => ({
      lines: [],
      ready: false,
      add(intent) {
        const line = parseIntent(intent);
        if (!line || !get().ready) return false;
        const existing = get().lines.find((l) => lineKey(l) === lineKey(line));
        if (existing && existing.quantity + line.quantity > MAX_CART_QUANTITY)
          return false;
        if (!existing && get().lines.length >= MAX_CART_LINES) return false;
        set((s) => ({
          lines: existing
            ? s.lines.map((l) =>
                lineKey(l) === lineKey(line)
                  ? { ...l, quantity: l.quantity + line.quantity }
                  : l,
              )
            : [...s.lines, line],
        }));
        return true;
      },
      remove: (key) =>
        set((s) => ({ lines: s.lines.filter((l) => lineKey(l) !== key) })),
      setQuantity: (key, quantity) => {
        if (!validInteger(quantity, 1, MAX_CART_QUANTITY)) return;
        set((s) => ({
          lines: s.lines.map((l) =>
            lineKey(l) === key ? { ...l, quantity } : l,
          ),
        }));
      },
      acceptPrice: (key, price) => {
        if (!validInteger(price, 1, MAX_UNIT_PRICE)) return;
        set((s) => ({
          lines: s.lines.map((l) =>
            lineKey(l) === key ? { ...l, seenPrice: price } : l,
          ),
        }));
      },
    }),
    {
      name: "playblox-catalog-cart-v1",
      storage: createJSONStorage(() => safeStorage),
      skipHydration: true,
      partialize: (s) => ({ lines: s.lines }),
      merge: (persisted, current) => ({
        ...current,
        lines: sanitizePersisted(
          (persisted as { lines?: unknown } | undefined)?.lines,
        ),
      }),
    },
  ),
);
