const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const home = fs.readFileSync(
  path.join(root, "app/(storefront)/page.tsx"),
  "utf8",
);
const widgets = fs.readFileSync(
  path.join(root, "components/home-worlds.tsx"),
  "utf8",
);
const css = fs.readFileSync(
  path.join(root, "app/styles/world-home.css"),
  "utf8",
);

test("three local WebP backgrounds exist and total asset size stays under 500 KiB", () => {
  let bytes = 0;
  for (const name of ["hero", "products", "worlds"]) {
    const data = fs.readFileSync(
      path.join(root, "public/art/sections", name + ".webp"),
    );
    assert.equal(data.subarray(8, 12).toString(), "WEBP");
    bytes += data.length;
    assert.ok(home.includes("/art/sections/" + name + ".webp"));
  }
  assert.ok(bytes < 500 * 1024);
});
test("homepage retains API-backed catalog and handles unavailable/empty states", () => {
  assert.match(home, /await getCatalog\(\)/);
  assert.match(home, /state === "unavailable"/);
  assert.match(home, /HomeProductRail products=\{highlights\} mode=\{mode\}/);
  assert.match(home, /HomeProductCatalog products=\{products\} mode=\{mode\}/);
  assert.match(home, /HomeGameWorlds games=\{ordered\.slice/);
  assert.match(home, /Promotions slides=\{banners\}/);
  assert.match(widgets, /Belum ada produk/);
  assert.match(widgets, /Belum ada game/);
});
test("interactive cards retain existing product commerce and accessible movement controls", () => {
  assert.match(widgets, /ProductCard product=\{p\} mode=\{mode\}/);
  assert.match(widgets, /useCarouselRotation\(api, 4800\)/);
  assert.match(widgets, /aria-label="Produk sebelumnya"/);
  assert.match(widgets, /aria-label="Game berikutnya"/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /max-width: 600px/);
});

test("wallpaper is reserved for hero, contained Robux banner and featured product section", () => {
  const gameSection = home.match(
    /<section\s+className="wrap world-content world-games"[\s\S]*?<\/section>/,
  )?.[0];
  assert.ok(gameSection);
  assert.doesNotMatch(gameSection, /<Scene|world-band/);
  assert.match(home, /className="world-band world-hero"/);
  assert.match(home, /className="world-band world-robux-banner"/);
  assert.match(home, /className="world-band world-products"/);
  assert.match(css, /world-products:not\(:has\(\.world-rail-shell\)\)/);
});

test("adaptive games and fully dynamic catalogue filters preserve published data", () => {
  assert.match(widgets, /games.length <= 4 \? 1 : 2/);
  assert.match(widgets, /const PAGE_SIZE = 12/);
  assert.match(widgets, /const shown = list.slice\(0, limit\)/);
  assert.match(widgets, /setLimit\(\(?v\)?\s*=>\s*v \+ PAGE_SIZE\)/);
  assert.match(widgets, /categorySlug === categoryFilter/);
  assert.match(widgets, /p.game === gameFilter/);
  assert.match(home, /products.filter\(\(?p\)?\s*=>\s*p.featured\)/);
  assert.match(home, /methods.slice\(0, 3\)/);
});
