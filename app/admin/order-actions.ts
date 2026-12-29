"use server";
import { getAdminSession } from "@/lib/admin/session";
import { readOrderSnapshot } from "@/lib/admin/orders-data";
import {
  parseOrderFilter,
  parseOrderMutation,
  type OrderSnapshot,
} from "@/lib/robux-orders";
import { revalidatePath } from "next/cache";

type Result = { ok: boolean; message: string; snapshot?: OrderSnapshot };
export async function loadTestOrders(input: unknown): Promise<Result> {
  const session = await getAdminSession();
  if (session.status !== "admin")
    return { ok: false, message: "Sesi owner tidak valid." };
  try {
    return {
      ok: true,
      message: "Data diperbarui.",
      snapshot: await readOrderSnapshot(parseOrderFilter(input)),
    };
  } catch {
    return {
      ok: false,
      message: "Data gagal dimuat. Periksa koneksi atau migration.",
    };
  }
}

export async function mutateTestOrder(
  input: unknown,
  filterInput: unknown,
): Promise<Result> {
  const session = await getAdminSession();
  if (session.status !== "admin")
    return { ok: false, message: "Sesi owner tidak valid." };
  let change, filter;
  try {
    change = parseOrderMutation(input);
    filter = parseOrderFilter(filterInput);
  } catch {
    return { ok: false, message: "Input simulasi tidak valid." };
  }
  const { client } = session;
  let message = "Perubahan simulasi disimpan.";
  try {
    let r;
    switch (change.action) {
      case "create":
        r = await client.rpc("playblox_create_robux_test_order", {
          p_request_id: change.requestId,
          p_scenario: change.scenario,
          p_package_id: change.packageId,
          p_custom_amount: change.customAmount,
        });
        if (!r.error)
          message =
            r.data?.reused === true
              ? "Pesanan uji coba sudah tercatat."
              : "Pesanan uji coba dibuat dan stok direservasi.";
        break;
      case "transition":
        r = await client.rpc("playblox_transition_robux_test_order", {
          p_id: change.id,
          p_version: change.version,
          p_action: change.next,
        });
        message =
          change.next === "simulate_complete"
            ? "Simulasi selesai; reservasi dilepas tanpa mengurangi stok tercatat."
            : change.next === "cancel"
              ? "Pesanan simulasi dibatalkan dan reservasi dilepas."
              : "Simulasi pembayaran dicatat. Tidak ada transaksi nyata.";
        break;
      case "sweep":
        r = await client.rpc("playblox_sweep_robux_test_orders");
        if (!r.error)
          message = Number(r.data) + " kedaluwarsa dicatat dalam riwayat.";
        break;
      case "threshold":
        r = await client.rpc("playblox_set_robux_low_stock_threshold", {
          p_threshold: change.threshold,
        });
        message = "Ambang stok menipis diperbarui.";
    }
    if (r.error) {
      const error =
        r.error.code === "23514"
          ? "Stok tersedia tidak mencukupi."
          : r.error.code === "40001"
            ? "Pesanan berubah atau kedaluwarsa. Data terbaru dimuat."
            : r.error.code === "P0001"
              ? "Layanan sedang maintenance."
              : r.error.code === "22023"
                ? "Input, status, atau katalog sudah tidak valid."
                : "Perubahan belum dapat dikonfirmasi. Muat ulang sebelum mencoba lagi.";
      try {
        return {
          ok: false,
          message: error,
          snapshot: await readOrderSnapshot(filter),
        };
      } catch {
        return { ok: false, message: error };
      }
    }
  } catch {
    return {
      ok: false,
      message:
        "Perubahan belum dapat dikonfirmasi. Periksa daftar sebelum mencoba lagi.",
    };
  }
  revalidatePath("/admin/orders");
  revalidatePath("/admin/robux");
  try {
    return { ok: true, message, snapshot: await readOrderSnapshot(filter) };
  } catch {
    return {
      ok: true,
      message: message + " Muat ulang untuk memperoleh data terbaru.",
    };
  }
}
