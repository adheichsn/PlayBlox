// Read-only Supabase connectivity probe. No writes and no elevated keys.
// Run through npm run check:db after creating .env.local.
import { pathToFileURL } from "node:url";

export const tables = [
  "playblox_games",
  "playblox_catalog_categories",
  "playblox_robux_methods",
  "playblox_products",
  "playblox_homepage_banners",
  "playblox_announcements",
];

export function getCatalogConfig(env = process.env) {
  const rawUrl = (env.SUPABASE_URL ?? "").trim();
  const key = (env.SUPABASE_PUBLISHABLE_KEY ?? "").trim();
  if (!rawUrl || !key)
    throw new Error(
      "Isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY di .env.local.",
    );
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("SUPABASE_URL tidak valid.");
  }
  // Restrict to the standard hosted Supabase project domain.
  // Do not send even a publishable key to an unrelated host or redirect.
  if (
    url.protocol !== "https:" ||
    !/^[a-z0-9]{1,63}\.supabase\.co$/.test(url.hostname) ||
    url.port ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "Gunakan Project URL HTTPS standar Supabase (https://<project-ref>.supabase.co).",
    );
  }
  if (!/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(key)) {
    throw new Error(
      "Gunakan publishable key sb_publishable_...; jangan gunakan secret/service_role atau JWT lama.",
    );
  }
  return { origin: url.origin, key };
}

export async function checkCatalogDb(env = process.env, fetcher = fetch) {
  const { origin, key } = getCatalogConfig(env);
  return Promise.all(
    tables.map(async (table) => {
      try {
        const url = new URL(`/rest/v1/${table}`, origin);
        url.searchParams.set("select", "id");
        url.searchParams.set("limit", "1");
        const response = await fetcher(url, {
          method: "GET",
          redirect: "error",
          signal: AbortSignal.timeout(5000),
          headers: {
            apikey: key,
            Accept: "application/json",
            Prefer: "count=exact",
          },
        });
        if (!response.ok) {
          return { table, ok: false, status: `HTTP ${response.status}` };
        }
        const countMatch = /\/(\d+)$/.exec(
          response.headers.get("content-range") ?? "",
        );
        const publicCount = countMatch ? Number(countMatch[1]) : NaN;
        if (!Number.isSafeInteger(publicCount) || publicCount < 0) {
          return { table, ok: false, status: "COUNT_UNAVAILABLE" };
        }
        return { table, ok: true, publicCount };
      } catch {
        // Avoid returning upstream body, credentials, or arbitrary error text.
        return { table, ok: false, status: "NETWORK_OR_TIMEOUT" };
      }
    }),
  );
}

async function main() {
  try {
    const results = await checkCatalogDb();
    for (const row of results) {
      console.log(
        `${row.ok ? "OK" : "FAIL"}  ${row.table}  ${row.ok ? `${row.publicCount} public row(s)` : row.status}`,
      );
    }
    if (results.some((r) => !r.ok)) {
      console.error(
        "Periksa Project URL, publishable key, schema migration, Data API dan RLS.",
      );
      process.exitCode = 1;
    } else {
      console.log(
        "6 tabel dapat dibaca melalui public Data API. Gunakan verify_foundation.sql untuk memastikan draft juga kosong dan privilege aman.",
      );
    }
  } catch (error) {
    // getCatalogConfig throws only controlled messages.
    console.error(
      error instanceof Error ? error.message : "Konfigurasi tidak valid.",
    );
    process.exitCode = 1;
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await main();
}
