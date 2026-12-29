import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const owner = "11111111-1111-4111-8111-111111111111",
  a = "22222222-2222-4222-8222-222222222222",
  b = "33333333-3333-4333-8333-333333333333",
  unverified = "44444444-4444-4444-8444-444444444444",
  anonymous = "55555555-5555-4555-8555-555555555555";
const load = (n) =>
  fs.readFile(new URL("../supabase/" + n, import.meta.url), "utf8");
test("Checkout draf: gate, price, isolation, idempotency and inventory", async () => {
  const db = new PGlite(),
    exec = (q) => db.exec(q),
    query = (q, p) => db.query(q, p);
  const fail = (q, c) => assert.rejects(query(q), (e) => e.code === c);
  const role = async (name, uid = "") => {
    await exec("reset role; set role " + name);
    await query("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
  };
  const rpc = async (name, params = []) =>
    (
      await query(
        "select public." +
          name +
          "(" +
          params.map((_, i) => "$" + (i + 1)).join(",") +
          ") v",
        params,
      )
    ).rows[0].v;
  try {
    await exec(`
    create role anon nologin; create role authenticated nologin;
    grant usage on schema public to anon,authenticated;
    alter default privileges in schema public grant all on tables to anon,authenticated;
    create schema auth;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to anon,authenticated;
    insert into auth.users values
    ('${owner}','owner@example.test',now(),false),
    ('${a}','a@example.test',now(),false),
    ('${b}','b@example.test',now(),false),
    ('${unverified}','unverified@example.test',null,false),
    ('${anonymous}','anon@example.test',now(),true);
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id int primary key,bucket_id text,name text,unique(bucket_id,name));
    alter table storage.buckets enable row level security;
    alter table storage.objects enable row level security;
    grant usage on schema storage to anon,authenticated;
    grant select,insert,update,delete on all tables in schema storage to anon,authenticated;
    insert into storage.buckets values ('playblox-art','playblox-art',true,5242880,array['image/webp','image/png','image/jpeg','image/avif','image/gif']);
  `);
    for (const file of (
      await fs.readdir(new URL("../supabase/migrations/", import.meta.url))
    ).sort())
      await exec(await load("migrations/" + file));
    await query(
      "insert into playblox_private.admin_owner(user_id) values($1)",
      [owner],
    );
    const audit = (await query(await load("verify/verify_checkout_trial.sql")))
      .rows[0];
    for (const [name, ok] of Object.entries(audit))
      assert.equal(ok, true, name);
    const game = "66666666-6666-4666-8666-666666666666";
    const category = "77777777-7777-4777-8777-777777777777";
    const robuxCategory = "88888888-8888-4888-8888-888888888888";
    const method = "99999999-9999-4999-8999-999999999999";
    const product = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const packageId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    await exec(`
      insert into public.playblox_games(id,slug,name,genre,description,is_published) values('${game}','qa-game','QA Game','Test','QA only',true);
      insert into public.playblox_catalog_categories(id,slug,name,kind,storefront_group,is_published) values
        ('${category}','qa-gamepass','QA Gamepass','game_item','gamepass',true),
        ('${robuxCategory}','qa-robux','QA Robux','robux','robux',true);
      insert into public.playblox_robux_methods(id,code,name,description,recipient_type,custom_amount_enabled,custom_min_amount,custom_max_amount,custom_step,custom_unit_price_idr,is_published)
      values('${method}','username','Username','QA only','username',true,100,1000,100,125,true);
      insert into public.playblox_products(id,slug,kind,category_id,game_id,name,description,price_idr,is_published,availability,stock_quantity)
      values('${product}','qa-item','game_item','${category}','${game}','QA Item','QA only',10000,true,'available',3);
      insert into public.playblox_products(id,slug,kind,category_id,robux_method_id,robux_amount,name,description,price_idr,is_published,availability)
      values('${packageId}','qa-package','robux','${robuxCategory}','${method}',500,'QA 500 Robux','QA only',62500,true,'preview');
      insert into playblox_private.robux_preview_state(singleton,stock) values(true,1000);
    `);
    const code = "a".repeat(64),
      key = "b".repeat(64),
      key2 = "c".repeat(64),
      key3 = "d".repeat(64);
    const { createHash } = await import("node:crypto");
    const hash = createHash("sha256").update(code).digest("hex");
    const line = {
      kind: "product",
      productId: product,
      quantity: 2,
      seenPrice: 10000,
    };
    const fixed = {
      kind: "product",
      productId: packageId,
      quantity: 1,
      seenPrice: 62500,
    };
    const custom = {
      kind: "custom",
      methodId: method,
      amount: 200,
      quantity: 1,
      seenPrice: 25000,
    };
    const quote = (l) => rpc("playblox_checkout_quote", [JSON.stringify(l)]);
    const create = (
      l,
      k = key,
      c = code,
      phone = "+6281200000000",
      email = null,
    ) =>
      rpc("playblox_checkout_create", [
        JSON.stringify(l),
        "TEST_user",
        phone,
        email,
        c,
        k,
      ]);
    const rejects = (fn, c) => assert.rejects(fn, (e) => e.code === c);
    const track = (id, k = null) => rpc("playblox_checkout_track", [id, k]);
    const ownerState = () => rpc("playblox_checkout_owner");
    const history = () => rpc("playblox_checkout_history");
    await role("anon");
    assert.equal((await quote([line])).total_idr, 20000);
    assert.equal((await quote([fixed])).total_idr, 62500);
    assert.equal((await quote([custom])).total_idr, 25000);
    assert.equal(
      (await quote([{ ...line, seenPrice: 1 }])).price_changed,
      true,
    );
    await rejects(() => quote([line, line]), "22023");
    await rejects(() => quote([{ ...line, quantity: 4 }]), "P0001");
    await rejects(() => quote([{ ...custom, amount: 150 }]), "P0001");
    await rejects(() => quote([line, fixed]), "22023");
    await rejects(() => quote([{ ...fixed, quantity: 2 }]), "22023");
    await rejects(() => create([line]), "42501");
    await rejects(() => ownerState(), "42501");
    await fail("select * from playblox_private.checkout_trials", "42501");
    await fail("select * from playblox_private.checkout_trial_gate", "42501");
    await role("authenticated", owner);
    assert.equal((await ownerState()).enabled, false);
    await rpc("playblox_checkout_gate", [hash]);
    await rejects(() => create([line]), "42501");
    await role("anon");
    await rejects(() => create([line], key, "e".repeat(64)), "42501");
    await rejects(() => create([{ ...line, seenPrice: 1 }]), "P0001");
    await rejects(() => create([line], key, code, "invalid"), "22023");
    const guest = await create([line]);
    assert.match(guest.invoice, /^PBX-Q-[0-9A-F]{32}$/);
    assert.equal(guest.mode, "guest");
    assert.equal(guest.status, "draft");
    assert.equal(guest.total_idr, 20000);
    assert.equal(guest.whatsapp, undefined);
    assert.equal(guest.key_hash, undefined);
    assert.equal((await create([line])).invoice, guest.invoice);
    await rejects(() => create([fixed]), "22023");
    assert.equal(await track(guest.invoice), null);
    assert.equal(await track(guest.invoice, key2), null);
    assert.equal((await track(guest.invoice, key)).invoice, guest.invoice);
    for (const uid of [unverified, anonymous]) {
      await role("authenticated", uid);
      await rejects(() => create([line], key3), "42501");
      await rejects(() => history(), "42501");
    }
    await role("authenticated", a);
    const account = await create([fixed], key2);
    assert.equal(account.mode, "account");
    assert.equal((await history()).length, 1);
    assert.equal((await track(account.invoice)).invoice, account.invoice);
    assert.equal((await track(guest.invoice, key)).invoice, guest.invoice);
    await role("authenticated", b);
    assert.deepEqual(await history(), []);
    assert.equal(await track(account.invoice, key2), null);
    await rejects(() => create([fixed], key2), "22023");
    await rejects(() => ownerState(), "42501");
    await role("anon");
    assert.equal(await track(account.invoice, key2), null);
    await role("authenticated", owner);
    const admin = await ownerState();
    assert.equal(admin.count, 2);
    assert.equal(admin.used, 2);
    assert.equal(admin.drafts[0].whatsapp, "+6281200000000");
    assert.ok(admin.drafts.every((t) => !t.key_hash && !t.request_hash));
    assert.equal(admin.code_hash, undefined);
    await exec("reset role");
    await exec("update playblox_private.checkout_trial_gate set used=30");
    await role("anon");
    await rejects(() => create([custom], key3), "42501");
    await exec("reset role");
    await exec(
      "update playblox_private.checkout_trial_gate set used=0, expires_at=now()-interval '1 minute'",
    );
    await role("anon");
    await rejects(() => create([custom], key3), "42501");
    await role("authenticated", owner);
    await rpc("playblox_checkout_gate", [null]);
    await role("anon");
    await rejects(() => create([custom], key3), "42501");
    assert.equal((await create([line])).invoice, guest.invoice);
    await exec("reset role");
    assert.equal(
      (await query("select stock from playblox_private.robux_preview_state"))
        .rows[0].stock,
      1000,
    );
    assert.equal(
      (
        await query(
          "select stock_quantity from public.playblox_products where id=$1",
          [product],
        )
      ).rows[0].stock_quantity,
      3,
    );
    assert.equal(
      Number(
        (await query("select count(*) from playblox_private.robux_test_orders"))
          .rows[0].count,
      ),
      0,
    );
    await exec("update public.playblox_games set is_published=false");
    await role("anon");
    await rejects(() => quote([line]), "P0001");
    await exec("reset role");
    await exec(
      "update playblox_private.robux_preview_state set maintenance=true",
    );
    await role("anon");
    await rejects(() => quote([fixed]), "P0001");
    await exec("reset role");
    await exec(
      "update playblox_private.checkout_trials set expires_at=now()-interval '1 minute'",
    );
    await role("anon");
    assert.equal((await track(guest.invoice, key)).status, "expired");
    await role("authenticated", owner);
    assert.equal(await rpc("playblox_checkout_purge"), 2);
    assert.equal((await ownerState()).count, 0);
  } finally {
    await db.close();
  }
});
