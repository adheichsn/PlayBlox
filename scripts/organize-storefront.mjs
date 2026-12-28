// Move storefront routes into a route group without changing their public URLs.
// Safe to rerun, and refuses to overwrite any existing destination.
import { existsSync, mkdirSync, renameSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const root = fileURLToPath(new URL("../app/", import.meta.url));
const group = join(root, "(storefront)");
const entries = [
  "page.tsx",
  "games",
  "products",
  "robux",
  "cart",
  "checkout",
  "track",
  "login",
  "register",
  "help",
  "template.tsx",
  "loading.tsx",
  "error.tsx",
];
const moves = [];
for (const entry of entries) {
  const from = join(root, entry),
    to = join(group, entry);
  const source = existsSync(from),
    target = existsSync(to);
  if (source === target) {
    console.error(
      `Layout setup stopped: ${source ? "both paths exist" : "both paths missing"}: ${entry}. Resolve manually; nothing was overwritten.`,
    );
    process.exit(1);
  }
  if (source) moves.push([from, to]);
}
if (existsSync(group) && !statSync(group).isDirectory())
  throw new Error("Invalid storefront group");
mkdirSync(group, { recursive: true });
for (const [from, to] of moves) renameSync(from, to);
console.log(
  `PLAYBLOX layout ready. ${moves.length} storefront entries moved; URLs unchanged.`,
);
