const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const postcss = require("postcss");
const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const page = read("app/(storefront)/robux/page.tsx");
const view = read("components/robux-preview.tsx");
const css = read("app/(storefront)/robux/robux.css");

test("Robux hero is full bleed with a lightweight local WebP; forms stay contained", () => {
  const asset = fs.readFileSync(
    path.join(root, "public/art/sections/robux-hero.webp"),
  );
  assert.equal(asset.subarray(8, 12).toString(), "WEBP");
  assert.ok(asset.length < 180 * 1024);
  assert.match(css, /url\("\/art\/sections\/robux-hero\.webp"\)/);
  assert.doesNotMatch(page, /className="wrap inner-page"/);
  assert.match(view, /className="wrap rb-hero-inner"/);
  assert.match(view, /className="wrap rb-content"/);
  assert.match(css, /\.rb-panel\s*\{[^}]*background: var\(--surface\)/);
  const sheet = postcss.parse(css);
  assert.equal(
    sheet.nodes.filter((n) => n.type === "rule" && n.selector === ".rb-hero")
      .length,
    1,
  );
});

test("catalog and public stock remain server-backed, with truthful inactive delivery and activity", () => {
  assert.match(page, /getCatalog\(\)/);
  assert.match(page, /readRobuxStatus\(\)/);
  assert.match(page, /catalog\.mode === "supabase"/);
  assert.match(page, /catalog\.methods\.find\(directMethod\)/);
  assert.match(page, /s\.availability !== "unavailable"/);
  assert.match(view, /status \? formatRobux\(status\.stock\) : "—"/);
  assert.match(view, /Robux terkirim[\s\S]*?<strong>Belum aktif<\/strong>/);
  assert.match(view, /Pesanan selesai[\s\S]*?<strong>Belum aktif<\/strong>/);
  assert.match(view, /Belum ada transaksi asli/);
  assert.match(view, /Data checkout uji coba tidak ditampilkan/);
  assert.doesNotMatch(
    view,
    /service_role|payment_sandbox_owner|playblox_private/,
  );
});

test("profile lookup remains cookie-free via public route and protects against stale responses", () => {
  assert.match(view, /fetch\("\/api\/roblox\/profile"/);
  assert.match(view, /JSON\.stringify\(\{ username: name \}\)/);
  assert.match(view, /abort\.current\?\.abort\(\)/);
  assert.match(view, /if \(id !== seq\.current\) return/);
  assert.match(view, /if \(loading \|\| maintenance\) return/);
  assert.match(view, /<ProfilePending \/>/);
  assert.match(view, /aria-invalid=\{Boolean\(error\)\}/);
  assert.match(view, /role="alert"/);
  assert.match(
    view,
    /Profil ditemukan tidak menjamin akun dapat menerima Robux/,
  );
});

test("checkout remains a verified stock-gated draft link with price and intent; no PII in query", () => {
  const guard = view.match(/const canPreview = Boolean\(([\s\S]*?)\);/)?.[1];
  assert.ok(guard);
  for (const expression of [
    "profile",
    "price !== null",
    "!maintenance",
    "!unavailable",
    "status.stock >= nominal",
    "(custom ? method : sku)",
  ])
    assert.ok(guard.includes(expression), expression);
  assert.match(view, /quoteCustom\(method, customAmount\)/);
  const href = view.match(/const checkoutHref =([\s\S]*?);/)?.[1];
  assert.ok(href.includes('pathname: "/checkout"'));
  assert.ok(href.includes("method: method.id, amount: customAmount, price"));
  assert.ok(href.includes("product: sku?.id, price"));
  assert.doesNotMatch(href, /username|whatsapp|email|recipient/i);
  assert.match(view, /canPreview \? \(/);
  assert.match(view, /WhatsApp wajib, email opsional/);
});

test("responsive sticky summary, reduced-motion, accessible selection and FAQ", () => {
  assert.match(css, /top: calc\(var\(--pb-header-height, 134px\) \+ 16px\)/);
  assert.match(css, /max-width: 900px/);
  assert.match(css, /max-width: 640px/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /\[data-motion="off"\]::after/);
  assert.match(view, /aria-pressed=\{selected\}/);
  assert.match(view, /aria-expanded=\{custom\}/);
  assert.match(view, /aria-live="polite"/);
  assert.match(view, /<details key=\{faq.question\}>/);
});
