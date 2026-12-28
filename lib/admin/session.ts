import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient, adminCookieOptions, isAdminCookie } from "./client";

export async function serverAdminClient() {
  const jar = await cookies();
  return createAdminClient({
    getAll: () => jar.getAll().filter(({ name }) => isAdminCookie(name)),
    setAll: (changes) => {
      try {
        for (const { name, value, options } of changes)
          jar.set(name, value, options);
      } catch {
        // Server Components cannot write cookies; middleware handles refresh.
      }
    },
  });
}

// Clears only this app's admin cookies, including chunked tokens.
export async function clearAdminCookies() {
  const jar = await cookies();
  for (const { name } of jar
    .getAll()
    .filter(({ name }) => isAdminCookie(name))) {
    jar.set(name, "", { ...adminCookieOptions, maxAge: 0 });
  }
}

export const getAdminSession = cache(async () => {
  try {
    const jar = await cookies();
    if (!jar.getAll().some(({ name }) => isAdminCookie(name))) {
      return { status: "guest" as const };
    }
    const client = await serverAdminClient();
    const {
      data: { user },
      error,
    } = await client.auth.getUser();
    if (error || !user) return { status: "guest" as const };
    const result = await client.rpc("playblox_is_admin");
    if (result.error) return { status: "unavailable" as const };
    if (result.data !== true) return { status: "denied" as const };
    return { status: "admin" as const, user, client };
  } catch {
    return { status: "unavailable" as const };
  }
});

export async function requireAdmin() {
  const session = await getAdminSession();
  if (session.status !== "admin") redirect("/admin/login");
  return session;
}
