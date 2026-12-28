import { type CatalogRows, type CatalogTable } from "../catalog-schema";
import { mapCatalog, quoteCustom, type RowSet } from "../catalog-view";
import {
  isId,
  lineKey,
  MAX_UNIT_PRICE,
  validInteger,
  type CartIntent,
  type CartQuote,
  type CartQuoteLine,
} from "../catalog-cart";
import { getConfig, validate } from "./catalog-fetch";

type Config = ReturnType<typeof getConfig>;
async function byId<T extends CatalogTable>(
  config: Config,
  table: T,
  ids: string[],
  fetcher: typeof fetch,
  signal: AbortSignal,
): Promise<CatalogRows[T][]> {
  const unique = [...new Set(ids)];
  if (!unique.length) return [];
  if (!unique.every(isId) || unique.length > 30) throw new Error("QUOTE_IDS");
  const url = new URL("/rest/v1/" + table, config.origin);
  url.searchParams.set("select", "*");
  url.searchParams.set("is_published", "eq.true");
  url.searchParams.set("id", "in.(" + unique.join(",") + ")");
  url.searchParams.set("limit", String(unique.length));
  const res = await fetcher(url, {
    method: "GET",
    cache: "no-store",
    redirect: "error",
    signal,
    headers: {
      apikey: config.key,
      Accept: "application/json",
      Prefer: "count=exact",
    },
  });
  if (!res.ok) throw new Error("QUOTE_HTTP");
  const match = /\/(\d+)$/.exec(res.headers.get("content-range") ?? "");
  const count = match ? Number(match[1]) : NaN;
  const rows: unknown = await res.json();
  if (
    !Array.isArray(rows) ||
    !Number.isSafeInteger(count) ||
    count !== rows.length ||
    count > unique.length
  )
    throw new Error("QUOTE_ROWS");
  for (const row of rows) {
    validate(table, row);
    if (!unique.includes(row.id)) throw new Error("QUOTE_UNEXPECTED");
  }
  if (new Set(rows.map((row) => row.id)).size !== rows.length)
    throw new Error("QUOTE_DUPLICATE");
  return rows as CatalogRows[T][];
}

// Fresh targeted, read-only queries. Existing catalog RLS hides unpublished parents.
// Rechecking the parent rows also prevents using a product with a missing relation.
export async function quoteCart(
  config: Config,
  lines: CartIntent[],
  fetcher: typeof fetch = fetch,
  robuxPreviewOnly = false,
): Promise<CartQuote> {
  const signal = AbortSignal.timeout(6000);
  const products = await byId(
    config,
    "playblox_products",
    lines.flatMap((l) => (l.kind === "product" ? [l.productId] : [])),
    fetcher,
    signal,
  );
  const [games, categories, methods] = await Promise.all([
    byId(
      config,
      "playblox_games",
      products.flatMap((p) => (p.game_id ? [p.game_id] : [])),
      fetcher,
      signal,
    ),
    byId(
      config,
      "playblox_catalog_categories",
      products.map((p) => p.category_id),
      fetcher,
      signal,
    ),
    byId(
      config,
      "playblox_robux_methods",
      [
        ...products.flatMap((p) =>
          p.robux_method_id ? [p.robux_method_id] : [],
        ),
        ...lines.flatMap((l) => (l.kind === "custom" ? [l.methodId] : [])),
      ],
      fetcher,
      signal,
    ),
  ]);
  const rows: RowSet = {
    playblox_products: products,
    playblox_games: games,
    playblox_catalog_categories: categories,
    playblox_robux_methods: methods,
    playblox_homepage_banners: [],
    playblox_announcements: [],
  };
  const catalog = mapCatalog(rows, Date.now(), config.origin);
  const quoted: CartQuoteLine[] = lines.map((line) => {
    const base = {
      key: lineKey(line),
      quantity: line.quantity,
      seenPrice: line.seenPrice,
    };
    const unavailable = (
      name: string,
      reason: string,
      detail = "",
      art = "",
    ): CartQuoteLine => ({
      ...base,
      name,
      detail,
      art,
      status: "unavailable",
      reason,
    });
    const ready = (
      name: string,
      detail: string,
      art: string,
      price: number,
    ): CartQuoteLine => {
      if (!validInteger(price, 1, MAX_UNIT_PRICE))
        throw new Error("QUOTE_PRICE");
      return {
        ...base,
        name,
        detail,
        art,
        status: "ready",
        unitPrice: price,
        subtotal: price * line.quantity,
        priceChanged: price !== line.seenPrice,
      };
    };
    if (line.kind === "custom") {
      if (robuxPreviewOnly)
        return unavailable(
          line.amount.toLocaleString("id-ID") + " Robux",
          "Robux masih dalam mode pratinjau.",
        );
      const method = catalog.methods.find((m) => m.id === line.methodId);
      const price = method ? quoteCustom(method, line.amount) : null;
      const name = line.amount.toLocaleString("id-ID") + " Robux";
      return method && price !== null
        ? ready(
            name,
            method.name + " · Nominal bebas",
            "/art/robux/robux.webp",
            price,
          )
        : unavailable(name, "Metode atau nominal sudah tidak tersedia.");
    }
    const item = catalog.products.find((p) => p.id === line.productId);
    const sku = catalog.skus.find((p) => p.id === line.productId);
    if (
      item &&
      item.stockQuantity != null &&
      line.quantity > item.stockQuantity
    )
      return unavailable(
        item.name,
        item.stockQuantity === 0
          ? "Stok habis."
          : "Jumlah melebihi stok yang tersedia.",
        item.gameName,
        item.art,
      );
    if (item)
      return item.availability === "available"
        ? ready(
            item.name,
            item.gameName + " · " + item.category,
            item.art,
            item.price,
          )
        : unavailable(
            item.name,
            "Produk belum tersedia.",
            item.gameName,
            item.art,
          );
    if (sku) {
      if (robuxPreviewOnly)
        return unavailable(sku.name, "Robux masih dalam mode pratinjau.");
      const detail =
        (catalog.methods.find((m) => m.code === sku.method)?.name ?? "") +
        " · " +
        sku.amount.toLocaleString("id-ID") +
        " Robux";
      return sku.availability === "available"
        ? ready(sku.name, detail, sku.art, sku.price)
        : unavailable(sku.name, "Paket Robux belum tersedia.", detail, sku.art);
    }
    return unavailable(
      "Produk tidak tersedia",
      "Produk dihapus atau tidak lagi dipublikasikan.",
    );
  });
  return {
    lines: quoted,
    subtotal: quoted.every((l) => l.status === "ready")
      ? quoted.reduce(
          (sum, l) => sum + (l.status === "ready" ? l.subtotal : 0),
          0,
        )
      : null,
    checkedAt: new Date().toISOString(),
  };
}
