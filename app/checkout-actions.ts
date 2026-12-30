"use server";
import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { getConfig } from "@/lib/server/catalog-fetch";
import { getCustomerSession } from "@/lib/customer/session";
import { getAdminSession } from "@/lib/admin/session";
import { parseCart } from "@/lib/catalog-cart";
import {
  parseTrialInput,
  validInvoice,
  validKey,
  type Trial,
  type TrialQuote,
  type TrialResult,
  type OwnerTrials,
} from "@/lib/checkout-trial";

const failure = (message: string) => ({ ok: false as const, message });
const success = <T>(value: T) => ({ ok: true as const, value });
function guestClient() {
  if (process.env.CATALOG_MODE === "demo") throw new Error("Disabled");
  const { origin, key } = getConfig(process.env);
  return createClient(origin, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          cache: "no-store",
          redirect: "error",
          signal: init?.signal
            ? AbortSignal.any([init.signal, AbortSignal.timeout(8000)])
            : AbortSignal.timeout(8000),
        }),
    },
  });
}
async function checkoutClient() {
  // Keep owner credentials isolated. Never use a service-role key.
  if (process.env.CATALOG_MODE === "demo") throw new Error("Disabled");
  const session = await getCustomerSession();
  if (session.status === "customer")
    return { client: session.client, mode: "account" };
  if (session.status === "guest" || session.status === "disabled")
    return { client: guestClient(), mode: "guest" };
  throw new Error("Customer session unavailable");
}
export async function quoteCheckout(
  raw: unknown,
): Promise<TrialResult<TrialQuote>> {
  const lines = parseCart(raw);
  if (!lines?.length) return failure("Pilih produk terlebih dahulu.");
  try {
    const { data, error } = await guestClient().rpc("playblox_checkout_quote", {
      p_lines: lines,
    });
    if (error || !data)
      return failure(
        "Pilihan tidak tersedia, stok tidak cukup, atau metadata katalog belum siap.",
      );
    return success(data as TrialQuote);
  } catch {
    return failure("Katalog belum dapat diperiksa. Coba lagi.");
  }
}
export async function createCheckoutTrial(
  raw: unknown,
  expectedMode: unknown,
): Promise<TrialResult<Trial>> {
  const v = parseTrialInput(raw);
  if (!v)
    return failure(
      "Periksa username, nomor WhatsApp, email opsional, kode uji, dan konfirmasi.",
    );
  try {
    const { client, mode } = await checkoutClient();
    if (mode !== expectedMode)
      return failure(
        "Sesi akun berubah. Muat ulang checkout sebelum melanjutkan.",
      );
    const { data, error } = await client.rpc("playblox_checkout_create", {
      p_lines: v.lines,
      p_recipient: v.recipient,
      p_whatsapp: v.whatsapp,
      p_email: v.email,
      p_code: v.code,
      p_key: v.key,
    });
    if (error || !data)
      return failure(
        error?.code === "42501"
          ? "Kode uji salah, sesi ditutup, atau kuota uji telah habis."
          : "Draf belum dapat dibuat. Periksa harga dan ketersediaan lagi. Jika koneksi terputus, coba ulang tanpa mengubah data.",
      );
    return success(data as Trial);
  } catch {
    return failure("Checkout belum tersedia. Coba ulang tanpa mengubah data.");
  }
}
export async function trackCheckoutTrial(
  invoice: unknown,
  key: unknown,
): Promise<TrialResult<Trial>> {
  if (!validInvoice(invoice) || !(key === "" || validKey(key)))
    return failure("Periksa nomor invoice dan kunci tracking.");
  try {
    const { client } = await checkoutClient();
    const { data, error } = await client.rpc("playblox_checkout_track", {
      p_invoice: invoice,
      p_key: key || null,
    });
    if (error || !data)
      return failure("Draf tidak ditemukan atau Anda tidak memiliki akses.");
    return success(data as Trial);
  } catch {
    return failure("Draf tidak dapat diperiksa saat ini.");
  }
}
export async function checkoutHistory(): Promise<TrialResult<Trial[]>> {
  try {
    const s = await getCustomerSession();
    if (s.status !== "customer")
      return failure("Masuk kembali untuk membuka riwayat.");
    const { data, error } = await s.client.rpc("playblox_checkout_history");
    if (error || !Array.isArray(data))
      return failure("Riwayat belum dapat dimuat.");
    return success(data as Trial[]);
  } catch {
    return failure("Riwayat belum dapat dimuat.");
  }
}
export async function ownerCheckoutState(): Promise<TrialResult<OwnerTrials>> {
  try {
    const s = await getAdminSession();
    if (s.status !== "admin") return failure("Akses owner diperlukan.");
    const { data, error } = await s.client.rpc("playblox_checkout_owner");
    if (error || !data)
      return failure("Periksa migration checkout dan sesi owner.");
    return success(data as OwnerTrials);
  } catch {
    return failure("Data checkout belum dapat dimuat.");
  }
}
export async function ownerCheckoutGate(
  open: unknown,
): Promise<TrialResult<string | null>> {
  if (typeof open !== "boolean") return failure("Permintaan tidak valid.");
  try {
    const s = await getAdminSession();
    if (s.status !== "admin") return failure("Akses owner diperlukan.");
    const code = open ? randomBytes(32).toString("hex") : null;
    const { error } = await s.client.rpc("playblox_checkout_gate", {
      p_hash: code ? createHash("sha256").update(code).digest("hex") : null,
    });
    if (error) return failure("Pengaturan sesi belum tersimpan.");
    return success(code);
  } catch {
    return failure("Pengaturan sesi belum tersimpan.");
  }
}
export async function ownerPurgeTrials(): Promise<TrialResult<number>> {
  try {
    const s = await getAdminSession();
    if (s.status !== "admin") return failure("Akses owner diperlukan.");
    const { data, error } = await s.client.rpc("playblox_checkout_purge");
    if (error || typeof data !== "number")
      return failure("Pembersihan belum berhasil.");
    return success(data);
  } catch {
    return failure("Pembersihan belum berhasil.");
  }
}

export async function startPaymentSandbox(
  invoice: unknown,
  key: unknown,
): Promise<TrialResult<import("@/lib/payment-sandbox").SandboxPayment>> {
  if (!validInvoice(invoice) || !(key === "" || validKey(key)))
    return failure("Periksa akses invoice.");
  try {
    const { client } = await checkoutClient();
    const { data, error } = await client.rpc("playblox_payment_sandbox_start", {
      p_invoice: invoice,
      p_key: key || null,
    });
    if (error || !data)
      return failure(
        "Pembayaran uji tidak dapat dibuat. Pastikan draf aktif dan sesi uji belum ditutup.",
      );
    return success(data as import("@/lib/payment-sandbox").SandboxPayment);
  } catch {
    return failure("Sandbox belum dapat diakses.");
  }
}
