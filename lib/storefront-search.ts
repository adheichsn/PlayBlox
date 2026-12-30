// Search the already-published catalog; never query draft/admin data.
import type { CatalogView } from "./catalog-view";
import { directMethod } from "./robux-preview";
export const SEARCH_LIMIT = 100;
export const SEARCH_PAGE_SIZE = 24;
export const searchTypes = ["all", "game", "product", "robux"] as const;
export type SearchType = (typeof searchTypes)[number];
export type SearchResult = {
  key: string;
  type: Exclude<SearchType, "all">;
  title: string;
  detail: string;
  art: string;
  href: string;
  price?: number;
  availability?: "available" | "preview" | "unavailable";
};
export type SearchCatalog = Pick<
  CatalogView,
  "games" | "products" | "skus" | "methods" | "mode" | "state"
>;

export function cleanQuery(value: unknown): string {
  return typeof value === "string"
    ? value.trim().slice(0, SEARCH_LIMIT).trim()
    : "";
}
export function searchType(value: unknown): SearchType {
  return searchTypes.includes(value as SearchType)
    ? (value as SearchType)
    : "all";
}
function normalized(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
export function searchHref(query: string, type: SearchType = "all", page = 1) {
  const params = new URLSearchParams({ q: cleanQuery(query) });
  if (type !== "all") params.set("type", type);
  if (page > 1) params.set("page", String(page));
  return "/search?" + params.toString();
}
export function findCatalogMatches(
  catalog: SearchCatalog,
  query: string,
): SearchResult[] {
  const needle = normalized(cleanQuery(query));
  if (!needle || catalog.state !== "ready") return [];
  const words = needle.split(" ");
  const candidates: { item: SearchResult; rank: number; order: number }[] = [];
  const add = (item: SearchResult, extra = "") => {
    const title = normalized(item.title);
    const haystack = normalized(item.title + " " + item.detail + " " + extra);
    if (!words.every((word) => haystack.includes(word))) return;
    candidates.push({
      item,
      rank:
        title === needle
          ? 0
          : title.startsWith(needle)
            ? 1
            : title.includes(needle)
              ? 2
              : 3,
      order: candidates.length,
    });
  };
  for (const g of catalog.games) {
    add(
      {
        key: "game:" + g.slug,
        type: "game",
        title: g.name,
        detail: g.tag,
        art: g.art,
        href: "/games/" + encodeURIComponent(g.slug),
      },
      g.slug,
    );
  }
  for (const p of catalog.products) {
    add(
      {
        key: "product:" + p.id,
        type: "product",
        title: p.name,
        detail: p.gameName + " · " + p.category,
        art: p.art,
        href: "/products/" + encodeURIComponent(p.id),
        price: p.price,
        availability: p.availability,
      },
      p.categorySlug,
    );
  }
  // Current Robux route exposes only the direct username method. Do not advertise
  // other method SKUs or amounts that are not offered in that route.
  const direct =
    catalog.mode === "supabase" && catalog.methods.find(directMethod);
  if (direct) {
    // The method itself is a navigation result, even if its published offers use a custom amount.
    add(
      {
        key: "robux:method:" + direct.code,
        type: "robux",
        title: "Top Up Robux",
        detail: direct.name,
        art: "/art/robux/robux.webp",
        href: "/robux",
      },
      "username",
    );
    for (const s of catalog.skus) {
      if (s.method !== direct.code || s.availability === "unavailable")
        continue;
      add(
        {
          key: "robux:" + s.id,
          type: "robux",
          title: s.name,
          detail: s.amount.toLocaleString("id-ID") + " Robux · " + direct.name,
          art: s.art,
          href: "/robux",
          price: s.price,
          availability: s.availability,
        },
        String(s.amount) + " robux",
      );
    }
  }
  return candidates
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map(({ item }) => item);
}
