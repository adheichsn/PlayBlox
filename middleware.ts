import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, isAdminCookie } from "@/lib/admin/client";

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
  // Login without an existing session needs no middleware Auth request.
  if (request.cookies.getAll().some(({ name }) => isAdminCookie(name))) {
    try {
      const client = createAdminClient({
        getAll: () =>
          request.cookies.getAll().filter(({ name }) => isAdminCookie(name)),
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

export const config = { matcher: ["/admin/:path*"], runtime: "nodejs" };
