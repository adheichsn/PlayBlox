import type { CategoryRow, GameRow, StorefrontGroup } from "../catalog-schema";

export type Resource = "games" | "categories";
export type CatalogEntry = (GameRow | CategoryRow) & { artwork?: string };
export type MutationResult =
  | { ok: true; message: string }
  | { ok: false; message: string };
export const RESOURCE_TABLES = {
  games: "playblox_games",
  categories: "playblox_catalog_categories",
} as const;
export const RESOURCE_PATHS = {
  games: "/admin/games",
  categories: "/admin/categories",
} as const;
export const GROUP_LABELS: Record<StorefrontGroup, string> = {
  gamepass: "Gamepass",
  items: "In-game Items",
  robux: "Robux",
};
export const PAGE_SIZE = 12;
export const UPLOAD_MAX_BYTES = 4 * 1024 * 1024;
export const IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/avif",
  "image/gif",
];

export function isResource(value: unknown): value is Resource {
  return value === "games" || value === "categories";
}
export function isGame(
  row: CatalogEntry,
): row is GameRow & { artwork?: string } {
  return "genre" in row;
}
export function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120)
    .replace(/-+$/g, "");
}
const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export class InputError extends Error {}
export function field(
  form: FormData,
  key: string,
  max: number,
  label: string,
  optional = false,
) {
  const value = form.get(key);
  if (value === null && optional) return "";
  if (
    typeof value !== "string" ||
    value.trim().length > max ||
    (!optional && !value.trim())
  )
    throw new InputError(`${label} tidak valid (maks. ${max} karakter).`);
  return value.trim();
}
export function order(
  form: FormData,
  key: string,
  label: string,
  optional = false,
) {
  const value = field(form, key, 10, label, optional);
  if (!value && optional) return null;
  if (!/^\d+$/.test(value) || Number(value) > 2147483647)
    throw new InputError(`${label} harus bilangan bulat 0–2147483647.`);
  return Number(value);
}
export function parseIdentity(form: FormData, required = false) {
  const id = field(form, "id", 36, "ID", true);
  const updatedAt = field(form, "updated_at", 64, "Versi data", true);
  if (!id && !updatedAt && !required) return null;
  if (!uuid.test(id) || !updatedAt || !Number.isFinite(Date.parse(updatedAt)))
    throw new InputError("Versi data tidak valid. Muat ulang halaman.");
  return { id, updatedAt };
}
export function parseCatalogInput(resource: Resource, form: FormData) {
  const identity = parseIdentity(form);
  const name = field(form, "name", resource === "games" ? 120 : 80, "Nama");
  const slug = field(form, "slug", 120, "Slug", true) || slugify(name);
  if (!slugPattern.test(slug))
    throw new InputError(
      "Slug hanya boleh huruf kecil a–z, angka, dan tanda hubung.",
    );
  const status = field(form, "status", 10, "Status");
  if (status !== "draft" && status !== "published")
    throw new InputError("Status tidak valid.");
  const sort_order = order(form, "sort_order", "Urutan")!;
  const common = {
    name,
    slug,
    is_published: status === "published",
    sort_order,
  };
  if (resource === "categories") {
    const group = field(form, "group", 20, "Kelompok");
    if (group !== "gamepass" && group !== "items" && group !== "robux")
      throw new InputError("Kelompok kategori tidak valid.");
    return {
      identity,
      values: {
        ...common,
        storefront_group: group,
        kind: group === "robux" ? "robux" : "game_item",
      },
    };
  }
  const genre = field(form, "genre", 60, "Genre");
  const description = field(form, "description", 2000, "Deskripsi");
  const featured_rank = order(
    form,
    "featured_rank",
    "Prioritas featured",
    true,
  );
  return { identity, values: { ...common, genre, description, featured_rank } };
}
export function mutationError(
  error: { code?: string; message?: string } | null | undefined,
): MutationResult {
  if (error?.code === "23505")
    return {
      ok: false,
      message: error.message?.includes("featured_rank")
        ? "Prioritas featured sudah digunakan game lain. Pilih angka berbeda."
        : "Slug sudah digunakan. Gunakan slug lain.",
    };
  if (error?.code === "23503" || error?.code === "23001")
    return {
      ok: false,
      message:
        "Data masih digunakan produk atau banner. Lepaskan relasinya terlebih dahulu; data tidak dihapus.",
    };
  if (error?.code === "23514" || error?.code === "22P02")
    return {
      ok: false,
      message: "Data tidak sesuai aturan katalog. Periksa kembali isian.",
    };
  if (error?.code === "42501")
    return {
      ok: false,
      message: "Akses ditolak. Periksa sesi owner dan migration V1.3B.",
    };
  return {
    ok: false,
    message:
      "Data belum dapat disimpan. Periksa koneksi atau migration V1.3B, lalu coba lagi.",
  };
}

export type ListFilter = {
  q: string;
  status: "all" | "published" | "draft";
  group: "all" | StorefrontGroup;
  page: number;
};
export function parseListFilter(
  resource: Resource,
  params: Record<string, string | string[] | undefined>,
): ListFilter {
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const rawPage =
    typeof params.page === "string" && /^\d+$/.test(params.page)
      ? Number(params.page)
      : 1;
  const page =
    Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 10000) : 1;
  const status =
    params.status === "published" || params.status === "draft"
      ? params.status
      : "all";
  const group =
    resource === "categories" &&
    (params.group === "gamepass" ||
      params.group === "items" ||
      params.group === "robux")
      ? params.group
      : "all";
  return { q, status, group, page };
}
export function listHref(resource: Resource, filter: ListFilter, page: number) {
  const params = new URLSearchParams();
  if (filter.q) params.set("q", filter.q);
  if (filter.status !== "all") params.set("status", filter.status);
  if (filter.group !== "all") params.set("group", filter.group);
  if (page > 1) params.set("page", String(page));
  return (
    RESOURCE_PATHS[resource] + (params.size ? "?" + params.toString() : "")
  );
}
