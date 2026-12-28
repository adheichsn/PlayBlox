"use server";

import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/admin/session";
import { normalizeArtwork } from "@/lib/admin/artwork";
import { ART_BUCKET } from "@/lib/media";
import { invalidateCatalogCache } from "@/lib/server/catalog";
import {
  InputError,
  isResource,
  mutationError,
  parseCatalogInput,
  parseIdentity,
  RESOURCE_PATHS,
  RESOURCE_TABLES,
  type MutationResult,
  type Resource,
} from "@/lib/admin/catalog-input";

const denied: MutationResult = {
  ok: false,
  message: "Sesi owner tidak valid. Masuk kembali melalui halaman admin.",
};
function refreshCatalog(resource: Resource) {
  invalidateCatalogCache();
  revalidatePath(RESOURCE_PATHS[resource]);
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/games");
  revalidatePath("/games/[slug]", "page");
  revalidatePath("/robux");
}

export async function saveCatalogEntry(
  resource: Resource,
  form: FormData,
): Promise<MutationResult> {
  if (!isResource(resource))
    return { ok: false, message: "Jenis data tidak valid." };
  const session = await getAdminSession();
  if (session.status !== "admin") return denied;
  const { client } = session;
  let uploaded = false;
  try {
    const { identity, values } = parseCatalogInput(resource, form);
    const table = RESOURCE_TABLES[resource];
    let payload: Record<string, unknown> = { ...values };
    if (resource === "games") {
      if (identity) {
        const existing = await client
          .from(table)
          .select("art_source, art_path")
          .eq("id", identity.id)
          .eq("updated_at", identity.updatedAt)
          .maybeSingle();
        if (existing.error) return mutationError(existing.error);
        if (!existing.data)
          return {
            ok: false,
            message: "Data telah berubah. Tutup editor dan muat ulang daftar.",
          };
        payload = {
          ...payload,
          art_source: existing.data.art_source,
          art_path: existing.data.art_path,
        };
      } else payload = { ...payload, art_source: "local", art_path: null };
      if (form.get("remove_artwork") === "on")
        payload = { ...payload, art_source: "local", art_path: null };
      const file = form.get("artwork");
      if (file !== null && typeof file === "string")
        throw new InputError("File gambar tidak valid.");
      if (file instanceof File && file.size > 0) {
        const { buffer, path } = await normalizeArtwork(file);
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
            message:
              "Upload gagal. Periksa bucket playblox-art dan migration V1.3B.",
          };
        uploaded = true;
        payload = { ...payload, art_source: "storage", art_path: path };
      }
    }
    const query = identity
      ? client
          .from(table)
          .update(payload)
          .eq("id", identity.id)
          .eq("updated_at", identity.updatedAt)
      : client.from(table).insert(payload);
    const result = await query.select("id").maybeSingle();
    if (result.error) {
      const failure = mutationError(result.error);
      return {
        ok: false,
        message:
          failure.message +
          (uploaded ? " File upload mungkin tersisa di Storage." : ""),
      };
    }
    if (!result.data)
      return {
        ok: false,
        message:
          "Data sudah berubah atau tidak tersedia. Muat ulang daftar." +
          (uploaded ? " File upload mungkin tersisa di Storage." : ""),
      };
    refreshCatalog(resource);
    return {
      ok: true,
      message: identity
        ? "Perubahan berhasil disimpan."
        : "Data berhasil ditambahkan.",
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof InputError
          ? error.message
          : "Gagal menyimpan data. Coba lagi." +
            (uploaded ? " File upload mungkin tersisa di Storage." : ""),
    };
  }
}

export async function deleteCatalogEntry(
  resource: Resource,
  form: FormData,
): Promise<MutationResult> {
  if (!isResource(resource))
    return { ok: false, message: "Jenis data tidak valid." };
  const session = await getAdminSession();
  if (session.status !== "admin") return denied;
  try {
    const identity = parseIdentity(form, true)!;
    const result = await session.client
      .from(RESOURCE_TABLES[resource])
      .delete()
      .eq("id", identity.id)
      .eq("updated_at", identity.updatedAt)
      .select("id")
      .maybeSingle();
    if (result.error) return mutationError(result.error);
    if (!result.data)
      return {
        ok: false,
        message: "Data telah berubah atau sudah dihapus. Muat ulang daftar.",
      };
    refreshCatalog(resource);
    return { ok: true, message: "Data berhasil dihapus." };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof InputError
          ? error.message
          : "Gagal menghapus data. Coba lagi.",
    };
  }
}
