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
test("Payment sandbox: guest/customer isolation, owner event lifecycle, replay, expiry, stock and cascade", async () => {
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
    const audit2 = (
      await query(await load("verify/verify_payment_sandbox.sql"))
    ).rows[0];
    for (const [name, ok] of Object.entries(audit2))
      assert.equal(ok, true, name);
    const code = "a".repeat(64),
      keys = ["b", "c", "d", "e", "f"].map((v) => v.repeat(64));
    const { createHash, randomUUID } = await import("node:crypto");
    const hash = createHash("sha256").update(code).digest("hex");
    const rejects = (fn, c) => assert.rejects(fn, (e) => e.code === c);
    const cart = JSON.stringify([
      { kind: "product", productId: packageId, quantity: 1, seenPrice: 62500 },
    ]);
    const create = (k) =>
      rpc("playblox_checkout_create", [
        cart,
        "TEST_user",
        "+6281200000000",
        null,
        code,
        k,
      ]);
    const start = (inv, k = null) =>
      rpc("playblox_payment_sandbox_start", [inv, k]);
    const track = (inv, k = null) => rpc("playblox_checkout_track", [inv, k]);
    const snapshot = () => rpc("playblox_payment_sandbox_owner");
    const event = (
      p,
      id = randomUUID(),
      amount = 62500,
      type = "success",
      currency = "IDR",
    ) =>
      rpc("playblox_payment_sandbox_event", [p.id, id, amount, currency, type]);
    await role("authenticated", owner);
    assert.equal((await snapshot()).counts.total, 0);
    await rpc("playblox_checkout_gate", [hash]);
    await role("anon");
    const guest = await create(keys[0]);
    assert.equal(guest.payment, null);
    await rejects(() => start(guest.invoice), "42501");
    await rejects(() => start(guest.invoice, keys[1]), "42501");
    const pending = await start(guest.invoice, keys[0]);
    assert.equal(pending.provider, "internal_test");
    assert.equal(pending.method, "qris_simulation");
    assert.equal(pending.status, "pending");
    assert.equal(pending.amount_idr, 62500);
    assert.match(pending.reference, /^PBX-S-[0-9A-F]{32}$/);
    assert.equal((await start(guest.invoice, keys[0])).id, pending.id);
    assert.equal((await track(guest.invoice, keys[0])).payment.id, pending.id);
    assert.equal(await track(guest.invoice), null);
    await rejects(() => snapshot(), "42501");
    await rejects(() => event(pending), "42501");
    await fail("select * from playblox_private.payment_sandbox", "42501");
    await fail(
      "select * from playblox_private.payment_sandbox_events",
      "42501",
    );
    await role("authenticated", a);
    const owned = await create(keys[1]);
    const accountPay = await start(owned.invoice);
    assert.equal(accountPay.amount_idr, 62500);
    assert.equal(
      (await rpc("playblox_checkout_history"))[0].payment.id,
      accountPay.id,
    );
    await role("authenticated", b);
    await rejects(() => start(owned.invoice, keys[1]), "42501");
    assert.equal(await track(owned.invoice, keys[1]), null);
    await rejects(() => event(pending), "42501");
    await rejects(() => snapshot(), "42501");
    await role("authenticated", unverified);
    await rejects(() => start(guest.invoice, keys[0]), "42501");
    await role("anon");
    await rejects(() => start(owned.invoice, keys[1]), "42501");
    const failDraft = await create(keys[2]),
      lateDraft = await create(keys[3]),
      cancelDraft = await create(keys[4]);
    const failPay = await start(failDraft.invoice, keys[2]),
      latePay = await start(lateDraft.invoice, keys[3]),
      cancelPay = await start(cancelDraft.invoice, keys[4]);
    await role("authenticated", owner);
    await rejects(() => start(guest.invoice, keys[0]), "42501");
    const mismatch = await event(pending, randomUUID(), 62501);
    assert.equal(mismatch.result, "ignored_amount");
    assert.equal(mismatch.payment.status, "pending");
    await rejects(
      () => event(pending, randomUUID(), 62500, "success", "USD"),
      "22023",
    );
    await rejects(() => event(pending, randomUUID(), -1), "22023");
    const eid = randomUUID();
    const paid = await event(pending, eid);
    assert.equal(paid.result, "applied");
    assert.equal(paid.payment.status, "paid_test");
    assert.equal(paid.replay, false);
    const replay = await event(pending, eid);
    assert.equal(replay.replay, true);
    assert.equal(replay.payment.status, "paid_test");
    await rejects(() => event(pending, eid, 62500, "failure"), "22023");
    await rejects(() => event(accountPay, eid), "22023");
    const terminal = await event(pending, randomUUID(), 62500, "failure");
    assert.equal(terminal.result, "ignored_terminal");
    assert.equal(terminal.payment.status, "paid_test");
    const failed = await event(failPay, randomUUID(), 62500, "failure");
    assert.equal(failed.payment.status, "failed_test");
    const cancelled = await event(cancelPay, randomUUID(), 62500, "cancel");
    assert.equal(cancelled.payment.status, "cancelled_test");
    await exec("reset role");
    await query(
      "update playblox_private.payment_sandbox set created_at=now()-interval '16 minutes',expires_at=now()-interval '1 minute' where id=$1",
      [latePay.id],
    );
    await role("authenticated", owner);
    const late = await event(latePay);
    assert.equal(late.result, "ignored_expired");
    assert.equal(late.payment.status, "expired");
    const snap = await snapshot();
    assert.deepEqual(snap.counts, {
      total: 5,
      pending: 1,
      paid_test: 1,
      failed_test: 1,
      cancelled_test: 1,
      expired: 1,
    });
    assert.equal(snap.events.length, 6);
    assert.ok(snap.events.every((e) => !e.actor_id));
    assert.ok(
      snap.payments.every((e) => !e.key_hash && !e.whatsapp && !e.email),
    );
    await rpc("playblox_checkout_gate", [null]);
    await role("anon");
    assert.equal(
      (await track(guest.invoice, keys[0])).payment.status,
      "paid_test",
    );
    assert.equal((await start(guest.invoice, keys[0])).id, pending.id); // closed gate does not duplicate
    await role("authenticated", owner);
    await rpc("playblox_checkout_gate", [hash]);
    await role("authenticated", a);
    const unopened = await create("1".repeat(64));
    await role("authenticated", owner);
    await rpc("playblox_checkout_gate", [null]);
    await role("authenticated", a);
    await rejects(() => start(unopened.invoice), "42501");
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
        (
          await query(
            "select count(*) n from playblox_private.robux_test_orders",
          )
        ).rows[0].n,
      ),
      0,
    );
    await exec(
      "update playblox_private.checkout_trials set expires_at=now()-interval '1 minute'",
    );
    await role("authenticated", owner);
    assert.equal(await rpc("playblox_checkout_purge"), 6);
    assert.equal((await snapshot()).counts.total, 0);
    assert.equal((await snapshot()).events.length, 0);
  } finally {
    await db.close();
  }
});
