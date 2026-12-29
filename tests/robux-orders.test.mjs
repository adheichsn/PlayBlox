import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const load = (name) =>
  fs.readFile(new URL("../supabase/" + name, import.meta.url), "utf8");
const owner = "11111111-1111-4111-8111-111111111111",
  customer = "22222222-2222-4222-8222-222222222222";
test("V1.3D.2 owner-only test orders, reservations, lifecycle, and privacy", async () => {
  const db = new PGlite();
  const exec = (q) => db.exec(q),
    query = (q) => db.query(q);
  const reject = (q, code) =>
    assert.rejects(
      query(q),
      (e) => {
        if (Array.isArray(code)) return code.includes(e.code);
        return e.code === code;
      },
      q,
    );
  const role = async (name, uid = "") => {
    await exec("reset role; set role " + name);
    await exec(`select set_config('request.jwt.claim.sub','${uid}',false)`);
  };
  try {
    await exec(`
    create role anon nologin; create role authenticated nologin;
    grant usage on schema public to anon,authenticated;
    alter default privileges in schema public grant all on tables to anon,authenticated;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to authenticated,anon;
    insert into auth.users values ('${owner}'),('${customer}');
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id int primary key,bucket_id text,name text,unique(bucket_id,name));
    alter table storage.buckets enable row level security;
    alter table storage.objects enable row level security;
    grant usage on schema storage to anon,authenticated;
    grant select,insert,update,delete on all tables in schema storage to anon,authenticated;
    create policy broad_bucket on storage.buckets for all to anon,authenticated using(true) with check(true);
    create policy broad_objects on storage.objects for all to anon,authenticated using(true) with check(true);
    insert into storage.buckets values ('other','other',false,5000000,array['image/png']),
      ('playblox-art','playblox-art',true,5242880,array['image/webp','image/png','image/jpeg','image/avif','image/gif']);
    insert into storage.objects values(1,'other','other.png');
  `);
    await exec(
      await load("migrations/20261223000000_playblox_catalog_foundation.sql"),
    );
    await exec(
      await load("migrations/20261228000000_playblox_media_foundation.sql"),
    );
    await exec(
      await load("migrations/20261228010000_playblox_admin_foundation.sql"),
    );
    await exec(
      `insert into playblox_private.admin_owner(user_id) values ('${owner}')`,
    );
    await exec(
      await load("migrations/20261229000000_playblox_admin_catalog.sql"),
    );
    await exec(
      await load("migrations/20261229010000_playblox_admin_products.sql"),
    );

    await exec(
      await load("migrations/20261229020000_playblox_admin_robux_preview.sql"),
    );

    await exec(
      await load(
        "migrations/20261229030000_playblox_robux_inventory_orders_preview.sql",
      ),
    );
    const audit = (
      await query(await load("verify/verify_robux_inventory_orders.sql"))
    ).rows[0];
    for (const [key, value] of Object.entries(audit))
      assert.equal(value, true, key);
    assert.equal(
      (
        await query(
          "select count(*)::int n from playblox_private.robux_test_orders",
        )
      ).rows[0].n,
      0,
    );
    assert.equal(
      (
        await query(
          "select count(*)::int n from playblox_private.robux_preview_state",
        )
      ).rows[0].n,
      0,
    );
    const key = (n) =>
      "'11111111-aaaa-4aaa-aaaa-" + String(n).padStart(12, "0") + "'";
    const create = (n, scenario = "guest", pkg = "null", amount = "100") =>
      `select public.playblox_create_robux_test_order(${key(n)},'${scenario}',${pkg},${amount}) s`;
    const snap = async (args = "") =>
      (
        await query(
          `select public.playblox_robux_test_order_snapshot(${args}) s`,
        )
      ).rows[0].s;
    const transition = (id, v, action) =>
      `select public.playblox_transition_robux_test_order('${id}',${v},'${action}') s`;
    await role("anon");
    await reject(create(1), "42501");
    await reject("select public.playblox_robux_test_order_snapshot()", "42501");
    await role("authenticated", customer);
    for (const q of [
      create(1),
      "select public.playblox_robux_test_order_snapshot()",
      "select public.playblox_sweep_robux_test_orders()",
      "select public.playblox_set_robux_low_stock_threshold(10)",
      transition(owner, 1, "cancel"),
      "select * from playblox_private.robux_test_orders",
      "select * from playblox_private.robux_test_order_events",
    ])
      await reject(q, "42501");
    await role("authenticated", owner);
    let state = await snap();
    assert.equal(state.stock, 0);
    assert.equal(state.reserved, 0);
    assert.equal(state.available, 0);
    assert.equal(state.threshold, 500);
    assert.deepEqual(state.orders, []);
    assert.deepEqual(state.packages, []);
    await reject(create(1), "22023");
    await exec(
      "insert into public.playblox_robux_methods(code,recipient_type,name,description,is_published,custom_amount_enabled,custom_min_amount,custom_max_amount,custom_step,custom_unit_price_idr) values('username','username','Direct','test',true,true,50,1000,50,125)",
    );
    await exec(
      "insert into public.playblox_catalog_categories(slug,name,kind,storefront_group,is_published) values('robux','Robux','robux','robux',true)",
    );
    await exec(
      "insert into public.playblox_products(kind,slug,name,description,category_id,robux_method_id,robux_amount,price_idr,is_published,availability) select 'robux','qa-100','100 Robux','test',c.id,m.id,100,12000,true,'preview' from public.playblox_catalog_categories c,public.playblox_robux_methods m where c.slug='robux' and m.code='username'",
    );
    const packageId = (
      await query("select id from public.playblox_products where slug='qa-100'")
    ).rows[0].id;
    await reject(create(1), "23514");
    await query("select public.playblox_adjust_robux_stock(1000,'QA restock')");
    await query("select public.playblox_set_robux_low_stock_threshold(200)");
    await reject(create(1, "invalid"), "22023");
    await reject(create(1, "guest", "'" + packageId + "'", "100"), "22023");
    await reject(create(1, "guest", "null", "51"), "22023");
    const first = (
      await query(create(1, "guest", "'" + packageId + "'", "null"))
    ).rows[0].s;
    assert.match(first.invoice, /^PBX-T-[A-F0-9]{12}$/);
    const replay = (
      await query(create(1, "guest", "'" + packageId + "'", "null"))
    ).rows[0].s;
    assert.equal(first.id, replay.id);
    assert.equal(replay.reused, true);
    await reject(create(1, "account", "'" + packageId + "'", "null"), "22023");
    const second = (await query(create(2, "account", "null", "750"))).rows[0].s;
    state = await snap();
    assert.equal(state.reserved, 850);
    assert.equal(state.available, 150);
    assert.equal(state.total, 2);
    assert.equal(state.orders.find((x) => x.id === first.id).price_idr, 12000);
    assert.equal(state.orders.find((x) => x.id === second.id).price_idr, 93750);
    assert.equal(
      state.orders.find((x) => x.id === second.id).customer_scenario,
      "account",
    );
    assert.equal(
      state.orders.find((x) => x.id === second.id).events[0].reservation_delta,
      750,
    );
    await reject(create(3, "guest", "null", "200"), "23514");
    await reject(
      "select public.playblox_adjust_robux_stock(-151,'QA too much')",
      "22023",
    );
    await query(
      "select public.playblox_adjust_robux_stock(-150,'QA allowable')",
    );
    await query("select public.playblox_set_robux_maintenance(true)");
    await reject(create(3), "P0001");
    await reject(transition(first.id, 1, "simulate_complete"), "22023");
    await query(transition(first.id, 1, "simulate_payment"));
    await reject(transition(first.id, 1, "simulate_payment"), "40001");
    assert.equal((await snap()).reserved, 850);
    await query(transition(first.id, 2, "simulate_complete"));
    state = await snap();
    assert.equal(state.stock, 850);
    assert.equal(state.available, 100);
    assert.equal(state.completed, 1);
    assert.equal(state.simulated_amount, 100);
    await reject(transition(first.id, 3, "simulate_complete"), "22023");
    await query(transition(second.id, 1, "cancel"));
    state = await snap();
    assert.equal(state.reserved, 0);
    assert.equal(state.available, 850);
    assert.equal(state.stock, 850);
    assert.deepEqual(
      state.orders
        .find((x) => x.id === first.id)
        .events.map((x) => x.reservation_delta),
      [100, 0, -100],
    );
    assert.equal(
      (await snap("'simulated_completed','','1'")).filtered_count,
      1,
    );
    assert.equal(
      (await snap("'all','" + first.invoice + "',1")).orders[0].id,
      first.id,
    );
    await query("select public.playblox_set_robux_maintenance(false)");
    await exec(
      "update public.playblox_products set price_idr=13000 where id='" +
        packageId +
        "'",
    );
    assert.equal(
      (await snap()).orders.find((x) => x.id === first.id).price_idr,
      12000,
    );
    await exec(
      "update public.playblox_products set is_published=false where id='" +
        packageId +
        "'",
    );
    await reject(create(3, "guest", "'" + packageId + "'", "null"), "22023");
    const exp = (await query(create(4, "guest", "null", "400"))).rows[0].s;
    await exec("reset role");
    await exec(
      "update playblox_private.robux_test_orders set created_at=now()-interval '20 min',expires_at=now()-interval '5 min' where id='" +
        exp.id +
        "'",
    );
    await role("authenticated", owner);
    state = await snap();
    assert.equal(state.reserved, 0);
    assert.equal(state.pending_expiry, 1);
    assert.equal(state.orders.find((x) => x.id === exp.id).status, "expired");
    assert.equal(
      (await query("select public.playblox_sweep_robux_test_orders() n"))
        .rows[0].n,
      1,
    );
    assert.equal(
      (await query("select public.playblox_sweep_robux_test_orders() n"))
        .rows[0].n,
      0,
    );
    state = await snap();
    assert.equal(state.pending_expiry, 0);
    assert.equal(
      state.orders.find((x) => x.id === exp.id).events.at(-1).reservation_delta,
      -400,
    );
    await reject(transition(exp.id, 1, "simulate_payment"), "40001");
    await role("anon");
    assert.deepEqual(
      (await query("select public.playblox_robux_public_status() s")).rows[0].s,
      { stock: 850, maintenance: false, mode: "preview" },
    );
    await role("authenticated", customer);
    await reject("select public.playblox_robux_test_order_snapshot()", "42501");
    await exec("reset role");
    const identities = (
      await query(
        "select count(*)::int n from playblox_private.robux_test_orders where customer_user_id is not null or recipient_user_id is not null or mode<>'simulation'",
      )
    ).rows[0].n;
    assert.equal(identities, 0);
    const sum = (
      await query(
        "select sum(reservation_delta)::int n from playblox_private.robux_test_order_events",
      )
    ).rows[0].n;
    assert.equal(sum, 0);
  } finally {
    await db.close();
  }
});
