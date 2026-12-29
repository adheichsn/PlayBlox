"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isCustomerAuthEnabled } from "@/lib/customer/config";
import {
  serverCustomerClient,
  clearCustomerCookies,
  getCustomerSession,
} from "@/lib/customer/session";
import {
  normalizeEmail,
  normalizeOtp,
  normalizeWhatsApp,
  parseCustomerContact,
  parseCheckoutContact,
} from "@/lib/customer/input";

type Result = { ok: boolean; message: string };
const unavailable = "Layanan akun belum aktif atau belum dapat dihubungi.";
const otpFailure =
  "Kode tidak valid atau sudah kedaluwarsa. Periksa email dan coba lagi.";

// Supabase enforces email OTP expiration and rate limits, including auth API calls.
// Never reveal whether a submitted email is registered. No auth tokens in result.
export async function requestCustomerCode(form: FormData): Promise<Result> {
  if (!isCustomerAuthEnabled()) return { ok: false, message: unavailable };
  const email = normalizeEmail(form.get("email")),
    mode = form.get("mode");
  if (!email || (mode !== "login" && mode !== "register"))
    return { ok: false, message: "Masukkan email yang valid." };
  try {
    const client = await serverCustomerClient();
    // passwordless; login never creates a new account.
    const { error } = await client.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: mode === "register" },
    });
    if (
      error &&
      (error.status === 429 ||
        error.code === "over_email_send_rate_limit" ||
        error.code === "over_request_rate_limit")
    )
      return {
        ok: false,
        message:
          "Terlalu banyak permintaan. Tunggu sebentar sebelum mencoba lagi.",
      };
    // Unknown address and successful send show the same response.
    return {
      ok: true,
      message:
        "Jika permintaan dapat diproses, kode akan tiba melalui email. Periksa inbox dan spam.",
    };
  } catch {
    return { ok: false, message: unavailable };
  }
}

export async function verifyCustomerCode(form: FormData): Promise<Result> {
  if (!isCustomerAuthEnabled()) return { ok: false, message: unavailable };
  const email = normalizeEmail(form.get("email")),
    token = normalizeOtp(form.get("code"));
  if (!email || !token) return { ok: false, message: otpFailure };
  let authenticated = false;
  try {
    const client = await serverCustomerClient();
    const { data, error } = await client.auth.verifyOtp({
      email,
      token,
      type: "email",
    });
    if (
      !error &&
      data.session &&
      data.user?.email &&
      data.user.email_confirmed_at &&
      !data.user.is_anonymous
    ) {
      const check = await client.rpc("playblox_customer_profile");
      authenticated = !check.error && !!parseCustomerContact(check.data);
    }
    if (!authenticated && data.session)
      await client.auth.signOut({ scope: "local" });
  } catch {
    /* Never return backend secrets or identity details. */
  }
  if (!authenticated) {
    await clearCustomerCookies();
    return { ok: false, message: otpFailure };
  }
  revalidatePath("/", "layout");
  redirect(form.get("destination") === "checkout" ? "/checkout" : "/account");
}

export async function logoutCustomer() {
  try {
    if (isCustomerAuthEnabled()) {
      const client = await serverCustomerClient();
      await client.auth.signOut({ scope: "local" });
    }
  } catch {
    /* Remove local session even if network failed. */
  } finally {
    await clearCustomerCookies();
  }
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function saveCustomerContact(form: FormData): Promise<Result> {
  const session = await getCustomerSession();
  if (session.status !== "customer")
    return { ok: false, message: "Masuk kembali dengan akun customer." };
  const raw = form.get("whatsapp");
  const phone = normalizeWhatsApp(raw);
  if (typeof raw !== "string" || (raw.trim() !== "" && !phone))
    return {
      ok: false,
      message: "Masukkan nomor WhatsApp Indonesia yang valid (08 atau +62).",
    };
  try {
    const result = await session.client.rpc("playblox_save_customer_contact", {
      p_whatsapp: phone,
    });
    if (result.error || !parseCustomerContact(result.data))
      return { ok: false, message: "Kontak belum dapat disimpan. Coba lagi." };
    revalidatePath("/account");
    revalidatePath("/checkout");
    return {
      ok: true,
      message: phone ? "Nomor WhatsApp disimpan." : "Nomor WhatsApp dihapus.",
    };
  } catch {
    return { ok: false, message: "Kontak belum dapat disimpan. Coba lagi." };
  }
}

// Stateless checkout preview: check format only. No INSERT, reservation, payment, or invoice.
export async function checkContactPreview(form: FormData): Promise<Result> {
  const parsed = parseCheckoutContact(form.get("whatsapp"), form.get("email"));
  if (!parsed.ok)
    return {
      ok: false,
      message:
        parsed.field === "whatsapp"
          ? "Nomor WhatsApp aktif wajib diisi dengan format nomor Indonesia."
          : "Email opsional harus menggunakan format yang valid.",
    };
  return {
    ok: true,
    message:
      "Format kontak valid. Tidak ada pesanan, pembayaran, atau kontak yang disimpan dari pratinjau ini.",
  };
}
