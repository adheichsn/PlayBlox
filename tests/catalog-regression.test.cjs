// Restores the catalog test referenced by package.json in the supplied baseline.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function loadTS(relative) {
  const source = fs.readFileSync(path.join(__dirname, "..", relative), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  });
  const mod = { exports: {} };
  new Function("module", "exports", outputText)(mod, mod.exports);
  return mod.exports;
}

const { games, products, cartArt, robuxPackages, robuxPrice } =
  loadTS("lib/catalog.ts");
const { banners } = loadTS("lib/banners.ts");
const { announcements } = loadTS("lib/announcements.ts");

test("game and product identifiers are unique and relations resolve", () => {
  const slugs = new Set(games.map((g) => g.slug));
  assert.equal(slugs.size, games.length);
  assert.equal(new Set(products.map((p) => p.id)).size, products.length);
  assert.ok(products.every((p) => slugs.has(p.game) && p.price > 0));
  assert.equal(products.filter((p) => p.game === "fish-it").length, 12);
});

test("artwork paths and persisted-cart artwork resolve", () => {
  for (const game of games) assert.ok(game.art.startsWith("/art/games/"));
  for (const product of products) {
    assert.ok(product.art.startsWith(`/art/gamepass/${product.game}/`));
    assert.equal(
      cartArt({ id: product.id + "@example", art: "/old.webp" }),
      product.art,
    );
  }
  assert.equal(
    cartArt({ id: "robux-100", art: "/old.webp" }),
    "/art/robux/robux.webp",
  );
});

test("existing Robux price methods retain their values", () => {
  assert.ok(robuxPackages.includes(100));
  assert.equal(robuxPrice(100, "username"), 13500);
  assert.equal(robuxPrice(100, "hemat"), 12500);
  assert.equal(robuxPrice(100, "voucher"), 15000);
});

test("promotion links and content are valid for existing routes", () => {
  const active = banners.filter((b) => b.enabled);
  assert.ok(active.length >= 2);
  assert.equal(new Set(active.map((b) => b.id)).size, active.length);
  for (const banner of active) {
    assert.ok(
      banner.href === "/robux" ||
        games.some((g) => banner.href === "/games/" + g.slug),
    );
    assert.ok(banner.art.startsWith("/art/banners/"));
  }
  assert.ok(announcements.length >= 2);
  assert.equal(new Set(announcements).size, announcements.length);
  assert.ok(announcements.every((text) => text.length > 0));
});
