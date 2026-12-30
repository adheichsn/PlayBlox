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
  assert.match(home, /HomeProductRail products=\{products\} mode=\{mode\}/);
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
