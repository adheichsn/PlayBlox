import {
  createServerClient,
  type CookieOptions,
  type CookieMethodsServer,
} from "@supabase/ssr";
import { getConfig } from "@/lib/server/catalog-fetch";

export const ADMIN_COOKIE = "playblox-admin-auth-v1";
export const adminCookieOptions: CookieOptions = {
  path: "/admin",
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
};
export const isAdminCookie = (name: string) =>
  name === ADMIN_COOKIE || name.startsWith(ADMIN_COOKIE + ".");

// Only used by server actions/components and middleware; never shared across requests.
export function createAdminClient(cookies: CookieMethodsServer) {
  const { origin, key } = getConfig(process.env);
  return createServerClient(origin, key, {
    cookieOptions: { name: ADMIN_COOKIE, ...adminCookieOptions },
    cookies: { ...cookies, encode: "tokens-only" },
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
