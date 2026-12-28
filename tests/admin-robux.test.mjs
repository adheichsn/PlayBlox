import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const load = (name) =>
  fs.readFile(new URL("../supabase/" + name, import.meta.url), "utf8");
const owner = "11111111-1111-4111-8111-111111111111",
  customer = "22222222-2222-4222-8222-222222222222";
const artwork = "games/33333333-3333-4333-8333-333333333333.webp";
test("V1.3D.1 direct method, preview-only packages, stock RPC authorization and audit", async () => {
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
  const gameInsert = (slug, published = false) =>
    `insert into public.playblox_games(slug,name,genre,description,is_published) values ('${slug}','QA Game','Test','Test',${published})`;
  const catInsert = (slug, published = false) =>
    `insert into public.playblox_catalog_categories(slug,name,kind,storefront_group,is_published) values ('${slug}','QA Cat','game_item','gamepass',${published})`;
  const names = async (table) =>
    (await query(`select slug from public.${table} order by slug`)).rows.map(
      (r) => r.slug,
    );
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
    const audit = (await query(await load("verify/verify_admin_robux.sql")))
      .rows[0];
    for (const [key, value] of Object.entries(audit))
      assert.equal(value, true, key);
    assert.equal(
      (
        await query(
          "select count(*)::int n from playblox_private.robux_preview_state",
        )
      ).rows[0].n,
      0,
    );
    await role("anon");
    assert.deepEqual(
      (await query("select public.playblox_robux_public_status() s")).rows[0].s,
      { stock: 0, maintenance: false, mode: "preview" },
    );
    await reject(
      "select public.playblox_adjust_robux_stock(100,'test')",
      "42501",
    );
    await role("authenticated", customer);
    await reject(
      "select public.playblox_adjust_robux_stock(100,'test')",
      "42501",
    );
    await reject("select public.playblox_robux_admin_stock()", "42501");
    await reject("select public.playblox_set_robux_maintenance(true)", "42501");
    await reject(
      "insert into public.playblox_robux_methods(code,recipient_type,name,description) values('username','username','Direct','test')",
      "42501",
    );
    await role("authenticated", owner);
    await reject(
      "insert into public.playblox_robux_methods(code,recipient_type,name,description) values('other','voucher','Other','test')",
      "42501",
    );
    await exec(
      "insert into public.playblox_robux_methods(code,recipient_type,name,description) values('username','username','Direct','test')",
    );
    await exec(
      "insert into public.playblox_catalog_categories(slug,name,kind,storefront_group,is_published) values('robux','Robux','robux','robux',true)",
    );
    const pkg = (
      availability = "preview",
      stock = "null",
    ) => `insert into public.playblox_products(kind,slug,name,description,category_id,robux_method_id,robux_amount,price_idr,is_published,availability,stock_quantity)
     select 'robux','robux-username-100','100 Robux','test',c.id,m.id,100,12500,true,'${availability}',${stock}
     from public.playblox_catalog_categories c,public.playblox_robux_methods m where c.slug='robux' and m.code='username'`;
    await reject(pkg("available"), "42501");
    await reject(pkg("preview", "2"), "42501");
    await exec(pkg());
    await reject(
      "update public.playblox_products set availability='available' where kind='robux'",
      "42501",
    );
    await reject(
      "update public.playblox_robux_methods set recipient_type='voucher' where code='username'",
      "42501",
    );
    await role("anon");
    assert.equal(
      (await query("select count(*)::int n from public.playblox_products"))
        .rows[0].n,
      0,
    );
    await role("authenticated", owner);
    await exec(
      "update public.playblox_robux_methods set is_published=true where code='username'",
    );
    await role("anon");
    assert.equal(
      (await query("select count(*)::int n from public.playblox_products"))
        .rows[0].n,
      1,
    );
    await role("authenticated", owner);
    await role("authenticated", customer);
    await reject(pkg(), "42501");
    assert.equal(
      (
        await query(
          "update public.playblox_products set price_idr=10 where kind='robux' returning id",
        )
      ).rows.length,
      0,
    );
    await role("authenticated", owner);
    assert.equal(
      (
        await query(
          "select public.playblox_adjust_robux_stock(1000,'restock') n",
        )
      ).rows[0].n,
      1000,
    );
    assert.equal(
      (
        await query(
          "select public.playblox_adjust_robux_stock(-300,'adjustment') n",
        )
      ).rows[0].n,
      700,
    );
    await reject(
      "select public.playblox_adjust_robux_stock(-701,'too much')",
      "22023",
    );
    await reject(
      "select public.playblox_adjust_robux_stock(0,'zero')",
      "22023",
    );
    await reject("select public.playblox_adjust_robux_stock(100,' ')", "22023");
    await query("select public.playblox_set_robux_maintenance(true)");
    const s = (await query("select public.playblox_robux_admin_stock() s"))
      .rows[0].s;
    assert.equal(s.stock, 700);
    assert.equal(s.events.length, 2);
    assert.equal(s.maintenance, true);
    await reject("select * from playblox_private.robux_stock_journal", "42501");
    await role("anon");
    const pub = (await query("select public.playblox_robux_public_status() s"))
      .rows[0].s;
    assert.deepEqual(pub, { stock: 700, maintenance: true, mode: "preview" });
    await role("authenticated", owner);
    await exec(gameInsert("live-game", true));
    await exec(catInsert("live-cat", true));
    await exec(
      "insert into public.playblox_products(kind,slug,name,description,game_id,category_id,price_idr,is_published,availability) select 'game_item','gamepass','Gamepass','Test',g.id,c.id,10000,true,'available' from public.playblox_games g,public.playblox_catalog_categories c where g.slug='live-game' and c.slug='live-cat'",
    );
    assert.equal(
      (
        await query(
          "select count(*)::int n from public.playblox_products where kind='game_item'",
        )
      ).rows[0].n,
      1,
    );
    await exec("delete from public.playblox_products where kind='robux'");
    assert.equal(
      (
        await query(
          "select count(*)::int n from public.playblox_products where kind='robux'",
        )
      ).rows[0].n,
      0,
    );
  } finally {
    await db.close();
  }
});
