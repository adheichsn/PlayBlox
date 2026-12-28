import {
  lookupRobloxProfile,
  validUsername,
} from "@/lib/server/roblox-profile";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const response = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
// Bounded process-local protection, not a distributed rate limiter.
let windowStart = 0,
  requests = 0,
  active = 0;
export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site")
    return response({ error: "forbidden" }, 403);
  if (
    !/^application\/json(?:\s*;|$)/i.test(
      request.headers.get("content-type") ?? "",
    )
  )
    return response({ error: "invalid_body" }, 415);
  let body: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) return response({ error: "invalid_body" }, 400);
    const parts: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 512) {
          await reader.cancel();
          return response({ error: "invalid_body" }, 413);
        }
        parts.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    body = JSON.parse(Buffer.concat(parts).toString("utf8"));
  } catch {
    return response({ error: "invalid_body" }, 400);
  }
  if (
    !body ||
    typeof body !== "object" ||
    !validUsername((body as { username?: unknown }).username)
  )
    return response({ error: "invalid_username" }, 400);
  const now = Date.now();
  if (now - windowStart >= 60000) {
    windowStart = now;
    requests = 0;
  }
  if (requests >= 60 || active >= 5)
    return response({ error: "rate_limit" }, 429);
  requests++;
  active++;
  try {
    const profile = await lookupRobloxProfile(
      (body as { username: string }).username,
    );
    return profile
      ? response({ profile })
      : response({ error: "not_found" }, 404);
  } catch {
    return response({ error: "unavailable" }, 503);
  } finally {
    active--;
  }
}
