"use client";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
export type CartLine = {
  id: string;
  name: string;
  detail: string;
  price: number;
  art: string;
  quantity: number;
  recipient?: string;
};
type CartState = {
  lines: CartLine[];
  add: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  remove: (id: string) => void;
  setQuantity: (id: string, quantity: number) => void;
  clear: () => void;
};
export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      add: (line, quantity = 1) =>
        set((state) => {
          const old = state.lines.find((x) => x.id === line.id);
          return {
            lines: old
              ? state.lines.map((x) =>
                  x.id === line.id
                    ? { ...x, quantity: Math.min(99, x.quantity + quantity) }
                    : x,
                )
              : [
                  ...state.lines,
                  { ...line, quantity: Math.max(1, Math.min(99, quantity)) },
                ],
          };
        }),
      remove: (id) =>
        set((s) => ({ lines: s.lines.filter((x) => x.id !== id) })),
      setQuantity: (id, quantity) =>
        set((s) => ({
          lines: s.lines.map((x) =>
            x.id === id
              ? {
                  ...x,
                  quantity: Math.max(
                    1,
                    Math.min(99, Math.floor(quantity) || 1),
                  ),
                }
              : x,
          ),
        })),
      clear: () => set({ lines: [] }),
    }),
    {
      name: "playblox-demo-cart-v1",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
    },
  ),
);
