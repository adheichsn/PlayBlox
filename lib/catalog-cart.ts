export const MAX_CART_LINES = 30;
export const MAX_CART_QUANTITY = 99;
export const MAX_UNIT_PRICE = 2147483647;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isId = (v: unknown): v is string =>
  typeof v === "string" && UUID.test(v);
type LineBase = { quantity: number; seenPrice: number };
export type CartIntent =
  | (LineBase & { kind: "product"; productId: string })
  | (LineBase & { kind: "custom"; methodId: string; amount: number });

export const lineKey = (line: CartIntent) =>
  line.kind === "product"
    ? "p:" + line.productId
    : "c:" + line.methodId + ":" + line.amount;

export const validInteger = (
  v: unknown,
  min: number,
  max: number,
): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

// Validate and reconstruct the input. No arbitrary extra client data may survive.
export function parseIntent(raw: unknown): CartIntent | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const v = raw as Record<string, unknown>;
  if (
    !validInteger(v.quantity, 1, MAX_CART_QUANTITY) ||
    !validInteger(v.seenPrice, 1, MAX_UNIT_PRICE)
  )
    return null;
  const base = { quantity: v.quantity, seenPrice: v.seenPrice };
  if (v.kind === "product" && isId(v.productId))
    return { ...base, kind: "product", productId: v.productId.toLowerCase() };
  if (
    v.kind === "custom" &&
    isId(v.methodId) &&
    validInteger(v.amount, 1, 1_000_000)
  )
    return {
      ...base,
      kind: "custom",
      methodId: v.methodId.toLowerCase(),
      amount: v.amount,
    };
  return null;
}
export function parseCart(raw: unknown): CartIntent[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_CART_LINES) return null;
  const lines = raw.map(parseIntent);
  if (lines.some((x) => x === null)) return null;
  const result = lines as CartIntent[];
  return new Set(result.map(lineKey)).size === result.length ? result : null;
}
export function sanitizePersisted(raw: unknown): CartIntent[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.slice(0, MAX_CART_LINES).flatMap((v) => {
    const line = parseIntent(v);
    if (!line || seen.has(lineKey(line))) return [];
    seen.add(lineKey(line));
    return [line];
  });
}

export type CartQuoteLine = {
  key: string;
  name: string;
  detail: string;
  art: string;
  quantity: number;
  seenPrice: number;
} & (
  | {
      status: "ready";
      unitPrice: number;
      subtotal: number;
      priceChanged: boolean;
    }
  | { status: "unavailable"; reason: string }
);
export type CartQuote = {
  lines: CartQuoteLine[];
  subtotal: number | null;
  checkedAt: string;
};
