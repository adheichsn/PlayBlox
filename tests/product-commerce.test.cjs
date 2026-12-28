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
test("product quote enforces current limited stock and price, with no reservation", async () => {
  const data = populated();
  const p = data.playblox_products[0];
  p.stock_quantity = 2;
  p.compare_at_price_idr = 35000;
  p.is_featured = true;
  const first = await quoteCart(config, [item], mock(data).fetcher);
  assert.equal(first.lines[0].status, "ready");
  assert.equal(first.lines[0].unitPrice, p.price_idr);
  const tooMany = await quoteCart(
    config,
    [{ ...item, quantity: 3 }],
    mock(data).fetcher,
  );
  assert.equal(tooMany.lines[0].status, "unavailable");
  assert.match(tooMany.lines[0].reason, /stok/i);
  p.stock_quantity = 0;
  const soldOut = await quoteCart(config, [item], mock(data).fetcher);
  assert.equal(soldOut.lines[0].status, "unavailable");
  assert.match(soldOut.lines[0].reason, /habis/i);
  p.stock_quantity = null;
  assert.equal(
    (await quoteCart(config, [{ ...item, quantity: 99 }], mock(data).fetcher))
      .lines[0].status,
    "ready",
  );
  assert.equal(
    (await quoteCart(config, [fixed], mock(data).fetcher)).lines[0].status,
    "ready",
  );
});
test("new product row fields are mapped, invalid metadata rejected", async () => {
  const { mapCatalog } = load("lib/catalog-view.ts");
  const { validate } = load("lib/server/catalog-fetch.ts");
  const data = {
    ...populated(),
    playblox_homepage_banners: [],
    playblox_announcements: [],
  };
  Object.assign(data.playblox_products[0], {
    stock_quantity: 0,
    compare_at_price_idr: 35000,
    is_featured: true,
  });
  const v = mapCatalog(data).products[0];
  assert.equal(v.stockQuantity, 0);
  assert.equal(v.featured, true);
  assert.equal(v.compareAtPrice, 35000);
  assert.equal(v.availability, "unavailable");
  for (const fields of [
    { stock_quantity: -1 },
    { stock_quantity: "4" },
    { compare_at_price_idr: 1000 },
    { is_featured: "yes" },
  ])
    assert.throws(() =>
      validate("playblox_products", { ...product, ...fields }),
    );
  validate("playblox_products", product); // old payloads remain compatible
});
