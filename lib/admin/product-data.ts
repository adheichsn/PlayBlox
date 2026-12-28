import "server-only";
import { requireAdmin } from "./session";
import { getConfig } from "@/lib/server/catalog-fetch";
import { resolveArt } from "@/lib/media";
import { PAGE_SIZE } from "./catalog-input";
import {
  PRODUCT_TABLE,
  type AdminProduct,
  type RelatedOption,
  type ProductFilter,
} from "./product-input";

export async function readAdminProducts(filter: ProductFilter) {
  const { client } = await requireAdmin();
  try {
    // Page relation options explicitly instead of silently dropping options at
    // the project's REST API maximum. Both draft and published are selectable.
    async function options(
      table: "playblox_games" | "playblox_catalog_categories",
    ) {
      const rows: RelatedOption[] = [];
      let count: number | null = null;
      do {
        let q = client
          .from(table)
          .select(
            table === "playblox_games"
              ? "id,name,is_published"
              : "id,name,is_published,storefront_group",
            { count: "exact" },
          );
        if (table === "playblox_catalog_categories")
          q = q.eq("kind", "game_item");
        const result = await q
          .order("name")
          .order("id")
          .range(rows.length, rows.length + 199);
        if (
          result.error ||
          !Array.isArray(result.data) ||
          result.count === null ||
          result.count > 5000 ||
          (count !== null && count !== result.count) ||
          (!result.data.length && rows.length < result.count)
        )
          throw new Error("OPTIONS");
        count = result.count;
        rows.push(...(result.data as unknown as RelatedOption[]));
        if (rows.length > count) throw new Error("OPTIONS");
      } while (rows.length < count);
      return rows;
    }
    let query = client
      .from(PRODUCT_TABLE)
      .select(
        "id,slug,kind,category_id,game_id,robux_method_id,robux_amount,name,description,price_idr,compare_at_price_idr,stock_quantity,is_featured,availability,art_source,art_path,is_published,sort_order,created_at,updated_at",
        { count: "exact" },
      )
      .eq("kind", "game_item");
    if (filter.q)
      query = query.ilike(
        "name",
        "%" + filter.q.replace(/[\\%_*]/g, "\\$&") + "%",
      );
    if (filter.game) query = query.eq("game_id", filter.game);
    if (filter.category) query = query.eq("category_id", filter.category);
    if (filter.status !== "all")
      query = query.eq("is_published", filter.status === "published");
    if (filter.sort === "recent")
      query = query.order("updated_at", { ascending: false });
    else if (filter.sort === "name") query = query.order("name");
    else if (filter.sort === "price-asc" || filter.sort === "price-desc")
      query = query.order("price_idr", {
        ascending: filter.sort === "price-asc",
      });
    else query = query.order("sort_order");
    const offset = (filter.page - 1) * PAGE_SIZE;
    const [result, games, categories] = await Promise.all([
      query.order("id").range(offset, offset + PAGE_SIZE - 1),
      options("playblox_games"),
      options("playblox_catalog_categories"),
    ]);
    if (result.error?.code === "PGRST103" && filter.page > 1)
      return {
        ok: true as const,
        rows: [],
        count: result.count ?? 0,
        games,
        categories,
      };
    if (
      result.error ||
      !Array.isArray(result.data) ||
      result.count === null ||
      result.count < 0 ||
      result.data.length > PAGE_SIZE
    )
      return { ok: false as const };
    const origin = getConfig(process.env).origin;
    return {
      ok: true as const,
      rows: result.data.map(
        (row) => ({ ...row, artwork: resolveArt(row, origin) }) as AdminProduct,
      ),
      count: result.count,
      games,
      categories,
    };
  } catch {
    return { ok: false as const };
  }
}
