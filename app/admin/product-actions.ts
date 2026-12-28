"use server";
import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/admin/session";
import { normalizeArtwork } from "@/lib/admin/artwork";
import { ART_BUCKET } from "@/lib/media";
import { invalidateCatalogCache } from "@/lib/server/catalog";
import {
  InputError,
  parseIdentity,
  type MutationResult,
} from "@/lib/admin/catalog-input";
import {
  parseProductInput,
  PRODUCT_TABLE,
  PRODUCT_PATH,
} from "@/lib/admin/product-input";
const denied: MutationResult = {
  ok: false,
  message: "Sesi owner tidak valid. Masuk kembali melalui halaman admin.",
};
const conflict = "Data telah berubah atau sudah dihapus. Muat ulang daftar.";
function failure(error: { code?: string }): MutationResult {
  const message =
    error.code === "23505"
      ? "Slug sudah digunakan. Gunakan slug yang berbeda."
      : error.code === "23503" || error.code === "23001"
        ? "Relasi game/kategori tidak valid atau data masih digunakan."
        : error.code === "23514" || error.code === "22P02"
          ? "Periksa aturan harga, stok dan informasi produk."
          : error.code === "42501"
            ? "Akses ditolak. Periksa sesi owner dan migration V1.3C."
            : "Data belum dapat disimpan. Periksa koneksi dan migration V1.3C.";
  return { ok: false, message };
}
function refresh() {
  invalidateCatalogCache();
  revalidatePath(PRODUCT_PATH);
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/games");
  revalidatePath("/games/[slug]", "page");
  revalidatePath("/products/[id]", "page");
}
export async function saveProduct(form: FormData): Promise<MutationResult> {
  const session = await getAdminSession();
  if (session.status !== "admin") return denied;
  const { client } = session;
  let uploaded = false;
  try {
    const { identity, values } = parseProductInput(form);
    const duplicateId = form.get("duplicate_id");
    // Duplicate source is read by ID from the owner-visible catalog; never
    // trust a client-supplied storage path or copy a Robux package.
    let source = identity;
    if (duplicateId !== null && duplicateId !== "") {
      if (identity || typeof duplicateId !== "string")
        throw new InputError("Sumber duplikasi tidak valid.");
      const copy = new FormData();
      copy.set("id", duplicateId);
      copy.set("updated_at", String(form.get("duplicate_updated_at") ?? ""));
      source = parseIdentity(copy, true);
      if (values.is_published)
        throw new InputError("Simpan hasil duplikasi sebagai draft dahulu.");
    }
    const [game, category] = await Promise.all([
      client
        .from("playblox_games")
        .select("id,is_published")
        .eq("id", values.game_id)
        .maybeSingle(),
      client
        .from("playblox_catalog_categories")
        .select("id,is_published")
        .eq("id", values.category_id)
        .eq("kind", "game_item")
        .maybeSingle(),
    ]);
    if (game.error || category.error)
      return failure(game.error || category.error!);
    if (!game.data || !category.data)
      return { ok: false, message: "Game atau kategori tidak ditemukan." };
    if (
      values.is_published &&
      (!game.data.is_published || !category.data.is_published)
    )
      return {
        ok: false,
        message:
          "Publikasikan game dan kategori terlebih dahulu, atau simpan produk sebagai draft.",
      };
    let payload: Record<string, unknown> = {
      ...values,
      art_source: "local",
      art_path: null,
    };
    if (source) {
      const result = await client
        .from(PRODUCT_TABLE)
        .select("art_source,art_path")
        .eq("kind", "game_item")
        .eq("id", source.id)
        .eq("updated_at", source.updatedAt)
        .maybeSingle();
      if (result.error) return failure(result.error);
      if (!result.data) return { ok: false, message: conflict };
      payload = {
        ...payload,
        art_source: result.data.art_source,
        art_path: result.data.art_path,
      };
    }
    if (form.get("remove_artwork") === "on")
      payload = { ...payload, art_source: "local", art_path: null };
    const file = form.get("artwork");
    if (file !== null && typeof file === "string")
      throw new InputError("File gambar tidak valid.");
    if (file instanceof File && file.size > 0) {
      const { buffer, path } = await normalizeArtwork(file, "products");
      const result = await client.storage
        .from(ART_BUCKET)
        .upload(path, buffer, {
          contentType: "image/webp",
          cacheControl: "31536000",
          upsert: false,
        });
      if (result.error)
        return {
          ok: false,
          message: "Upload gagal. Periksa bucket dan migration V1.3C.",
        };
      uploaded = true;
      payload = { ...payload, art_source: "storage", art_path: path };
    }
    const query = identity
      ? client
          .from(PRODUCT_TABLE)
          .update(payload)
          .eq("kind", "game_item")
          .eq("id", identity.id)
          .eq("updated_at", identity.updatedAt)
      : client.from(PRODUCT_TABLE).insert({ ...payload, kind: "game_item" });
    const result = await query.select("id").maybeSingle();
    if (result.error || !result.data)
      return {
        ok: false,
        message:
          (result.error ? failure(result.error).message : conflict) +
          (uploaded ? " File upload mungkin tersisa di Storage." : ""),
      };
    refresh();
    return {
      ok: true,
      message: identity
        ? "Perubahan produk berhasil disimpan."
        : "Produk berhasil ditambahkan.",
    };
  } catch (error) {
    return {
      ok: false,
      message:
        (error instanceof InputError
          ? error.message
          : "Gagal menyimpan produk. Coba lagi.") +
        (uploaded ? " File upload mungkin tersisa di Storage." : ""),
    };
  }
}
export async function deleteProduct(form: FormData): Promise<MutationResult> {
  const session = await getAdminSession();
  if (session.status !== "admin") return denied;
  try {
    const identity = parseIdentity(form, true)!;
    const result = await session.client
      .from(PRODUCT_TABLE)
      .delete()
      .eq("kind", "game_item")
      .eq("id", identity.id)
      .eq("updated_at", identity.updatedAt)
      .select("id")
      .maybeSingle();
    if (result.error) return failure(result.error);
    if (!result.data) return { ok: false, message: conflict };
    refresh();
    return { ok: true, message: "Produk berhasil dihapus." };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof InputError
          ? error.message
          : "Gagal menghapus produk. Coba lagi.",
    };
  }
}
