import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  rm,
  copyFile,
  stat,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import ts from "typescript";
const root = fileURLToPath(new URL("../", import.meta.url));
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
test("layout setup moves 13 entries, preserves bytes, reruns safely; refuses collisions without moving", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "playblox-layout-"));
  try {
    await mkdir(path.join(dir, "scripts"));
    await mkdir(path.join(dir, "app", "(storefront)"), { recursive: true });
    const script = path.join(dir, "scripts", "organize-storefront.mjs");
    await copyFile(
      path.join(root, "scripts", "organize-storefront.mjs"),
      script,
    );
    for (const entry of entries) {
      const file = path.join(dir, "app", entry);
      if (!entry.includes(".")) {
        await mkdir(file);
        await writeFile(path.join(file, "page.tsx"), entry);
      } else await writeFile(file, entry);
    }
    const conflict = path.join(dir, "app", "(storefront)", "error.tsx");
    await writeFile(conflict, "existing");
    assert.throws(() =>
      execFileSync(process.execPath, [script], { stdio: "pipe" }),
    );
    assert.equal(
      await readFile(path.join(dir, "app", "page.tsx"), "utf8"),
      "page.tsx",
    );
    assert.equal(await readFile(conflict, "utf8"), "existing");
    await rm(conflict);
    assert.match(
      execFileSync(process.execPath, [script], { encoding: "utf8" }),
      /13 storefront entries moved/,
    );
    for (const entry of entries) {
      const dest = path.join(dir, "app", "(storefront)", entry);
      assert.equal(
        await readFile(
          entry.includes(".") ? dest : path.join(dest, "page.tsx"),
          "utf8",
        ),
        entry,
      );
      await assert.rejects(stat(path.join(dir, "app", entry)));
    }
    assert.match(
      execFileSync(process.execPath, [script], { encoding: "utf8" }),
      /0 storefront entries moved/,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("overview parser fails closed on missing, negative, or contradictory data", async () => {
  const code = await readFile(path.join(root, "lib/admin/overview.ts"), "utf8");
  const { outputText } = ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const module = { exports: {} };
  new Function("module", "exports", outputText)(module, module.exports);
  const { overviewKeys, parseOverview } = module.exports;
  const valid = Object.fromEntries(
    overviewKeys.map((k) => [k, { total: 2, published: 1 }]),
  );
  assert.deepEqual(parseOverview(valid), valid);
  for (const invalid of [
    null,
    {},
    { ...valid, games: null },
    { ...valid, games: { total: 1, published: 2 } },
    { ...valid, games: { total: "1", published: 0 } },
    { ...valid, games: { total: -1, published: 0 } },
  ])
    assert.equal(parseOverview(invalid), null);
});

test("root layout owns document only; storefront chrome is mounted exactly once by the storefront group", async () => {
  async function inspect(relative) {
    const source = ts.createSourceFile(
      relative,
      await readFile(path.join(root, relative), "utf8"),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const tags = [];
    const imports = [];
    function visit(node) {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        tags.push(node.tagName.getText(source));
      }
      if (
        ts.isImportDeclaration(node) &&
        ts.isStringLiteral(node.moduleSpecifier)
      ) {
        imports.push(node.moduleSpecifier.text);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
    return { tags, imports };
  }

  const document = await inspect("app/layout.tsx");
  const storefront = await inspect("app/(storefront)/layout.tsx");
  const admin = await inspect("app/admin/layout.tsx");
  for (const tag of ["html", "body"]) {
    assert.equal(document.tags.filter((name) => name === tag).length, 1);
    assert.ok(!storefront.tags.includes(tag));
    assert.ok(!admin.tags.includes(tag));
  }
  for (const tag of ["Providers", "Header", "Footer", "MobileNav", "main"]) {
    assert.ok(
      !document.tags.includes(tag),
      `Root layout must not render ${tag}`,
    );
    assert.equal(storefront.tags.filter((name) => name === tag).length, 1);
    assert.ok(!admin.tags.includes(tag));
  }
  for (const module of [
    "@/components/providers",
    "@/components/shell",
    "@/lib/server/catalog",
  ]) {
    assert.ok(
      !document.imports.includes(module),
      `Root layout must not import ${module}`,
    );
    assert.ok(!admin.imports.includes(module));
  }
  assert.equal(admin.tags.filter((name) => name === "AdminTheme").length, 1);
});
