export const ORDER_STATUSES = [
  "awaiting_simulated_payment",
  "simulated_processing",
  "simulated_completed",
  "cancelled",
  "expired",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_simulated_payment: "Menunggu simulasi bayar",
  simulated_processing: "Simulasi diproses",
  simulated_completed: "Simulasi selesai",
  cancelled: "Dibatalkan",
  expired: "Kedaluwarsa",
};
export type OrderFilter = {
  status: "all" | OrderStatus;
  query: string;
  page: number;
};
export const DEFAULT_ORDER_FILTER: OrderFilter = {
  status: "all",
  query: "",
  page: 1,
};
export type OrderEvent = {
  version: number;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  reservation_delta: number;
  created_at: string;
};
export type TestOrder = {
  id: string;
  invoice: string;
  customer_scenario: "guest" | "account";
  recipient_username: string;
  selection: "fixed" | "custom";
  product_name: string;
  amount: number;
  price_idr: number;
  status: OrderStatus;
  version: number;
  created_at: string;
  updated_at: string;
  expires_at: string;
  expiry_pending: boolean;
  events: OrderEvent[];
};
export type OrderPackage = {
  id: string;
  name: string;
  amount: number;
  price_idr: number;
};
export type CustomOrder = {
  min: number;
  max: number;
  step: number;
  rate: number;
};
export type OrderSnapshot = {
  mode: "simulation";
  now: string;
  page: number;
  filtered_count: number;
  stock: number;
  reserved: number;
  available: number;
  threshold: number;
  maintenance: boolean;
  total: number;
  completed: number;
  simulated_amount: number;
  pending_expiry: number;
  waiting: number;
  processing: number;
  orders: TestOrder[];
  packages: OrderPackage[];
  custom: CustomOrder | null;
};
export type OrderMutation =
  | {
      action: "create";
      requestId: string;
      scenario: "guest" | "account";
      packageId: string | null;
      customAmount: number | null;
    }
  | {
      action: "transition";
      id: string;
      version: number;
      next: "simulate_payment" | "simulate_complete" | "cancel";
    }
  | { action: "sweep" }
  | { action: "threshold"; threshold: number };

const obj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const int = (v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const uuid = (v: unknown): v is string =>
  typeof v === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const status = (v: unknown): v is OrderStatus =>
  ORDER_STATUSES.includes(v as OrderStatus);
const time = (v: unknown): v is string =>
  typeof v === "string" && Number.isFinite(Date.parse(v));
const short = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= max;
const invalid = (): never => {
  throw new Error("Invalid order data");
};
export function parseOrderFilter(v: unknown): OrderFilter {
  if (
    !obj(v) ||
    !(v.status === "all" || status(v.status)) ||
    typeof v.query !== "string" ||
    !/^[A-Za-z0-9-]{0,40}$/.test(v.query) ||
    !int(v.page, 1, 100000)
  )
    return invalid();
  return {
    status: v.status as OrderFilter["status"],
    query: v.query,
    page: v.page,
  };
}
export function parseOrderMutation(v: unknown): OrderMutation {
  if (!obj(v)) return invalid();
  if (
    v.action === "create" &&
    uuid(v.requestId) &&
    (v.scenario === "guest" || v.scenario === "account")
  ) {
    if (uuid(v.packageId) && v.customAmount === null)
      return {
        action: "create",
        requestId: v.requestId,
        scenario: v.scenario,
        packageId: v.packageId,
        customAmount: null,
      };
    if (v.packageId === null && int(v.customAmount, 1, 1000000))
      return {
        action: "create",
        requestId: v.requestId,
        scenario: v.scenario,
        packageId: null,
        customAmount: v.customAmount,
      };
  }
  if (
    v.action === "transition" &&
    uuid(v.id) &&
    int(v.version, 1, 2147483647) &&
    (v.next === "simulate_payment" ||
      v.next === "simulate_complete" ||
      v.next === "cancel")
  )
    return { action: "transition", id: v.id, version: v.version, next: v.next };
  if (v.action === "sweep") return { action: "sweep" };
  if (v.action === "threshold" && int(v.threshold, 0, 2147483647))
    return { action: "threshold", threshold: v.threshold };
  return invalid();
}
export function parseOrderSnapshot(v: unknown): OrderSnapshot {
  if (
    !obj(v) ||
    v.mode !== "simulation" ||
    !time(v.now) ||
    typeof v.maintenance !== "boolean" ||
    !int(v.page, 1, 100000) ||
    !Array.isArray(v.orders) ||
    v.orders.length > 20 ||
    !Array.isArray(v.packages) ||
    v.packages.length > 201
  )
    return invalid();
  for (const k of [
    "stock",
    "reserved",
    "available",
    "threshold",
    "total",
    "completed",
    "simulated_amount",
    "pending_expiry",
    "waiting",
    "processing",
    "filtered_count",
  ])
    if (!int(v[k])) return invalid();
  const s = v as unknown as OrderSnapshot;
  if (
    s.stock > 2147483647 ||
    s.threshold > 2147483647 ||
    s.stock !== s.available + s.reserved ||
    s.filtered_count > s.total ||
    s.completed + s.waiting + s.processing > s.total ||
    s.orders.length > s.filtered_count
  )
    return invalid();
  for (const p of s.packages)
    if (
      !obj(p) ||
      !uuid(p.id) ||
      !short(p.name, 140) ||
      !int(p.amount, 1, 1000000) ||
      !int(p.price_idr, 1, 2147483647)
    )
      return invalid();
  if (
    s.custom !== null &&
    (!obj(s.custom) ||
      !int(s.custom.min, 1, 1000000) ||
      !int(s.custom.max, s.custom.min, 1000000) ||
      !int(s.custom.step, 1, 1000000) ||
      !int(s.custom.rate, 1, 2147483647))
  )
    return invalid();
  for (const o of s.orders) {
    if (
      !obj(o) ||
      !uuid(o.id) ||
      !/^PBX-T-[A-F0-9]{12}$/.test(o.invoice) ||
      !/^TEST_[A-F0-9]{10}$/.test(o.recipient_username) ||
      (o.customer_scenario !== "guest" && o.customer_scenario !== "account") ||
      (o.selection !== "fixed" && o.selection !== "custom") ||
      !short(o.product_name, 140) ||
      !int(o.amount, 1, 1000000) ||
      !int(o.price_idr, 1, 2147483647) ||
      !status(o.status) ||
      !int(o.version, 1, 4) ||
      !time(o.created_at) ||
      !time(o.updated_at) ||
      !time(o.expires_at) ||
      typeof o.expiry_pending !== "boolean" ||
      !Array.isArray(o.events) ||
      o.events.length !== o.version
    )
      return invalid();
    for (const e of o.events)
      if (
        !obj(e) ||
        !int(e.version, 1, 4) ||
        !(e.from_status === null || status(e.from_status)) ||
        !status(e.to_status) ||
        !int(e.reservation_delta, -1000000, 1000000) ||
        !time(e.created_at)
      )
        return invalid();
  }
  return s;
}
export function customEstimate(
  amount: number,
  c: CustomOrder | null,
): number | null {
  if (!c || !int(amount, c.min, c.max) || (amount - c.min) % c.step !== 0)
    return null;
  const price = amount * c.rate;
  return int(price, 1, 2147483647) ? price : null;
}
