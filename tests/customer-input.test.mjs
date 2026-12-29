import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
const load = (rel) => {
  const m = { exports: {} };
  new Function(
    "module",
    "exports",
    ts.transpileModule(
      fs.readFileSync(new URL("../" + rel, import.meta.url), "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
  )(m, m.exports);
  return m.exports;
};
const {
  normalizeEmail,
  normalizeOtp,
  normalizeWhatsApp,
  parseCheckoutContact,
  parseCustomerContact,
} = load("lib/customer/input.ts");
const { isCustomerAuthEnabled } = load("lib/customer/config.ts");
test("WhatsApp canonical normalization supports ID local and international formats", () => {
  for (const v of [
    "081234567890",
    "6281234567890",
    "+6281234567890",
    "0812 3456-7890",
    "+62 (812) 3456-7890",
  ])
    assert.equal(normalizeWhatsApp(v), "+6281234567890");
  for (const v of [
    null,
    {},
    123,
    "",
    "0812",
    "+628012345678",
    "+447123456789",
    "081234567890123456",
    "08123456789x",
    "081234567890\n",
    "+62081234567890",
    " +62+81234567890",
    "081234567890\t",
  ])
    assert.equal(normalizeWhatsApp(v), null);
});
test("guest contact requires WhatsApp, email is optional and no account identity accepted", () => {
  assert.deepEqual(parseCheckoutContact("081234567890", ""), {
    ok: true,
    whatsapp: "+6281234567890",
    email: null,
  });
  assert.deepEqual(
    parseCheckoutContact("+6281234567890", " Customer@Example.Test "),
    { ok: true, whatsapp: "+6281234567890", email: "customer@example.test" },
  );
  assert.deepEqual(parseCheckoutContact("", "person@example.test"), {
    ok: false,
    field: "whatsapp",
  });
  for (const invalid of ["bad-email", "foo@bar", "x\ny@example.test", null, {}])
    assert.deepEqual(parseCheckoutContact("081234567890", invalid), {
      ok: false,
      field: "email",
    });
  assert.equal(normalizeEmail("x".repeat(255) + "@test.example"), null);
});
test("email OTP strict six digits; profile response rejects malformed or noncanonical data", () => {
  assert.equal(normalizeOtp(" 012345 "), "012345");
  for (const v of ["12345", "1234567", "abcxyz", 123456, null, "12 3456"])
    assert.equal(normalizeOtp(v), null);
  assert.deepEqual(parseCustomerContact({ whatsapp: null }), {
    whatsapp: null,
  });
  assert.deepEqual(parseCustomerContact({ whatsapp: "+6281234567890" }), {
    whatsapp: "+6281234567890",
  });
  for (const v of [{}, { whatsapp: "081234567890" }, { whatsapp: 1 }, null, []])
    assert.equal(parseCustomerContact(v), null);
});
test("customer auth is opt-in and demo cannot enable real auth", () => {
  assert.equal(
    isCustomerAuthEnabled({
      CATALOG_MODE: "supabase",
      CUSTOMER_AUTH_ENABLED: "true",
    }),
    true,
  );
  for (const v of [
    {},
    { CUSTOMER_AUTH_ENABLED: "false" },
    { CUSTOMER_AUTH_ENABLED: "TRUE" },
    { CATALOG_MODE: "demo", CUSTOMER_AUTH_ENABLED: "true" },
  ])
    assert.equal(isCustomerAuthEnabled(v), false);
});
