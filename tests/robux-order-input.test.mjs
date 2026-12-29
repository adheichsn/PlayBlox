import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
const src = fs.readFileSync(
  new URL("../lib/robux-orders.ts", import.meta.url),
  "utf8",
);
const mod = { exports: {} };
new Function(
  "module",
  "exports",
  ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText,
)(mod, mod.exports);
const {
  parseOrderMutation,
  parseOrderFilter,
  parseOrderSnapshot,
  customEstimate,
} = mod.exports;
const id = "11111111-aaaa-4aaa-aaaa-111111111111";
test("order filters and mutations validate strict bounded shapes, never accept financial or recipient fields", () => {
  assert.deepEqual(
    parseOrderFilter({ status: "all", query: "PBX-T-ABC", page: 1 }),
    { status: "all", query: "PBX-T-ABC", page: 1 },
  );
  for (const f of [
    null,
    { status: "anything", query: "", page: 1 },
    { status: "all", query: "%", page: 1 },
    { status: "all", query: "", page: 0 },
    { status: "all", query: "", page: 100001 },
  ])
    assert.throws(() => parseOrderFilter(f));
  const fixed = {
    action: "create",
    requestId: id,
    scenario: "guest",
    packageId: id,
    customAmount: null,
  };
  assert.deepEqual(
    parseOrderMutation({
      ...fixed,
      price: 1,
      recipient: "realUser",
      payment: "paid",
    }),
    fixed,
  );
  for (const m of [
    { ...fixed, requestId: "invalid" },
    { ...fixed, customAmount: 5 },
    { ...fixed, packageId: null, customAmount: 0 },
    { ...fixed, packageId: null, customAmount: 1000001 },
    { ...fixed, scenario: "real_customer" },
    { action: "transition", id, version: 1, next: "send" },
    { action: "transition", id, version: 0, next: "cancel" },
    { action: "threshold", threshold: -1 },
  ])
    assert.throws(() => parseOrderMutation(m));
  assert.deepEqual(parseOrderMutation({ action: "threshold", threshold: 0 }), {
    action: "threshold",
    threshold: 0,
  });
});
test("custom price and order snapshot fail closed", () => {
  const custom = { min: 50, max: 1000, step: 50, rate: 125 };
  assert.equal(customEstimate(500, custom), 62500);
  assert.equal(customEstimate(501, custom), null);
  assert.equal(
    customEstimate(1000000, { ...custom, max: 1000000, rate: 2147483647 }),
    null,
  );
  const snapshot = {
    mode: "simulation",
    now: "2026-12-29T00:00:00Z",
    page: 1,
    filtered_count: 0,
    stock: 1000,
    reserved: 200,
    available: 800,
    threshold: 500,
    maintenance: false,
    total: 1,
    completed: 0,
    simulated_amount: 0,
    pending_expiry: 0,
    waiting: 1,
    processing: 0,
    orders: [],
    packages: [],
    custom,
  };
  assert.deepEqual(parseOrderSnapshot(snapshot), snapshot);
  for (const bad of [
    { ...snapshot, mode: "live" },
    { ...snapshot, available: 999 },
    { ...snapshot, stock: -10 },
    { ...snapshot, custom: { min: 0, max: 10, step: 0, rate: 10 } },
    { ...snapshot, orders: [{}] },
  ])
    assert.throws(() => parseOrderSnapshot(bad));
});
