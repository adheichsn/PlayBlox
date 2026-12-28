import { parseCart } from "@/lib/catalog-cart";
import { getConfig } from "@/lib/server/catalog-fetch";
import { quoteCart } from "@/lib/server/cart-quote";
import { getCatalogMode } from "@/lib/server/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_BODY = 16_384;
const reply = (payload: unknown, status = 200) =>
  Response.json(payload, {
    status,
    headers: {
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });

async function readLimited(request: Request): Promise<unknown> {
  const len = request.headers.get("content-length");
  if (len && (!/^\d+$/.test(len) || Number(len) > MAX_BODY))
    throw new Error("too_large");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("bad_body");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY) {
        await reader.cancel();
        throw new Error("too_large");
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  if (getCatalogMode() !== "supabase")
    return reply({ error: "not_available" }, 404);
  if (request.headers.get("sec-fetch-site") === "cross-site")
    return reply({ error: "forbidden" }, 403);
  if (
    !/^application\/json(?:\s*;|$)/i.test(
      request.headers.get("content-type") ?? "",
    )
  )
    return reply({ error: "invalid_cart" }, 415);
  let raw;
  try {
    raw = await readLimited(request);
  } catch (e) {
    return reply(
      { error: "invalid_cart" },
      e instanceof Error && e.message === "too_large" ? 413 : 400,
    );
  }
  const lines = parseCart(
    raw && typeof raw === "object"
      ? (raw as Record<string, unknown>).lines
      : null,
  );
  if (!lines) return reply({ error: "invalid_cart" }, 400);
  if (!lines.length)
    return reply({
      lines: [],
      subtotal: 0,
      checkedAt: new Date().toISOString(),
    });
  try {
    return reply(await quoteCart(getConfig(process.env), lines, fetch, true));
  } catch {
    console.warn("[PLAYBLOX] Fresh cart validation unavailable.");
    return reply({ error: "validation_unavailable" }, 503);
  }
}
