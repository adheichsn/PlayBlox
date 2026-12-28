import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const load = (name) =>
  fs.readFile(new URL("../supabase/" + name, import.meta.url), "utf8");
const owner = "11111111-1111-4111-8111-111111111111",
  customer = "22222222-2222-4222-8222-222222222222";
const artwork = "games/33333333-3333-4333-8333-333333333333.webp";
test("V1.3B owner catalog CRUD and scoped immutable artwork; customer cannot bypass", async () => {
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
    const audit = (await query(await load("verify/verify_admin_catalog.sql")))
      .rows[0];
    for (const [k, v] of Object.entries(audit)) assert.equal(v, true, k);
    assert.deepEqual(await names("playblox_games"), []);
    assert.deepEqual(await names("playblox_catalog_categories"), []);
    await role("authenticated", owner);
    await exec(gameInsert("draft-game"));
    await exec(gameInsert("live-game", true));
    await exec(catInsert("draft-cat"));
    await exec(catInsert("live-cat", true));
    assert.deepEqual(await names("playblox_games"), [
      "draft-game",
      "live-game",
    ]);
    assert.deepEqual(await names("playblox_catalog_categories"), [
      "draft-cat",
      "live-cat",
    ]);
    await exec(
      "update public.playblox_games set featured_rank=0,sort_order=2 where slug='live-game'",
    );
    await reject(
      "update public.playblox_games set featured_rank=0 where slug='draft-game'",
      "23505",
    );
    await reject(
      "update public.playblox_games set id=gen_random_uuid() where slug='draft-game'",
      "42501",
    );
    await reject(
      "update public.playblox_games set created_at=now() where slug='draft-game'",
      "42501",
    );
    await reject(
      "insert into public.playblox_products(slug,name,kind) values ('blocked','blocked','game_item')",
      "42501",
    );
    await exec(
      `insert into storage.objects values(2,'playblox-art','${artwork}')`,
    );
    await reject(
      "insert into storage.objects values(3,'playblox-art','banners/test.webp')",
      "42501",
    );
    await reject(
      "insert into storage.objects values(4,'playblox-art','games/test.png')",
      "42501",
    );
    assert.deepEqual((await query("select id from storage.objects")).rows, [
      { id: 1 },
    ]);
    assert.equal(
      (
        await query(
          "update storage.objects set name='changed' where id=2 returning id",
        )
      ).rows.length,
      0,
    );
    assert.equal(
      (await query("delete from storage.objects where id=2 returning id")).rows
        .length,
      0,
    );
    await reject(
      "update storage.objects set bucket_id='playblox-art' where id=1",
      "42501",
    );
    // Public roles see only published catalog data, including under broad Storage policies.
    await role("anon");
    assert.deepEqual(await names("playblox_games"), ["live-game"]);
    assert.deepEqual(await names("playblox_catalog_categories"), ["live-cat"]);
    await reject(gameInsert("anonymous"), "42501");
    await reject(catInsert("anonymous"), "42501");
    await reject(
      `insert into storage.objects values(5,'playblox-art','games/44444444-4444-4444-8444-444444444444.webp')`,
      "42501",
    );
    await role("authenticated", customer);
    assert.deepEqual(await names("playblox_games"), ["live-game"]);
    assert.deepEqual(await names("playblox_catalog_categories"), ["live-cat"]);
    await reject(gameInsert("customer"), "42501");
    await reject(catInsert("customer"), "42501");
    assert.equal(
      (
        await query(
          "update public.playblox_games set name='customer' where slug='live-game' returning id",
        )
      ).rows.length,
      0,
    );
    assert.equal(
      (
        await query(
          "delete from public.playblox_catalog_categories where slug='live-cat' returning id",
        )
      ).rows.length,
      0,
    );
    await reject(
      `insert into storage.objects values(5,'playblox-art','games/44444444-4444-4444-8444-444444444444.webp')`,
      "42501",
    );
    await exec("reset role");
    // Even a future broad write policy cannot bypass the restrictive guard.
    await exec(
      "create policy accidental_game_writes on public.playblox_games for all to authenticated using(true) with check(true)",
    );
    await role("authenticated", customer);
    assert.deepEqual(await names("playblox_games"), ["live-game"]);
    await reject(gameInsert("still-blocked"), "42501");
    assert.equal(
      (
        await query(
          "delete from public.playblox_games where slug='live-game' returning id",
        )
      ).rows.length,
      0,
    );
    await exec(
      "reset role; drop policy accidental_game_writes on public.playblox_games",
    );
    // Existing relations prevent deletion/kind change, including draft products.
    await exec(`insert into public.playblox_products(slug,kind,category_id,game_id,name,description,price_idr)
    select 'qa-product','game_item',c.id,g.id,'QA','QA',10000 from public.playblox_catalog_categories c,public.playblox_games g where c.slug='live-cat' and g.slug='live-game';
    insert into public.playblox_homepage_banners(slug,label,title,description,cta,target_type,game_id)
    select 'qa-banner','QA','QA','QA','QA','game',id from public.playblox_games where slug='live-game';`);
    await role("authenticated", owner);
    await reject("delete from public.playblox_games where slug='live-game'", [
      "23503",
      "23001",
    ]);
    await reject(
      "delete from public.playblox_catalog_categories where slug='live-cat'",
      ["23503", "23001"],
    );
    await reject(
      "update public.playblox_catalog_categories set kind='robux',storefront_group='robux' where slug='live-cat'",
      ["23503", "23001"],
    );
    await exec(
      "update public.playblox_games set is_published=false where slug='live-game'",
    );
    await exec(
      "delete from public.playblox_games where slug='draft-game'; delete from public.playblox_catalog_categories where slug='draft-cat'",
    );
    await role("anon");
    assert.deepEqual(await names("playblox_games"), []);
    await exec("reset role; delete from playblox_private.admin_owner");
    await role("authenticated", owner);
    await reject(gameInsert("revoked"), "42501");
  } finally {
    await db.close();
  }
});
