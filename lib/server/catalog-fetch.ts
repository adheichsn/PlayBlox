import { catalogTables, type CatalogTable } from "../catalog-schema";
import { mapCatalog, type RowSet } from "../catalog-view";

export function getConfig(env: Record<string, string | undefined>) {
  const url = new URL((env.SUPABASE_URL ?? "").trim());
  const key = (env.SUPABASE_PUBLISHABLE_KEY ?? "").trim();
  if (
    url.protocol !== "https:" ||
    !/^[a-z0-9]{1,63}\.supabase\.co$/.test(url.hostname) ||
    url.port ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(key)
  )
    throw new Error("CATALOG_CONFIG");
  return { origin: url.origin, key };
}
const textFields: Record<CatalogTable, string[]> = {
  playblox_games: ["slug", "name", "genre", "description", "art_source"],
  playblox_catalog_categories: ["slug", "name", "kind", "storefront_group"],
  playblox_robux_methods: ["code", "name", "description", "recipient_type"],
  playblox_products: [
    "slug",
    "kind",
    "category_id",
    "name",
    "description",
    "art_source",
    "availability",
  ],
  playblox_homepage_banners: [
    "slug",
    "label",
    "title",
    "description",
    "cta",
    "target_type",
    "background_color",
    "art_source",
  ],
  playblox_announcements: ["slug", "message"],
};
export function validate(table: CatalogTable, row: unknown) {
  if (!row || typeof row !== "object") throw new Error("CATALOG_ROW");
  const r = row as Record<string, unknown>;
  const integer = (v: unknown) =>
    typeof v === "number" && Number.isSafeInteger(v);
  const string = (v: unknown) => typeof v === "string";
  const nullableInteger = (v: unknown) => v === null || integer(v);
  const nullableString = (v: unknown) => v === null || string(v);
  const oneOf = (v: unknown, values: string[]) =>
    typeof v === "string" && values.includes(v);
  if (
    !string(r.id) ||
    !integer(r.sort_order) ||
    r.is_published !== true ||
    !textFields[table].every((k) => string(r[k]))
  )
    throw new Error("CATALOG_ROW");
  if (
    "art_source" in r &&
    (!oneOf(r.art_source, ["local", "storage"]) || !nullableString(r.art_path))
  )
    throw new Error("CATALOG_ART");
  if (table === "playblox_games" && !nullableInteger(r.featured_rank))
    throw new Error("CATALOG_GAME");
  if (
    table === "playblox_catalog_categories" &&
    (!oneOf(r.kind, ["game_item", "robux"]) ||
      !oneOf(r.storefront_group, ["gamepass", "items", "robux"]))
  )
    throw new Error("CATALOG_CATEGORY");
  if (table === "playblox_robux_methods") {
    if (
      !oneOf(r.recipient_type, ["username", "voucher"]) ||
      !nullableInteger(r.sla_min_days) ||
      !nullableInteger(r.sla_max_days) ||
      typeof r.custom_amount_enabled !== "boolean"
    )
      throw new Error("CATALOG_METHOD");
    if (
      r.custom_amount_enabled &&
      ![
        r.custom_min_amount,
        r.custom_max_amount,
        r.custom_step,
        r.custom_unit_price_idr,
      ].every((v) => integer(v) && Number(v) > 0)
    )
      throw new Error("CATALOG_CUSTOM");
  }
  if (table === "playblox_products") {
    if (
      !integer(r.price_idr) ||
      Number(r.price_idr) <= 0 ||
      (r.compare_at_price_idr != null &&
        (!integer(r.compare_at_price_idr) ||
          Number(r.compare_at_price_idr) <= Number(r.price_idr))) ||
      (r.stock_quantity != null &&
        (!integer(r.stock_quantity) || Number(r.stock_quantity) < 0)) ||
      (r.is_featured !== undefined && typeof r.is_featured !== "boolean") ||
      !oneOf(r.availability, ["preview", "available", "unavailable"]) ||
      !(
        (r.kind === "game_item" && string(r.game_id)) ||
        (r.kind === "robux" &&
          string(r.robux_method_id) &&
          integer(r.robux_amount) &&
          Number(r.robux_amount) > 0)
      )
    )
      throw new Error("CATALOG_PRODUCT");
  }
  if (
    table === "playblox_homepage_banners" &&
    !(
      (r.target_type === "game" && string(r.game_id)) ||
      (r.target_type === "robux" && r.game_id === null)
    )
  )
    throw new Error("CATALOG_BANNER");
  if (
    table === "playblox_homepage_banners" ||
    table === "playblox_announcements"
  ) {
    if (
      ![r.starts_at, r.ends_at].every(
        (v) =>
          v === null ||
          (typeof v === "string" && Number.isFinite(Date.parse(v))),
      )
    )
      throw new Error("CATALOG_SCHEDULE");
  }
}
export async function fetchCatalog(
  config: ReturnType<typeof getConfig>,
  fetcher: typeof fetch = fetch,
) {
  const signal = AbortSignal.timeout(6000);
  const entries = await Promise.all(
    catalogTables.map(async (table) => {
      const rows: unknown[] = [];
      let total: number | undefined;
      do {
        const url = new URL("/rest/v1/" + table, config.origin);
        for (const [k, v] of Object.entries({
          select: "*",
          is_published: "eq.true",
          order: "sort_order.asc,id.asc",
          limit: "200",
          offset: String(rows.length),
        }))
          url.searchParams.set(k, v);
        const res = await fetcher(url, {
          method: "GET",
          headers: {
            apikey: config.key,
            Accept: "application/json",
            Prefer: "count=exact",
          },
          redirect: "error",
          cache: "no-store",
          signal,
        });
        if (!res.ok) throw new Error("CATALOG_HTTP");
        const count = /\/(\d+)$/.exec(res.headers.get("content-range") ?? "");
        const n = count ? Number(count[1]) : NaN;
        if (
          !Number.isSafeInteger(n) ||
          n > 5000 ||
          (total !== undefined && total !== n)
        )
          throw new Error("CATALOG_COUNT");
        total = n;
        const batch: unknown = await res.json();
        if (
          !Array.isArray(batch) ||
          batch.length > 200 ||
          (!batch.length && rows.length < total)
        )
          throw new Error("CATALOG_PAGE");
        batch.forEach((row) => validate(table, row));
        rows.push(...batch);
        if (rows.length > total) throw new Error("CATALOG_PAGE");
      } while (rows.length < total);
      if (
        new Set(rows.map((r) => (r as { id: string }).id)).size !== rows.length
      )
        throw new Error("CATALOG_DUPLICATE");
      return [table, rows] as const;
    }),
  );
  return mapCatalog(
    Object.fromEntries(entries) as RowSet,
    Date.now(),
    config.origin,
  );
}
