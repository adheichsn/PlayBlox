import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { games, products } from "../catalog";
import { banners } from "../banners";
import { announcements } from "../announcements";
import {
  emptyCatalog,
  type CatalogMode,
  type CatalogView,
} from "../catalog-view";
import { fetchCatalog, getConfig } from "./catalog-fetch";

export const getCatalogMode = (): CatalogMode =>
  process.env.CATALOG_MODE === "demo" ? "demo" : "supabase";
function demo(): CatalogView {
  return {
    ...emptyCatalog("demo"),
    games: games.map((g, i) => ({
      ...g,
      count: products.filter((p) => p.game === g.slug).length,
      featuredRank: i,
    })),
    products: products.map((p) => ({
      ...p,
      gameName: games.find((g) => g.slug === p.game)?.name ?? "",
      categorySlug: p.category.toLowerCase(),
      availability: "preview",
    })),
    categories: [
      { slug: "robux", name: "Robux", group: "robux" },
      { slug: "gamepass", name: "Gamepass", group: "gamepass" },
      { slug: "items", name: "In-game Items", group: "items" },
    ],
    methods: [
      {
        id: "username",
        code: "username",
        name: "Via Username",
        description: "Pilih nominal",
        recipientType: "username",
        slaMin: null,
        slaMax: null,
        custom: null,
      },
      {
        id: "hemat",
        code: "hemat",
        name: "Paket Hemat",
        description: "Pilih nominal",
        recipientType: "username",
        slaMin: null,
        slaMax: null,
        custom: null,
      },
      {
        id: "voucher",
        code: "voucher",
        name: "Gift Card",
        description: "Voucher digital",
        recipientType: "voucher",
        slaMin: null,
        slaMax: null,
        custom: null,
      },
    ],
    banners: banners.filter((b) => b.enabled),
    announcements: [...announcements],
  };
}
// Short, strict per-process TTL. Never serve stale data after a failed refresh.
// React cache deduplicates within one render; the in-flight promise coalesces concurrent requests.
type CatalogCacheState = {
  memo?: { origin: string; key: string; expires: number; value: CatalogView };
  pending?: { origin: string; key: string; promise: Promise<CatalogView> };
  generation: number;
};
// Next can compile admin and storefront into separate module bundles in the
// same Node process. Share the public-cache state across those bundles so an
// admin write can invalidate the exact cache used by storefront requests.
const processGlobal = globalThis as typeof globalThis & {
  __playbloxCatalogCacheV1?: CatalogCacheState;
};
const catalogCache = (processGlobal.__playbloxCatalogCacheV1 ??= {
  generation: 0,
});
export function invalidateCatalogCache() {
  catalogCache.generation++;
  catalogCache.memo = undefined;
  catalogCache.pending = undefined;
}
export const getCatalog = cache(async (): Promise<CatalogView> => {
  await connection();
  if (getCatalogMode() === "demo") return demo();
  try {
    const config = getConfig(process.env);
    if (
      catalogCache.memo?.origin === config.origin &&
      catalogCache.memo.key === config.key &&
      catalogCache.memo.expires > Date.now()
    )
      return catalogCache.memo.value;
    if (
      catalogCache.pending?.origin === config.origin &&
      catalogCache.pending.key === config.key
    )
      return await catalogCache.pending.promise;
    const generation = catalogCache.generation;
    const promise = fetchCatalog(config)
      .then((value) => {
        if (generation === catalogCache.generation)
          catalogCache.memo = {
            ...config,
            expires: Date.now() + 30_000,
            value,
          };
        return value;
      })
      .finally(() => {
        if (catalogCache.pending?.promise === promise)
          catalogCache.pending = undefined;
      });
    catalogCache.pending = { ...config, promise };
    return await promise;
  } catch {
    console.warn(
      "[PLAYBLOX] Catalog unavailable; check Data API configuration and connectivity.",
    );
    return emptyCatalog("supabase", "unavailable");
  }
});
