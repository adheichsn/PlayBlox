import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import {
  createCustomerClient,
  customerCookieOptions,
  isCustomerCookie,
  isCustomerSessionCookie,
} from "./client";
import { isCustomerAuthEnabled } from "./config";
import { parseCustomerContact } from "./input";

export async function serverCustomerClient() {
  const jar = await cookies();
  return createCustomerClient({
    getAll: () => jar.getAll().filter(({ name }) => isCustomerCookie(name)),
    setAll: (changes) => {
      try {
        for (const { name, value, options } of changes)
          jar.set(name, value, options);
      } catch {
        /* Middleware refreshes sessions when rendering a protected page. */
      }
    },
  });
}

export async function clearCustomerCookies() {
  const jar = await cookies();
  for (const { name } of jar
    .getAll()
    .filter(({ name }) => isCustomerCookie(name)))
    jar.set(name, "", { ...customerCookieOptions, maxAge: 0 });
}

// Navigation hint only. Avoid a network request for every public catalog page.
export async function hasCustomerSessionHint() {
  return (
    isCustomerAuthEnabled() &&
    (await cookies()).getAll().some(({ name }) => isCustomerSessionCookie(name))
  );
}

export const getCustomerSession = cache(async () => {
  if (!isCustomerAuthEnabled()) return { status: "disabled" as const };
  try {
    if (!(await hasCustomerSessionHint())) return { status: "guest" as const };
    const client = await serverCustomerClient();
    const {
      data: { user },
      error,
    } = await client.auth.getUser();
    if (error || !user) return { status: "guest" as const };
    if (!user.email || !user.email_confirmed_at || user.is_anonymous)
      return { status: "denied" as const };
    const result = await client.rpc("playblox_customer_profile");
    if (result.error)
      return {
        status:
          result.error.code === "42501"
            ? ("denied" as const)
            : ("unavailable" as const),
      };
    const profile = parseCustomerContact(result.data);
    if (!profile) return { status: "unavailable" as const };
    return { status: "customer" as const, user, profile, client };
  } catch {
    return { status: "unavailable" as const };
  }
});
