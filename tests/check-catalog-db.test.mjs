import test from "node:test";
import assert from "node:assert/strict";
import {
  checkCatalogDb,
  getCatalogConfig,
  tables,
} from "../scripts/check-catalog-db.mjs";

const env = {
  SUPABASE_URL: "https://exampleproject.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fake_test_key_do_not_use",
};
test("reject missing config, wrong host, userinfo, paths, and elevated keys", () => {
  assert.throws(() => getCatalogConfig({}), /Isi/);
  for (const url of [
    "http://example.supabase.co",
    "https://example.com",
    "https://user:pass@example.supabase.co",
    "https://x.supabase.co/rest/v1",
    "https://x.supabase.co:8080",
    "https://x.supabase.co?x=1",
  ]) {
    assert.throws(
      () => getCatalogConfig({ ...env, SUPABASE_URL: url }),
      /Project URL/,
    );
  }
  assert.throws(
    () =>
      getCatalogConfig({
        ...env,
        SUPABASE_PUBLISHABLE_KEY: "sb_secret_not_for_public",
      }),
    /publishable key/,
  );
  assert.throws(
    () =>
      getCatalogConfig({
        ...env,
        SUPABASE_PUBLISHABLE_KEY: "eyJ_service_role_JWT",
      }),
    /publishable key/,
  );
});

test("read-only probe uses exactly six allowlisted tables and reports zero rows", async () => {
  const requests = [];
  const result = await checkCatalogDb(env, async (url, init) => {
    requests.push({ url, init });
    assert.equal(url.origin, "https://exampleproject.supabase.co");
    assert.equal(url.searchParams.get("select"), "id");
    assert.equal(url.searchParams.get("limit"), "1");
    assert.equal(init.method, "GET");
    assert.equal(init.redirect, "error");
    assert.equal(init.headers.apikey, env.SUPABASE_PUBLISHABLE_KEY);
    assert.equal(init.headers.Prefer, "count=exact");
    return new Response("[]", {
      status: 200,
      headers: { "Content-Range": "*/0" },
    });
  });
  assert.equal(requests.length, 6);
  assert.deepEqual(
    requests.map((r) => r.url.pathname.split("/").at(-1)),
    tables,
  );
  assert.ok(result.every((r) => r.ok && r.publicCount === 0));
});

test("network failure, missing count and HTTP errors fail closed without leaking response", async () => {
  let index = 0;
  const rows = await checkCatalogDb(env, async () => {
    switch (index++) {
      case 0:
        throw Error("private raw response");
      case 1:
        return new Response("private body", { status: 401 });
      case 2:
        return new Response("[]", { status: 200 });
      default:
        return new Response("[{}]", {
          status: 206,
          headers: { "Content-Range": "0-0/12" },
        });
    }
  });
  assert.equal(rows[0].status, "NETWORK_OR_TIMEOUT");
  assert.equal(rows[1].status, "HTTP 401");
  assert.equal(rows[2].status, "COUNT_UNAVAILABLE");
  assert.ok(!JSON.stringify(rows).includes("private"));
  assert.equal(rows[3].publicCount, 12);
});
