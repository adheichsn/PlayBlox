import "server-only";
import { requireAdmin } from "./session";
import { getConfig } from "@/lib/server/catalog-fetch";
import { resolveArt } from "@/lib/media";
import {
  PAGE_SIZE,
  RESOURCE_TABLES,
  type CatalogEntry,
  type ListFilter,
  type Resource,
} from "./catalog-input";
import type { GameRow, CategoryRow } from "@/lib/catalog-schema";

export async function readAdminCatalog(resource: Resource, filter: ListFilter) {
  const { client } = await requireAdmin();
  try {
    let query = client
      .from(RESOURCE_TABLES[resource])
      .select("*", { count: "exact" });
    if (filter.q)
      query = query.ilike(
        "name",
        "%" + filter.q.replace(/[\\%_*]/g, "\\$&") + "%",
      );
    if (filter.status !== "all")
      query = query.eq("is_published", filter.status === "published");
    if (resource === "categories" && filter.group !== "all")
      query = query.eq("storefront_group", filter.group);
    const offset = (filter.page - 1) * PAGE_SIZE;
    const { data, error, count } = await query
      .order("sort_order")
      .order("id")
      .range(offset, offset + PAGE_SIZE - 1);
    if (error?.code === "PGRST103" && filter.page > 1)
      return { ok: true as const, rows: [], count: count ?? 0 };
    if (
      error ||
      !Array.isArray(data) ||
      count === null ||
      !Number.isSafeInteger(count) ||
      count < 0 ||
      data.length > PAGE_SIZE
    )
      return { ok: false as const };
    const origin = getConfig(process.env).origin;
    const rows = data.map(
      (row): CatalogEntry =>
        resource === "games"
          ? { ...(row as GameRow), artwork: resolveArt(row as GameRow, origin) }
          : (row as CategoryRow),
    );
    return { ok: true as const, rows, count };
  } catch {
    return { ok: false as const };
  }
}
