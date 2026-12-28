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
let memo:
  | { origin: string; key: string; expires: number; value: CatalogView }
  | undefined;
let pending:
  | { origin: string; key: string; promise: Promise<CatalogView> }
  | undefined;
export const getCatalog = cache(async (): Promise<CatalogView> => {
  await connection();
  if (getCatalogMode() === "demo") return demo();
  try {
    const config = getConfig(process.env);
    if (
      memo?.origin === config.origin &&
      memo.key === config.key &&
      memo.expires > Date.now()
    )
      return memo.value;
    if (pending?.origin === config.origin && pending.key === config.key)
      return await pending.promise;
    const promise = fetchCatalog(config)
      .then((value) => {
        memo = { ...config, expires: Date.now() + 30_000, value };
        return value;
      })
      .finally(() => {
        if (pending?.promise === promise) pending = undefined;
      });
    pending = { ...config, promise };
    return await promise;
  } catch {
    console.warn(
      "[PLAYBLOX] Catalog unavailable; check Data API configuration and connectivity.",
    );
    return emptyCatalog("supabase", "unavailable");
  }
});
