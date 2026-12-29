import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, isAdminCookie } from "@/lib/admin/client";
import {
  createCustomerClient,
  isCustomerCookie,
  isCustomerSessionCookie,
} from "@/lib/customer/client";
import { isCustomerAuthEnabled } from "@/lib/customer/config";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const outgoing = new Map<
    string,
    {
      name: string;
      value: string;
      options: import("@supabase/ssr").CookieOptions;
    }
  >();
  const authHeaders = new Headers();
  // Each namespace is refreshed independently, and only on session-aware routes.
  const admin =
    request.nextUrl.pathname === "/admin" ||
    request.nextUrl.pathname.startsWith("/admin/");
  const matches = admin ? isAdminCookie : isCustomerCookie;
  const hasSession = admin ? isAdminCookie : isCustomerSessionCookie;
  const createClient = admin ? createAdminClient : createCustomerClient;
  // Login without an existing session needs no middleware Auth request.
  if (
    (admin || isCustomerAuthEnabled()) &&
    request.cookies.getAll().some(({ name }) => hasSession(name))
  ) {
    try {
      const client = createClient({
        getAll: () =>
          request.cookies.getAll().filter(({ name }) => matches(name)),
        setAll: (changes, headers) => {
          for (const item of changes) {
            request.cookies.set(item.name, item.value);
            outgoing.set(item.name, item);
          }
          for (const [key, value] of Object.entries(headers))
            authHeaders.set(key, value);
          response = NextResponse.next({ request });
        },
      });
      // Refresh cookies before rendering. Authorization is independently
      // checked in the protected route, never by middleware alone.
      await client.auth.getUser();
    } catch {
      // Protected pages fail closed even if Auth or configuration is unavailable.
    }
  }
  for (const { name, value, options } of outgoing.values())
    response.cookies.set(name, value, options);
  authHeaders.forEach((value, key) => response.headers.set(key, value));
  response.headers.set(
    "Cache-Control",
    "private, no-store, max-age=0, must-revalidate",
  );
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/account/:path*",
    "/login",
    "/register",
    "/checkout",
    "/track",
  ],
  runtime: "nodejs",
};
