"use server";
import {
  readAdminRobux,
  type RobuxAdminSnapshot,
} from "@/lib/admin/robux-data";
import { getAdminSession } from "@/lib/admin/session";
import { methodInput, packageInput, stockInput } from "@/lib/admin/robux-input";
import {
  InputError,
  parseIdentity,
  type MutationResult,
} from "@/lib/admin/catalog-input";
import { invalidateCatalogCache } from "@/lib/server/catalog";
import { revalidatePath } from "next/cache";
type Action = "method" | "package" | "delete" | "stock" | "maintenance";
const fail = (message: string): MutationResult => ({ ok: false, message });
export async function mutateRobux(
  action: Action,
  form: FormData,
): Promise<MutationResult & { snapshot?: RobuxAdminSnapshot }> {
  const session = await getAdminSession();
  if (session.status !== "admin") return fail("Sesi owner tidak valid.");
  const { client } = session;
  try {
    if (action === "stock") {
      const r = await client.rpc(
        "playblox_adjust_robux_stock",
        stockInput(form),
      );
      if (r.error)
        return fail(
          r.error.code === "22023"
            ? "Perubahan membuat stok tidak valid atau di bawah reservasi aktif."
            : "Stok gagal diperbarui.",
        );
    } else if (action === "maintenance") {
      const value = form.get("enabled");
      if (value !== "true" && value !== "false")
        return fail("Status tidak valid.");
      const r = await client.rpc("playblox_set_robux_maintenance", {
        p_enabled: value === "true",
      });
      if (r.error) return fail("Status gagal diperbarui.");
    } else if (action === "method") {
      const { identity, values } = methodInput(form);
      const q = client.from("playblox_robux_methods");
      const r = identity
        ? await q
            .update(values)
            .eq("id", identity.id)
            .eq("updated_at", identity.updatedAt)
            .eq("code", "username")
            .eq("recipient_type", "username")
            .select("id")
            .maybeSingle()
        : await q
            .insert({ ...values, code: "username", recipient_type: "username" })
            .select("id")
            .single();
      if (r.error || !r.data)
        return fail(
          r.error?.code === "23505"
            ? "Metode username sudah ada. Muat ulang halaman."
            : "Metode gagal disimpan. Periksa data atau muat ulang.",
        );
    } else if (action === "package" || action === "delete") {
      const m = await client
        .from("playblox_robux_methods")
        .select("id,is_published")
        .eq("code", "username")
        .eq("recipient_type", "username")
        .maybeSingle();
      if (m.error || !m.data)
        return fail("Buat metode username terlebih dahulu.");
      const q = client.from("playblox_products");
      if (action === "delete") {
        const id = parseIdentity(form, true)!;
        const r = await q
          .delete()
          .eq("kind", "robux")
          .eq("robux_method_id", m.data.id)
          .eq("id", id.id)
          .eq("updated_at", id.updatedAt)
          .select("id")
          .maybeSingle();
        if (r.error || !r.data)
          return fail("Paket gagal dihapus atau berubah. Muat ulang.");
      } else {
        const { identity, values } = packageInput(form);
        const cat = await client
          .from("playblox_catalog_categories")
          .select("id,is_published")
          .eq("kind", "robux")
          .eq("id", values.category_id)
          .maybeSingle();
        if (cat.error || !cat.data)
          return fail("Kategori Robux tidak ditemukan.");
        if (
          values.is_published &&
          (!m.data.is_published || !cat.data.is_published)
        )
          return fail("Publikasikan metode dan kategori dahulu.");
        const r = identity
          ? await q
              .update(values)
              .eq("kind", "robux")
              .eq("robux_method_id", m.data.id)
              .eq("id", identity.id)
              .eq("updated_at", identity.updatedAt)
              .select("id")
              .maybeSingle()
          : await q
              .insert({
                ...values,
                kind: "robux",
                robux_method_id: m.data.id,
                art_source: "local",
                art_path: null,
              })
              .select("id")
              .single();
        if (r.error || !r.data)
          return fail(
            r.error?.code === "23505"
              ? "Nominal atau slug sudah digunakan."
              : "Paket gagal disimpan. Periksa data atau muat ulang.",
          );
      }
    } else return fail("Aksi tidak valid.");
    invalidateCatalogCache();
    revalidatePath("/admin/robux");
    revalidatePath("/admin/orders");
    revalidatePath("/admin");
    revalidatePath("/robux");
    revalidatePath("/");
    const snapshot = await readAdminRobux();
    return {
      ok: true,
      message: snapshot.ok
        ? action === "delete"
          ? "Paket dihapus."
          : "Perubahan berhasil disimpan."
        : "Perubahan tersimpan. Muat ulang untuk memperoleh data terbaru.",
      ...(snapshot.ok ? { snapshot } : {}),
    };
  } catch (e) {
    return fail(
      e instanceof InputError
        ? e.message
        : "Perubahan gagal. Periksa koneksi dan migration.",
    );
  }
}
