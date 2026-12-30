const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
const load = (rel) => {
  const file = path.resolve(root, rel);
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const m = { exports: {} };
  new Function("module", "exports", "require", code)(m, m.exports, (name) =>
    name.startsWith(".")
      ? load(path.join(path.dirname(file), name + ".ts"))
      : require(name),
  );
  return m.exports;
};
const { findCatalogMatches, cleanQuery, searchType, searchHref, SEARCH_LIMIT } =
  load("lib/storefront-search.ts");
const catalog = {
  state: "ready",
  mode: "supabase",
  games: [
    {
      slug: "fish-it",
      name: "Fish It!",
      tag: "Fishing",
      art: "/art/fish.webp",
    },
    { slug: "forge", name: "The Forge", tag: "Adventure", art: "" },
  ],
  products: [
    {
      id: "game-item-1",
      name: "Double XP",
      gameName: "Fish It!",
      category: "Gamepass",
      categorySlug: "gamepass",
      art: "",
      price: 12500,
      availability: "available",
    },
    {
      id: "game-item-2",
      name: "XP",
      gameName: "The Forge",
      category: "Item",
      categorySlug: "item",
      art: "",
      price: 25000,
      availability: "unavailable",
    },
  ],
  methods: [
    { code: "username", recipientType: "username", name: "Via Username" },
    { code: "voucher", recipientType: "voucher", name: "Voucher" },
  ],
  skus: [
    {
      id: "rbx-1",
      method: "username",
      name: "1.000 Robux",
      amount: 1000,
      categorySlug: "robux",
      availability: "available",
      price: 125000,
      art: "",
    },
    {
      id: "rbx-2",
      method: "voucher",
      name: "2.000 Robux",
      amount: 2000,
      availability: "available",
      price: 240000,
      art: "",
    },
    {
      id: "rbx-3",
      method: "username",
      name: "100 Robux",
      amount: 100,
      availability: "unavailable",
      price: 12500,
      art: "",
    },
  ],
};
test("global search matches multiword queries, exact names first, product and game metadata", () => {
  assert.deepEqual(
    findCatalogMatches(catalog, "fish it").map((r) => r.key),
    ["game:fish-it", "product:game-item-1"],
  );
  assert.equal(findCatalogMatches(catalog, "XP")[0].key, "product:game-item-2");
  assert.equal(
    findCatalogMatches(catalog, "  fish double  ")[0].key,
    "product:game-item-1",
  );
  assert.equal(
    findCatalogMatches(catalog, "GAMEPASS")[0].href,
    "/products/game-item-1",
  );
});
test("Robux search only includes SKUs shown by the currently supported direct username route", () => {
  const results = findCatalogMatches(catalog, "robux");
  assert.deepEqual(
    results.map((r) => r.key),
    ["robux:method:username", "robux:rbx-1"],
  );
  assert.equal(
    findCatalogMatches({ ...catalog, skus: [] }, "robux")[0].href,
    "/robux",
  );
  assert.equal(results[0].href, "/robux");
  assert.equal(findCatalogMatches(catalog, "1000")[0].key, "robux:rbx-1");
  assert.equal(findCatalogMatches(catalog, "1.000 robux")[0].price, 125000);
  assert.deepEqual(
    findCatalogMatches({ ...catalog, mode: "demo" }, "robux"),
    [],
  );
});
test("empty/unavailable input fails closed, URLs encoded and filter bounded", () => {
  assert.deepEqual(
    findCatalogMatches({ ...catalog, state: "unavailable" }, "fish"),
    [],
  );
  assert.deepEqual(findCatalogMatches(catalog, "   "), []);
  assert.deepEqual(findCatalogMatches(catalog, "!!!"), []);
  assert.equal(cleanQuery("x".repeat(200)).length, SEARCH_LIMIT);
  assert.equal(cleanQuery(["fish"]), "");
  assert.equal(searchType("bad"), "all");
  const url = new URL(
    searchHref("a & b / ç", "product", 2),
    "https://example.test",
  );
  assert.equal(url.pathname, "/search");
  assert.equal(url.searchParams.get("q"), "a & b / ç");
  assert.equal(url.searchParams.get("type"), "product");
  assert.equal(url.searchParams.get("page"), "2");
});
test("shared storefront shell preserves homepage and a single chrome; native dialog and keyboard search present", () => {
  const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
  const layout = read("app/(storefront)/layout.tsx");
  assert.equal((layout.match(/<Header\b/g) || []).length, 1);
  assert.equal((layout.match(/<MobileNav\b/g) || []).length, 1);
  assert.equal((layout.match(/<Footer\b/g) || []).length, 1);
  assert.match(layout, /storefront-shell/);
  assert.match(read("components/shell.tsx"), /showModal\(\)/);
  assert.match(read("components/storefront-search.tsx"), /ArrowDown/);
  assert.match(read("components/storefront-search.tsx"), /searchHref\(term\)/);
  assert.match(read("app/(storefront)/page.tsx"), /world-band world-hero/);
  assert.match(read("app/(storefront)/page.tsx"), /world-band world-products/);
  assert.match(read("app/(storefront)/search/page.tsx"), /SEARCH_PAGE_SIZE/);
});

test("unified header shares its theme surface and has no horizontal row divider", () => {
  const css = fs.readFileSync(
    path.join(root, "app/styles/storefront-chrome.css"),
    "utf8",
  );
  const sheet = require("postcss").parse(css);
  const rule = (selector) =>
    sheet.nodes.find(
      (node) => node.type === "rule" && node.selector === selector,
    );
  const value = (selector, property) =>
    rule(selector)?.nodes.find(
      (node) => node.type === "decl" && node.prop === property,
    )?.value;
  assert.equal(
    value(".storefront-shell .pb-header", "background"),
    "var(--surface)",
  );
  assert.equal(value(".pb-header .header-sub", "background"), "var(--surface)");
  assert.equal(value(".storefront-shell .pb-header", "border"), "0");
  assert.equal(value(".pb-header .header-sub", "border"), "0");
  assert.equal(value(".pb-header .announce", "border"), "0");
  assert.doesNotMatch(css, /--pb-chrome-navy\b/);
  assert.equal(
    value(".pb-header .sub-inner > nav > a::after", "transform"),
    "scaleX(0)",
  );
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});
