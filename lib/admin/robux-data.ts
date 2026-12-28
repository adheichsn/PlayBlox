import "server-only";
import { requireAdmin } from "./session";
import { parseRobuxStatus } from "@/lib/robux-preview";
import type {
  RobuxMethodRow,
  ProductRow,
  CategoryRow,
} from "@/lib/catalog-schema";
export type StockEvent = {
  id: string;
  delta: number;
  balance: number;
  reason: string;
  created_at: string;
};
export async function readAdminRobux() {
  const { client } = await requireAdmin();
  try {
    const [m, c, s] = await Promise.all([
      client
        .from("playblox_robux_methods")
        .select("*")
        .eq("code", "username")
        .eq("recipient_type", "username")
        .maybeSingle(),
      client
        .from("playblox_catalog_categories")
        .select("*", { count: "exact" })
        .eq("kind", "robux")
        .order("name")
        .limit(200),
      client.rpc("playblox_robux_admin_stock"),
    ]);
    if (
      m.error ||
      c.error ||
      s.error ||
      !Array.isArray(c.data) ||
      c.count !== c.data.length
    )
      throw new Error("ROBux_ADMIN");
    const status = parseRobuxStatus(s.data);
    const events = s.data.events;
    if (
      !Array.isArray(events) ||
      events.length > 20 ||
      events.some(
        (e) =>
          !e ||
          typeof e.id !== "string" ||
          !Number.isSafeInteger(e.delta) ||
          !Number.isSafeInteger(e.balance) ||
          typeof e.reason !== "string" ||
          typeof e.created_at !== "string",
      )
    )
      throw new Error("ROBux_EVENTS");
    const method = m.data as RobuxMethodRow | null;
    let packages: ProductRow[] = [];
    if (method) {
      const p = await client
        .from("playblox_products")
        .select("*", { count: "exact" })
        .eq("kind", "robux")
        .eq("robux_method_id", method.id)
        .order("sort_order")
        .order("robux_amount")
        .limit(200);
      if (p.error || !p.data || p.count !== p.data.length)
        throw new Error("ROBux_PACKAGES");
      packages = p.data as ProductRow[];
    }
    return {
      ok: true as const,
      method,
      categories: c.data as CategoryRow[],
      packages,
      status,
      events: events as StockEvent[],
    };
  } catch {
    return { ok: false as const };
  }
}

export type RobuxAdminSnapshot = Extract<
  Awaited<ReturnType<typeof readAdminRobux>>,
  { ok: true }
>;
