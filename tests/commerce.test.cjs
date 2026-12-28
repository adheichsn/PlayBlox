const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const modules = new Map();
function load(rel) {
  const file = path.resolve(__dirname, "..", rel);
  if (modules.has(file)) return modules.get(file).exports;
  const m = { exports: {} };
  modules.set(file, m);
  const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  new Function("module", "exports", "require", outputText)(
    m,
    m.exports,
    (id) =>
      id.startsWith(".")
        ? load(path.join(path.dirname(file), id + ".ts"))
        : require(id),
  );
  return m.exports;
}
const { quoteCart } = load("lib/server/cart-quote.ts");
const { getConfig } = load("lib/server/catalog-fetch.ts");
const { parseCart, parseIntent, sanitizePersisted, lineKey } = load(
  "lib/catalog-cart.ts",
);
const { resolveArt, projectHost } = load("lib/media.ts");
const config = getConfig({
  SUPABASE_URL: "https://testing.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_mock12345678",
});
const id = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const base = (n, fields) => ({
  id: id(n),
  sort_order: 0,
  is_published: true,
  ...fields,
});
const art = { art_source: "storage", art_path: "games/qa-v1.webp" };
const game = base(1, {
  slug: "qa-game",
  name: "QA Game",
  genre: "Adventure",
  description: "Test",
  featured_rank: 1,
  ...art,
});
const cat = base(2, {
  slug: "qa-cat",
  name: "QA Gamepass",
  kind: "game_item",
  storefront_group: "gamepass",
});
const rc = base(3, {
  slug: "qa-robux",
  name: "QA Robux",
  kind: "robux",
  storefront_group: "robux",
});
const method = base(4, {
  code: "qa-method",
  name: "QA Method",
  description: "Test",
  recipient_type: "username",
  sla_min_days: 5,
  sla_max_days: 8,
  custom_amount_enabled: true,
  custom_min_amount: 100,
  custom_max_amount: 1000,
  custom_step: 100,
  custom_unit_price_idr: 124,
});
const product = base(5, {
  slug: "qa-item",
  name: "QA Item",
  kind: "game_item",
  category_id: id(2),
  game_id: id(1),
  robux_method_id: null,
  robux_amount: null,
  description: "test",
  price_idr: 29999,
  availability: "available",
  ...art,
});
const sku = base(6, {
  ...product,
  id: id(6),
  slug: "qa-sku",
  name: "QA 100 Robux",
  kind: "robux",
  category_id: id(3),
  game_id: null,
  robux_method_id: id(4),
  robux_amount: 100,
  price_idr: 12001,
});
const populated = () => ({
  playblox_games: [{ ...game }],
  playblox_catalog_categories: [{ ...cat }, { ...rc }],
  playblox_robux_methods: [{ ...method }],
  playblox_products: [{ ...product }, { ...sku }],
});
const item = {
  kind: "product",
  productId: id(5),
  quantity: 2,
  seenPrice: 29000,
};
const fixed = {
  kind: "product",
  productId: id(6),
  quantity: 1,
  seenPrice: 12001,
};
const custom = {
  kind: "custom",
  methodId: id(4),
  amount: 200,
  quantity: 1,
  seenPrice: 24800,
};
function mock(data, override) {
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push(url);
    assert.equal(url.origin, config.origin);
    assert.equal(init.method, "GET");
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    assert.equal(init.headers.apikey, config.key);
    assert.equal(init.headers.Prefer, "count=exact");
    assert.equal(url.searchParams.get("is_published"), "eq.true");
    const table = url.pathname.split("/").at(-1);
    const ids = url.searchParams.get("id").slice(4, -1).split(",");
    const result = override?.(table);
    if (result) return result;
    const rows = data[table].filter(
      (r) => ids.includes(r.id) && r.is_published,
    );
    return new Response(JSON.stringify(rows), {
      headers: {
        "Content-Range": rows.length
          ? `0-${rows.length - 1}/${rows.length}`
          : "*/0",
      },
    });
  };
  return { fetcher, calls };
}
test("storage paths resolve only within the configured public bucket", () => {
  assert.equal(
    resolveArt(art, config.origin),
    config.origin + "/storage/v1/object/public/playblox-art/games/qa-v1.webp",
  );
  assert.equal(
    resolveArt(
      { art_source: "local", art_path: "/art/games/qa.webp" },
      config.origin,
    ),
    "/art/games/qa.webp",
  );
  for (const p of [
    "https://evil.test/a.png",
    "/games/a.png",
    "../../a.png",
    "games/%2e%2e/a.png",
    "games/a.svg",
    "games/a.png?x=1",
    "games/a.png#x",
    "games\\a.png",
    "games/a.exe",
    "games//a.webp",
  ])
    assert.equal(resolveArt({ ...art, art_path: p }, config.origin), "", p);
  assert.equal(resolveArt(art, "https://evil.test"), "");
  assert.equal(resolveArt(art, undefined), "");
  assert.equal(
    projectHost("https://testing.supabase.co"),
    "testing.supabase.co",
  );
});
test("validation strictly checks UUID, quantity, price, custom bounds, duplicates and length", () => {
  assert.deepEqual(parseCart([item, fixed, custom]), [item, fixed, custom]);
  for (const invalid of [
    null,
    {},
    [item, item],
    [{ ...item, quantity: 0 }],
    [{ ...item, quantity: 100 }],
    [{ ...item, quantity: 1.5 }],
    [{ ...item, seenPrice: 0 }],
    [{ ...item, seenPrice: 2147483648 }],
    [{ ...item, productId: "bad" }],
    [{ ...custom, amount: 1000001 }],
    Array(31).fill(item),
  ])
    assert.equal(parseCart(invalid), null);
  assert.deepEqual(
    parseIntent({ ...item, price: 1, name: "fake", recipient: "x" }),
    item,
  );
  assert.deepEqual(
    sanitizePersisted([null, item, item, { ...custom, amount: -1 }, fixed]),
    [item, fixed],
  );
});
test("fresh targeted reads compute genuine prices for game item, fixed and custom Robux", async () => {
  const { fetcher, calls } = mock(populated());
  const q = await quoteCart(config, [item, fixed, custom], fetcher);
  assert.equal(calls.length, 4);
  assert.equal(q.subtotal, 29999 * 2 + 12001 + 24800);
  assert.equal(q.lines[0].priceChanged, true);
  assert.equal(q.lines[0].subtotal, 59998);
  assert.equal(q.lines[1].priceChanged, false);
  assert.equal(q.lines[2].unitPrice, 24800);
  assert.equal(q.lines[0].key, lineKey(item));
  assert.ok(q.lines[0].art.includes("playblox-art"));
});
test("unpublished/missing parents, preview/unavailable products and invalid custom amount cannot quote", async () => {
  for (const modify of [
    (r) => (r.playblox_products[0].is_published = false),
    (r) => (r.playblox_products[0].availability = "preview"),
    (r) => (r.playblox_products[0].availability = "unavailable"),
    (r) => (r.playblox_games = []),
    (r) =>
      (r.playblox_catalog_categories = r.playblox_catalog_categories.slice(1)),
  ]) {
    const data = populated();
    modify(data);
    const q = await quoteCart(config, [item], mock(data).fetcher);
    assert.equal(q.subtotal, null);
    assert.equal(q.lines[0].status, "unavailable");
  }
  const data = populated();
  data.playblox_robux_methods = [];
  assert.equal(
    (await quoteCart(config, [fixed, custom], mock(data).fetcher)).subtotal,
    null,
  );
  assert.equal(
    (
      await quoteCart(
        config,
        [{ ...custom, amount: 150 }],
        mock(populated()).fetcher,
      )
    ).subtotal,
    null,
  );
});
test("quote sees price changes without storefront cache, empty cart performs no network call", async () => {
  const data = populated(),
    { fetcher, calls } = mock(data);
  const first = await quoteCart(config, [item], fetcher);
  data.playblox_products[0].price_idr = 31000;
  const second = await quoteCart(config, [item], fetcher);
  assert.equal(first.subtotal, 59998);
  assert.equal(second.subtotal, 62000);
  const n = calls.length;
  assert.equal((await quoteCart(config, [], fetcher)).subtotal, 0);
  assert.equal(calls.length, n);
});
test("transport error or malformed/truncated response fails closed", async () => {
  for (const override of [
    () => new Response("{}", { status: 503 }),
    () => new Response("[]", { headers: { "Content-Range": "*/2" } }),
    () => new Response("[{}]", { headers: { "Content-Range": "0-0/1" } }),
    () => new Response("[]"),
  ])
    await assert.rejects(
      quoteCart(config, [item], mock(populated(), override).fetcher),
    );
});

test("V1.3D.1 public cart quote denies fixed and custom Robux without affecting game items", async () => {
  const q = await quoteCart(
    config,
    [item, fixed, custom],
    mock(populated()).fetcher,
    true,
  );
  assert.equal(q.lines[0].status, "ready");
  assert.equal(q.lines[1].status, "unavailable");
  assert.equal(q.lines[2].status, "unavailable");
  assert.equal(q.subtotal, null);
});
