import "server-only";
import { requireAdmin } from "./session";
import {
  DEFAULT_ORDER_FILTER,
  parseOrderSnapshot,
  type OrderFilter,
} from "@/lib/robux-orders";
export async function readOrderSnapshot(
  filter: OrderFilter = DEFAULT_ORDER_FILTER,
) {
  const { client } = await requireAdmin();
  const r = await client.rpc("playblox_robux_test_order_snapshot", {
    p_status: filter.status,
    p_query: filter.query,
    p_page: filter.page,
  });
  if (r.error) throw new Error("ORDER_SNAPSHOT");
  return parseOrderSnapshot(r.data);
}
