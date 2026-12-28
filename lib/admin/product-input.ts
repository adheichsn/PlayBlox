import type { ProductRow } from "../catalog-schema";
import { isId, MAX_UNIT_PRICE } from "../catalog-cart";
import {
  field,
  InputError,
  order,
  parseIdentity,
  slugify,
} from "./catalog-input";

export const PRODUCT_PATH = "/admin/products";
export const PRODUCT_TABLE = "playblox_products";
export type AdminProduct = Extract<ProductRow, { kind: "game_item" }> & {
  artwork: string;
};
export type RelatedOption = {
  id: string;
  name: string;
  is_published: boolean;
  storefront_group?: "gamepass" | "items";
};
export type ProductFilter = {
  q: string;
  game: string;
  category: string;
  status: "all" | "draft" | "published";
  sort: "order" | "recent" | "name" | "price-asc" | "price-desc";
  page: number;
};
export const AVAILABILITY_LABELS = {
  available: "Tersedia",
  preview: "Pratinjau",
  unavailable: "Nonaktif",
} as const;

export function parseProductInput(form: FormData) {
  const identity = parseIdentity(form);
  const name = field(form, "name", 140, "Nama produk");
  const slug = field(form, "slug", 120, "Slug", true) || slugify(name);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))
    throw new InputError(
      "Slug hanya boleh huruf kecil, angka, dan tanda hubung.",
    );
  const description = field(form, "description", 3000, "Deskripsi produk");
  const game_id = field(form, "game_id", 36, "Game");
  const category_id = field(form, "category_id", 36, "Kategori");
  if (!isId(game_id) || !isId(category_id))
    throw new InputError("Pilih game dan kategori yang valid.");
  const price_idr = order(form, "price_idr", "Harga jual")!;
  if (price_idr < 1 || price_idr > MAX_UNIT_PRICE)
    throw new InputError("Harga jual harus lebih dari Rp0.");
  const compare_at_price_idr = order(
    form,
    "compare_at_price_idr",
    "Harga awal",
    true,
  );
  if (compare_at_price_idr !== null && compare_at_price_idr <= price_idr)
    throw new InputError(
      "Harga awal harus lebih besar dari harga jual, atau kosongkan.",
    );
  const stockMode = field(form, "stock_mode", 10, "Mode stok");
  if (stockMode !== "limited" && stockMode !== "unlimited")
    throw new InputError("Mode stok tidak valid.");
  const stock_quantity =
    stockMode === "limited"
      ? order(form, "stock_quantity", "Jumlah stok")!
      : null;
  const availability = field(form, "availability", 20, "Ketersediaan");
  if (
    !(
      availability === "available" ||
      availability === "preview" ||
      availability === "unavailable"
    )
  )
    throw new InputError("Ketersediaan tidak valid.");
  const status = field(form, "status", 10, "Status publikasi");
  if (status !== "draft" && status !== "published")
    throw new InputError("Status publikasi tidak valid.");
  return {
    identity,
    values: {
      name,
      slug,
      description,
      game_id,
      category_id,
      price_idr,
      compare_at_price_idr,
      stock_quantity,
      availability,
      is_published: status === "published",
      is_featured: form.get("is_featured") === "on",
      sort_order: order(form, "sort_order", "Urutan")!,
    },
  };
}

export function parseProductFilter(
  params: Record<string, string | string[] | undefined>,
): ProductFilter {
  const page =
    typeof params.page === "string" && /^\d+$/.test(params.page)
      ? Number(params.page)
      : 1;
  const sort = params.sort;
  return {
    q: typeof params.q === "string" ? params.q.trim().slice(0, 80) : "",
    game: isId(params.game) ? params.game : "",
    category: isId(params.category) ? params.category : "",
    status:
      params.status === "draft" || params.status === "published"
        ? params.status
        : "all",
    sort:
      sort === "recent" ||
      sort === "name" ||
      sort === "price-asc" ||
      sort === "price-desc"
        ? sort
        : "order",
    page: Number.isSafeInteger(page) && page > 0 ? Math.min(page, 10000) : 1,
  };
}
export function productHref(filter: ProductFilter, page = 1) {
  const params = new URLSearchParams();
  if (filter.q) params.set("q", filter.q);
  if (filter.game) params.set("game", filter.game);
  if (filter.category) params.set("category", filter.category);
  if (filter.status !== "all") params.set("status", filter.status);
  if (filter.sort !== "order") params.set("sort", filter.sort);
  if (page > 1) params.set("page", String(page));
  return PRODUCT_PATH + (params.size ? "?" + params.toString() : "");
}

export function productState(
  row: Pick<AdminProduct, "availability" | "stock_quantity">,
) {
  if (row.availability === "available" && row.stock_quantity === 0)
    return "Habis";
  return AVAILABILITY_LABELS[row.availability];
}
