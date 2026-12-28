"use server";
import { redirect } from "next/navigation";
import { serverAdminClient, clearAdminCookies } from "@/lib/admin/session";

export type LoginState = { error: string | null };

export async function loginAdmin(
  _previous: LoginState,
  form: FormData,
): Promise<LoginState> {
  const email = form.get("email"),
    password = form.get("password");
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    !password ||
    password.length > 1024
  ) {
    return { error: "Masukkan email dan kata sandi yang valid." };
  }
  let authorized = false;
  try {
    const client = await serverAdminClient();
    const result = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (!result.error && result.data.session && result.data.user) {
      const check = await client.rpc("playblox_is_admin");
      authorized = !check.error && check.data === true;
      if (!authorized) await client.auth.signOut({ scope: "local" });
    }
  } catch {
    // No backend details, credentials, or account existence in UI/logs.
  }
  if (!authorized) {
    await clearAdminCookies();
    return {
      error:
        "Tidak dapat masuk. Periksa kredensial dan akses admin, lalu coba lagi.",
    };
  }
  redirect("/admin");
}

export async function logoutAdmin() {
  try {
    const client = await serverAdminClient();
    await client.auth.signOut({ scope: "local" });
  } catch {
    // Always remove local access even when the remote service is unavailable.
  } finally {
    await clearAdminCookies();
  }
  redirect("/admin/login");
}
