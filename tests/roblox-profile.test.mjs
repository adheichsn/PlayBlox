import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
const src = fs.readFileSync(
  new URL("../lib/server/roblox-profile.ts", import.meta.url),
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
const { lookupRobloxProfile, validUsername } = mod.exports;
const json = (x, status = 200) => new Response(JSON.stringify(x), { status });
test("Roblox exact lookup is cookie-free and avatar uses only Roblox CDN", async () => {
  let calls = 0;
  const p = await lookupRobloxProfile("Example_user", async (url, init) => {
    calls++;
    assert.equal(init.redirect, "error");
    assert.equal(init.cache, "no-store");
    if (calls === 1) {
      assert.equal(url, "https://users.roblox.com/v1/usernames/users");
      assert.deepEqual(JSON.parse(init.body), {
        usernames: ["Example_user"],
        excludeBannedUsers: false,
      });
      assert.deepEqual(init.headers, { "Content-Type": "application/json" });
      return json({
        data: [{ id: 42, name: "Example_User", displayName: "Example" }],
      });
    }
    assert.equal(url.hostname, "thumbnails.roblox.com");
    assert.equal(url.searchParams.get("userIds"), "42");
    return json({
      data: [
        {
          targetId: 42,
          state: "Completed",
          imageUrl: "https://tr.rbxcdn.com/avatar.png",
        },
      ],
    });
  });
  assert.deepEqual(p, {
    id: 42,
    username: "Example_User",
    displayName: "Example",
    avatar: "https://tr.rbxcdn.com/avatar.png",
  });
});
test("Exact username, invalid inputs, missing avatar and failed upstream", async () => {
  assert.equal(validUsername("A /B"), false);
  assert.equal(validUsername("a".repeat(21)), false);
  await assert.rejects(
    lookupRobloxProfile("bad user", () => {
      throw new Error("must not call");
    }),
    /INVALID_USERNAME/,
  );
  assert.equal(
    await lookupRobloxProfile("SomeUser", async () =>
      json({ data: [{ id: 1, name: "Different", displayName: "SomeUser" }] }),
    ),
    null,
  );
  await assert.rejects(
    lookupRobloxProfile("SomeUser", async () => json({}, 429)),
    /LOOKUP_UNAVAILABLE/,
  );
  for (const imageUrl of [
    "http://tr.rbxcdn.com/avatar",
    "https://rbxcdn.com.evil.example/avatar",
    "https://evil.example/avatar",
  ]) {
    let n = 0;
    const p = await lookupRobloxProfile("SomeUser", async () =>
      ++n === 1
        ? json({ data: [{ id: 42, name: "SomeUser", displayName: "Other" }] })
        : json({ data: [{ targetId: 42, state: "Completed", imageUrl }] }),
    );
    assert.equal(p.avatar, null);
  }
});
