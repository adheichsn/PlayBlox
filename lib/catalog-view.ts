import type { Game, Product } from "./catalog";
import { resolveArt } from "./media";
import type {
  Availability,
  CatalogRows,
  CatalogTable,
  StorefrontGroup,
} from "./catalog-schema";

export type CatalogMode = "demo" | "supabase";
export type ViewGame = Game & { count: number; featuredRank: number | null };
export type ViewProduct = Product & {
  gameName: string;
  categorySlug: string;
  availability: Availability;
  compareAtPrice?: number | null;
  stockQuantity?: number | null;
  featured?: boolean;
};
export type ViewCategory = {
  slug: string;
  name: string;
  group: StorefrontGroup;
};
export type ViewMethod = {
  id: string;
  code: string;
  name: string;
  description: string;
  recipientType: "username" | "voucher";
  slaMin: number | null;
  slaMax: number | null;
  custom: { min: number; max: number; step: number; unitPrice: number } | null;
};
export type ViewSku = {
  id: string;
  name: string;
  method: string;
  categorySlug: string;
  amount: number;
  price: number;
  availability: Availability;
  art: string;
};
export type ViewBanner = {
  id: string;
  label: string;
  title: string;
  description: string;
  href: string;
  cta: string;
  art: string;
  color: string;
  enabled: boolean;
};
export type CatalogView = {
  mode: CatalogMode;
  state: "ready" | "unavailable";
  games: ViewGame[];
  products: ViewProduct[];
  categories: ViewCategory[];
  methods: ViewMethod[];
  skus: ViewSku[];
  banners: ViewBanner[];
  announcements: string[];
};
export type RowSet = { [K in CatalogTable]: CatalogRows[K][] };
export function emptyCatalog(
  mode: CatalogMode,
  state: CatalogView["state"] = "ready",
): CatalogView {
  return {
    mode,
    state,
    games: [],
    products: [],
    categories: [],
    methods: [],
    skus: [],
    banners: [],
    announcements: [],
  };
}
const published = <
  T extends { is_published: boolean; sort_order: number; id: string },
>(
  rows: T[],
) =>
  rows
    .filter((r) => r.is_published === true)
    .sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id));
const active = (
  r: { starts_at: string | null; ends_at: string | null },
  now: number,
) =>
  (r.starts_at === null || Date.parse(r.starts_at) <= now) &&
  (r.ends_at === null || Date.parse(r.ends_at) > now);
export function mapCatalog(
  rows: RowSet,
  now = Date.now(),
  origin?: string,
): CatalogView {
  const result = emptyCatalog("supabase");
  const games = published(rows.playblox_games);
  const categories = published(rows.playblox_catalog_categories);
  const methods = published(rows.playblox_robux_methods);
  const gm = new Map(games.map((r) => [r.id, r]));
  const cm = new Map(categories.map((r) => [r.id, r]));
  const mm = new Map(methods.map((r) => [r.id, r]));
  result.categories = categories.map((r) => ({
    slug: r.slug,
    name: r.name,
    group: r.storefront_group,
  }));
  result.methods = methods.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    recipientType: r.recipient_type,
    slaMin: r.sla_min_days,
    slaMax: r.sla_max_days,
    custom: r.custom_amount_enabled
      ? {
          min: r.custom_min_amount,
          max: r.custom_max_amount,
          step: r.custom_step,
          unitPrice: r.custom_unit_price_idr,
        }
      : null,
  }));
  const counts = new Map<string, number>();
  for (const p of published(rows.playblox_products)) {
    const category = cm.get(p.category_id);
    if (!category || category.kind !== p.kind) continue;
    if (p.kind === "game_item") {
      const game = gm.get(p.game_id);
      if (!game) continue;
      result.products.push({
        id: p.id,
        game: game.slug,
        gameName: game.name,
        name: p.name,
        category: category.name,
        categorySlug: category.slug,
        price: p.price_idr,
        art: resolveArt(p, origin),
        description: p.description,
        availability:
          p.stock_quantity === 0 && p.availability === "available"
            ? "unavailable"
            : p.availability,
        compareAtPrice: p.compare_at_price_idr ?? null,
        stockQuantity: p.stock_quantity ?? null,
        featured: p.is_featured === true,
      });
      counts.set(game.slug, (counts.get(game.slug) || 0) + 1);
    } else {
      const method = mm.get(p.robux_method_id);
      if (!method) continue;
      result.skus.push({
        id: p.id,
        name: p.name,
        method: method.code,
        categorySlug: category.slug,
        amount: p.robux_amount,
        price: p.price_idr,
        availability: p.availability,
        art: resolveArt(p, origin),
      });
    }
  }
  result.games = games.map((r) => ({
    slug: r.slug,
    name: r.name,
    tag: r.genre,
    description: r.description,
    art: resolveArt(r, origin),
    featuredRank: r.featured_rank,
    count: counts.get(r.slug) || 0,
  }));
  result.banners = published(rows.playblox_homepage_banners)
    .filter((r) => active(r, now))
    .flatMap((r) => {
      const game = r.target_type === "game" ? gm.get(r.game_id) : undefined;
      if (r.target_type === "game" ? !game : !result.skus.length) return [];
      return [
        {
          id: r.id,
          label: r.label,
          title: r.title,
          description: r.description,
          cta: r.cta,
          href: game ? "/games/" + game.slug : "/robux",
          art: resolveArt(r, origin),
          color: /^#[0-9a-f]{6}$/i.test(r.background_color)
            ? r.background_color
            : "#17376c",
          enabled: true,
        },
      ];
    });
  result.announcements = published(rows.playblox_announcements)
    .filter((r) => active(r, now))
    .map((r) => r.message);
  return result;
}

export function quoteCustom(method: ViewMethod, amount: number): number | null {
  const c = method.custom;
  if (
    !c ||
    !Number.isSafeInteger(amount) ||
    amount < c.min ||
    amount > c.max ||
    (amount - c.min) % c.step !== 0
  )
    return null;
  const price = amount * c.unitPrice;
  return Number.isSafeInteger(price) && price > 0 ? price : null;
}
