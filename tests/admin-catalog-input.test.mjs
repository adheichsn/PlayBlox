import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import { createRequire } from "node:module";
import sharp from "sharp";
const req = createRequire(import.meta.url);
const cache = new Map();
function load(path) {
  if (cache.has(path)) return cache.get(path);
  const text = fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(text, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const module = { exports: {} };
  cache.set(path, module.exports);
  new Function("module", "exports", "require", outputText)(
    module,
    module.exports,
    (id) =>
      id === "./catalog-input" ? load("lib/admin/catalog-input.ts") : req(id),
  );
  cache.set(path, module.exports);
  return module.exports;
}
const x = load("lib/admin/catalog-input.ts");
const create = (fields) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const game = {
  name: "  Fish Café! ",
  slug: "",
  genre: "Adventure",
  description: "QA only",
  sort_order: "0",
  featured_rank: "",
  status: "draft",
};
test("slug, draft defaults, featured rank and category kind validation", () => {
  assert.equal(x.slugify("  Fish Café!  "), "fish-cafe");
  assert.deepEqual(x.parseCatalogInput("games", create(game)).values, {
    name: "Fish Café!",
    slug: "fish-cafe",
    genre: "Adventure",
    description: "QA only",
    sort_order: 0,
    featured_rank: null,
    is_published: false,
  });
  assert.equal(
    x.parseCatalogInput(
      "games",
      create({ ...game, featured_rank: "0", status: "published" }),
    ).values.featured_rank,
    0,
  );
  for (const values of [
    { slug: "../bad" },
    { sort_order: "-1" },
    { sort_order: "1.5" },
    { status: "true" },
    { featured_rank: "1e3" },
    { description: "" },
    { id: "bogus", updated_at: "now" },
  ])
    assert.throws(
      () => x.parseCatalogInput("games", create({ ...game, ...values })),
      x.InputError,
    );
  for (const group of ["gamepass", "items", "robux"])
    assert.equal(
      x.parseCatalogInput(
        "categories",
        create({
          name: "QA",
          slug: "qa",
          status: "published",
          sort_order: "1",
          group,
        }),
      ).values.kind,
      group === "robux" ? "robux" : "game_item",
    );
  assert.throws(
    () =>
      x.parseCatalogInput(
        "categories",
        create({
          name: "QA",
          slug: "qa",
          status: "published",
          sort_order: "1",
          group: "unknown",
        }),
      ),
    x.InputError,
  );
  assert.throws(() => x.parseIdentity(create({}), true), x.InputError);
});
test("filter parsing, stable link, safe error mapping", () => {
  assert.deepEqual(
    x.parseListFilter("games", {
      q: " x ",
      status: "draft",
      group: "items",
      page: "2",
    }),
    { q: "x", status: "draft", group: "all", page: 2 },
  );
  assert.equal(
    x.listHref(
      "categories",
      { q: "a & b", status: "published", group: "robux", page: 1 },
      2,
    ),
    "/admin/categories?q=a+%26+b&status=published&group=robux&page=2",
  );
  assert.equal(x.parseListFilter("categories", { page: "-2" }).page, 1);
  assert.match(x.mutationError({ code: "23503" }).message, /relasi/);
  assert.match(
    x.mutationError({ code: "23505", message: "featured_rank" }).message,
    /featured/,
  );
});
test("artwork is decoded, bounded to 1600px, re-encoded WebP, unique path; invalid inputs rejected", async () => {
  const { normalizeArtwork } = load("lib/admin/artwork.ts");
  const original = await sharp({
    create: { width: 1900, height: 900, channels: 3, background: "blue" },
  })
    .png()
    .toBuffer();
  const f = new File([original], "test.png", { type: "image/png" });
  const result = await normalizeArtwork(f),
    meta = await sharp(result.buffer).metadata();
  assert.equal(meta.format, "webp");
  assert.equal(meta.width, 1600);
  assert.ok(meta.height <= 1600);
  assert.match(result.path, /^games\/[0-9a-f-]{36}\.webp$/);
  assert.notEqual(result.path, (await normalizeArtwork(f)).path);
  for (const file of [
    new File(["bad"], "fake.png", { type: "image/png" }),
    new File(["<svg/>"], "x.svg", { type: "image/svg+xml" }),
    new File([new Uint8Array(x.UPLOAD_MAX_BYTES + 1)], "huge.png", {
      type: "image/png",
    }),
  ])
    await assert.rejects(normalizeArtwork(file), x.InputError);
});

test("separate admin/storefront module copies share cache invalidation and reject stale in-flight repopulation", async () => {
  const source = fs.readFileSync(
    new URL("../lib/server/catalog.ts", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const before = globalThis.__playbloxCatalogCacheV1,
    originalMode = process.env.CATALOG_MODE;
  delete globalThis.__playbloxCatalogCacheV1;
  process.env.CATALOG_MODE = "supabase";
  let calls = 0,
    current = 0,
    release,
    hold = false;
  function bundle() {
    const module = { exports: {} };
    const deps = {
      "server-only": {},
      react: { cache: (fn) => fn },
      "next/server": { connection: async () => {} },
      "../catalog": { games: [], products: [] },
      "../banners": { banners: [] },
      "../announcements": { announcements: [] },
      "../catalog-view": { emptyCatalog: (mode, state) => ({ mode, state }) },
      "./catalog-fetch": {
        getConfig: () => ({
          origin: "https://testing.supabase.co",
          key: "fake",
        }),
        fetchCatalog: async () => {
          calls++;
          const version = current;
          if (hold)
            await new Promise((r) => {
              release = r;
            });
          return { version };
        },
      },
    };
    new Function("module", "exports", "require", outputText)(
      module,
      module.exports,
      (id) => deps[id],
    );
    return module.exports;
  }
  try {
    const storefront = bundle(),
      admin = bundle();
    assert.deepEqual(await storefront.getCatalog(), { version: 0 });
    current = 1;
    assert.deepEqual(await storefront.getCatalog(), { version: 0 });
    admin.invalidateCatalogCache();
    assert.deepEqual(await storefront.getCatalog(), { version: 1 });
    admin.invalidateCatalogCache();
    hold = true;
    current = 2;
    const old = storefront.getCatalog();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(typeof release, "function");
    current = 3;
    hold = false;
    admin.invalidateCatalogCache();
    assert.deepEqual(await storefront.getCatalog(), { version: 3 });
    release();
    assert.deepEqual(await old, { version: 2 });
    assert.deepEqual(await storefront.getCatalog(), { version: 3 });
    assert.equal(calls, 4);
  } finally {
    if (before === undefined) delete globalThis.__playbloxCatalogCacheV1;
    else globalThis.__playbloxCatalogCacheV1 = before;
    if (originalMode === undefined) delete process.env.CATALOG_MODE;
    else process.env.CATALOG_MODE = originalMode;
  }
});
