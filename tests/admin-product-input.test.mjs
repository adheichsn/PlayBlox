import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";
import sharp from "sharp";
const req = createRequire(import.meta.url),
  modules = new Map();
function load(rel) {
  const absolute = path.resolve(process.cwd(), rel);
  if (modules.has(absolute)) return modules.get(absolute).exports;
  const m = { exports: {} };
  modules.set(absolute, m);
  const { outputText } = ts.transpileModule(fs.readFileSync(absolute, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  new Function("module", "exports", "require", outputText)(
    m,
    m.exports,
    (id) =>
      id.startsWith(".")
        ? load(path.resolve(path.dirname(absolute), id + ".ts"))
        : req(id),
  );
  return m.exports;
}
const x = load("lib/admin/product-input.ts"),
  a = load("lib/admin/catalog-input.ts");
const fields = {
  name: " Fish Café ",
  slug: "",
  description: "QA",
  game_id: "11111111-1111-4111-8111-111111111111",
  category_id: "22222222-2222-4222-8222-222222222222",
  price_idr: "10000",
  compare_at_price_idr: "15000",
  stock_mode: "limited",
  stock_quantity: "5",
  availability: "available",
  status: "draft",
  sort_order: "0",
  is_featured: "on",
};
function form(extra = {}) {
  const f = new FormData();
  for (const [k, v] of Object.entries({ ...fields, ...extra })) f.set(k, v);
  return f;
}
test("product input validates exact integer prices, stock, relations, order and status", () => {
  const v = x.parseProductInput(form()).values;
  assert.deepEqual(v, {
    name: "Fish Café",
    slug: "fish-cafe",
    description: "QA",
    game_id: fields.game_id,
    category_id: fields.category_id,
    price_idr: 10000,
    compare_at_price_idr: 15000,
    stock_quantity: 5,
    availability: "available",
    is_published: false,
    is_featured: true,
    sort_order: 0,
  });
  assert.equal(
    x.parseProductInput(
      form({ stock_mode: "unlimited", stock_quantity: "bad" }),
    ).values.stock_quantity,
    null,
  );
  assert.equal(
    x.parseProductInput(form({ stock_quantity: "0" })).values.stock_quantity,
    0,
  );
  for (const extra of [
    { price_idr: "0" },
    { price_idr: "10.5" },
    { price_idr: "2147483648" },
    { compare_at_price_idr: "10000" },
    { stock_quantity: "-1" },
    { stock_quantity: "" },
    { stock_mode: "bad" },
    { slug: "../bad" },
    { game_id: "bad" },
    { category_id: "bad" },
    { availability: "bad" },
    { status: "bad" },
    { sort_order: "1e3" },
    { id: "bad" },
  ])
    assert.throws(() => x.parseProductInput(form(extra)), a.InputError);
  assert.equal(
    x.parseProductInput(form({ kind: "robux", robux_amount: "100" })).values
      .kind,
    undefined,
  );
});
test("filter parsing and sold-out status", () => {
  const f = x.parseProductFilter({
    q: "  fish  ",
    game: fields.game_id,
    category: "bad",
    sort: "price-desc",
    status: "draft",
    page: "2",
  });
  assert.equal(f.q, "fish");
  assert.equal(f.category, "");
  assert.equal(f.page, 2);
  assert.match(x.productHref(f, 2), /sort=price-desc&page=2$/);
  assert.equal(
    x.productState({ availability: "available", stock_quantity: 0 }),
    "Habis",
  );
  assert.equal(
    x.productState({ availability: "available", stock_quantity: null }),
    "Tersedia",
  );
  assert.equal(
    x.productState({ availability: "unavailable", stock_quantity: 5 }),
    "Nonaktif",
  );
});
test("product artwork re-encoded to WebP in product-only namespace", async () => {
  const raster = await sharp({
    create: { width: 1700, height: 1000, channels: 3, background: "#3366cc" },
  })
    .png()
    .toBuffer();
  const { buffer, path: objectPath } = await load(
    "lib/admin/artwork.ts",
  ).normalizeArtwork(
    new File([raster], "qa.png", { type: "image/png" }),
    "products",
  );
  assert.match(objectPath, /^products\/[a-f0-9-]{36}\.webp$/);
  const metadata = await sharp(buffer).metadata();
  assert.equal(metadata.format, "webp");
  assert.equal(metadata.width, 1600);
  await assert.rejects(
    load("lib/admin/artwork.ts").normalizeArtwork(
      new File(["not a raster"], "qa.png", { type: "image/png" }),
      "products",
    ),
    a.InputError,
  );
});
