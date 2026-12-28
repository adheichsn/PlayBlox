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
