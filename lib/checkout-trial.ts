import type { SandboxPayment } from "./payment-sandbox";
import { parseCart, type CartIntent } from "./catalog-cart";
import { parseCheckoutContact } from "./customer/input";
export const validKey = (v: unknown): v is string =>
  typeof v === "string" && /^[0-9a-f]{64}$/.test(v);
export const validInvoice = (v: unknown): v is string =>
  typeof v === "string" && /^PBX-Q-[0-9A-F]{32}$/.test(v);
export const validRecipient = (v: unknown): v is string =>
  typeof v === "string" && /^[A-Za-z0-9_]{3,20}$/.test(v);
export type TrialLine = {
  key: string;
  name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
  robux: number | null;
};
export type TrialQuote = {
  lines: TrialLine[];
  total_idr: number;
  price_changed: boolean;
};
export type Trial = Omit<TrialQuote, "price_changed"> & {
  invoice: string;
  recipient: string;
  mode: "guest" | "account";
  created_at: string;
  expires_at: string;
  status: "draft" | "expired";
  payment?: SandboxPayment | null;
  whatsapp?: string;
  email?: string | null;
};
export type OwnerTrials = {
  enabled: boolean;
  expires_at: string | null;
  used: number;
  count: number;
  drafts: Trial[];
};
export type TrialResult<T> =
  | { ok: true; value: T }
  | { ok: false; message: string };
export function parseTrialInput(raw: unknown) {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  const lines = parseCart(v.lines);
  const recipient = typeof v.recipient === "string" ? v.recipient.trim() : "";
  const contact = parseCheckoutContact(v.whatsapp, v.email);
  if (
    !lines?.length ||
    !validRecipient(recipient) ||
    !contact.ok ||
    !validKey(v.code) ||
    !validKey(v.key) ||
    v.confirm !== true
  )
    return null;
  return {
    lines,
    recipient,
    whatsapp: contact.whatsapp,
    email: contact.email,
    code: v.code,
    key: v.key,
  };
}
export function directTrialSelection(
  params: Record<string, string | string[] | undefined>,
): CartIntent[] | null {
  const { product, method, amount, price } = params;
  if (!product && !method) return null;
  if (typeof price !== "string" || !/^\d{1,10}$/.test(price)) return [];
  const raw =
    product && !method
      ? {
          kind: "product",
          productId: product,
          quantity: 1,
          seenPrice: Number(price),
        }
      : !product && typeof amount === "string" && /^\d{1,7}$/.test(amount)
        ? {
            kind: "custom",
            methodId: method,
            amount: Number(amount),
            quantity: 1,
            seenPrice: Number(price),
          }
        : null;
  return parseCart([raw]) ?? [];
}
