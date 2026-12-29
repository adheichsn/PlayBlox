import {
  createServerClient,
  type CookieMethodsServer,
  type CookieOptions,
} from "@supabase/ssr";
import { getConfig } from "@/lib/server/catalog-fetch";

export const CUSTOMER_COOKIE = "playblox-customer-auth-v1";
export const customerCookieOptions: CookieOptions = {
  path: "/",
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
};
export const isCustomerSessionCookie = (name: string) =>
  name === CUSTOMER_COOKIE || name.startsWith(CUSTOMER_COOKIE + ".");
export const isCustomerCookie = (name: string) =>
  isCustomerSessionCookie(name) || name.startsWith(CUSTOMER_COOKIE + "-");

// Separate cookie namespace; neither admin nor customer access is inferred from a cookie.
export function createCustomerClient(cookies: CookieMethodsServer) {
  const { origin, key } = getConfig(process.env);
  return createServerClient(origin, key, {
    cookieOptions: { name: CUSTOMER_COOKIE, ...customerCookieOptions },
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
