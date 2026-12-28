import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const load = (name) =>
  fs.readFile(new URL("../supabase/" + name, import.meta.url), "utf8");
const owner = "11111111-1111-4111-8111-111111111111",
  customer = "22222222-2222-4222-8222-222222222222";
const artwork = "games/33333333-3333-4333-8333-333333333333.webp";
test("V1.3C owner game-item CRUD, publication, immutable artwork, Robux isolation", async () => {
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
    const audit = (await query(await load("verify/verify_admin_products.sql")))
      .rows[0];
    for (const [key, value] of Object.entries(audit))
      assert.equal(value, true, key);
    assert.deepEqual(await names("playblox_products"), []);
    await role("authenticated", owner);
    await exec(gameInsert("live-game", true));
    await exec(gameInsert("draft-game"));
    await exec(catInsert("live-cat", true));
    await exec(catInsert("draft-cat"));
    const itemInsert = (
      slug,
      game,
      cat,
      published = false,
      stock = "null",
      price = 10000,
      compare = "null",
    ) =>
      `insert into public.playblox_products(kind,slug,name,description,game_id,category_id,price_idr,compare_at_price_idr,stock_quantity,is_featured,is_published,availability)
        select 'game_item','${slug}','QA item','test',g.id,c.id,${price},${compare},${stock},true,${published},'available'
        from public.playblox_games g, public.playblox_catalog_categories c where g.slug='${game}' and c.slug='${cat}'`;
    await exec(itemInsert("draft-product", "live-game", "live-cat"));
    await exec(
      itemInsert(
        "live-product",
        "live-game",
        "live-cat",
        true,
        4,
        10000,
        15000,
      ),
    );
    await exec(
      itemInsert("hidden-game-product", "draft-game", "live-cat", true),
    );
    await exec(
      itemInsert("hidden-cat-product", "live-game", "draft-cat", true),
    );
    await reject(
      itemInsert(
        "wrong-price",
        "live-game",
        "live-cat",
        true,
        "null",
        10000,
        9999,
      ),
      "23514",
    );
    await reject(
      itemInsert("wrong-stock", "live-game", "live-cat", true, -1),
      "23514",
    );
    await reject(itemInsert("live-product", "live-game", "live-cat"), "23505");
    await reject(
      "update public.playblox_products set kind='robux' where slug='live-product'",
      "42501",
    );
    await reject(
      "update public.playblox_products set id=gen_random_uuid() where slug='live-product'",
      "42501",
    );
    await reject(
      "update public.playblox_products set robux_amount=10 where slug='live-product'",
      "42501",
    );
    const oldVersion = (
      await query(
        "select updated_at::text as updated_at from public.playblox_products where slug='live-product'",
      )
    ).rows[0].updated_at;
    await exec(
      "update public.playblox_products set price_idr=12000,stock_quantity=0 where slug='live-product'",
    );
    const newVersion = (
      await query(
        "select updated_at::text as updated_at from public.playblox_products where slug='live-product'",
      )
    ).rows[0].updated_at;
    assert.notEqual(String(oldVersion), String(newVersion));
    await exec(
      "delete from public.playblox_products where slug='draft-product'",
    );
    await exec(itemInsert("draft-product", "live-game", "live-cat"));
    assert.deepEqual(await names("playblox_products"), [
      "draft-product",
      "hidden-cat-product",
      "hidden-game-product",
      "live-product",
    ]);
    for (const bucketPath of ["games", "products"]) {
      await exec(
        `insert into storage.objects values(${bucketPath === "games" ? 2 : 3},'playblox-art','${bucketPath}/33333333-3333-4333-8333-333333333333.webp')`,
      );
    }
    await reject(
      "insert into storage.objects values(4,'playblox-art','products/bad.png')",
      "42501",
    );
    await reject(
      "insert into storage.objects values(5,'playblox-art','robux/33333333-3333-4333-8333-333333333333.webp')",
      "42501",
    );
    assert.equal(
      (
        await query(
          "select id from storage.objects where bucket_id='playblox-art'",
        )
      ).rows.length,
      0,
    );
    assert.equal(
      (await query("delete from storage.objects where id=3 returning id")).rows
        .length,
      0,
    );
    await exec("reset role");
    // Seed a Robux package temporarily as DB owner to prove it remains read-only.
    await exec(`insert into public.playblox_catalog_categories(slug,name,kind,storefront_group,is_published) values ('robux-cat','Robux','robux','robux',true);
      insert into public.playblox_robux_methods(code,name,description,recipient_type,is_published) values('qa-method','QA method','QA','username',true);
      insert into public.playblox_products(kind,slug,name,description,category_id,robux_method_id,robux_amount,price_idr,is_published)
      select 'robux','qa-robux','QA Robux','QA',c.id,m.id,100,12000,true from public.playblox_catalog_categories c,public.playblox_robux_methods m where c.slug='robux-cat' and m.code='qa-method';
      insert into public.playblox_products(kind,slug,name,description,category_id,robux_method_id,robux_amount,price_idr,is_published)
      select 'robux','draft-robux','QA Robux','QA',c.id,m.id,200,24000,false from public.playblox_catalog_categories c,public.playblox_robux_methods m where c.slug='robux-cat' and m.code='qa-method';
      create policy accidental_products on public.playblox_products for all to anon,authenticated using(true) with check(true);`);
    await role("authenticated", owner);
    await reject(
      "insert into public.playblox_products(kind,slug,name,description,category_id,game_id,price_idr) select 'robux','evil-robux','QA','QA',c.id,g.id,1000 from public.playblox_catalog_categories c,public.playblox_games g where c.slug='robux-cat' and g.slug='live-game'",
      "42501",
    );
    assert.equal(
      (
        await query(
          "update public.playblox_products set name='oops' where slug='qa-robux' returning id",
        )
      ).rows.length,
      0,
    );
    assert.equal(
      (
        await query(
          "delete from public.playblox_products where slug='qa-robux' returning id",
        )
      ).rows.length,
      0,
    );
    assert.ok(!(await names("playblox_products")).includes("draft-robux"));
    await reject(
      `insert into public.playblox_products(kind,slug,name,description,category_id,game_id,price_idr) select 'game_item','bad-category','QA','QA',c.id,g.id,1000 from public.playblox_catalog_categories c,public.playblox_games g where c.slug='robux-cat' and g.slug='live-game'`,
      "23503",
    );
    await role("anon");
    assert.deepEqual(await names("playblox_products"), [
      "live-product",
      "qa-robux",
    ]);
    await reject(itemInsert("anon", "live-game", "live-cat"), "42501");
    await role("authenticated", customer);
    assert.deepEqual(await names("playblox_products"), [
      "live-product",
      "qa-robux",
    ]);
    await reject(itemInsert("customer", "live-game", "live-cat"), "42501");
    assert.equal(
      (
        await query(
          "update public.playblox_products set stock_quantity=123 where slug='live-product' returning id",
        )
      ).rows.length,
      0,
    );
    assert.equal(
      (
        await query(
          "delete from public.playblox_products where slug='live-product' returning id",
        )
      ).rows.length,
      0,
    );
    await reject(
      "insert into storage.objects values(6,'playblox-art','products/44444444-4444-4444-8444-444444444444.webp')",
      "42501",
    );
    await role("authenticated", owner);
    await exec(
      "update public.playblox_games set is_published=false where slug='live-game'",
    );
    await role("anon");
    assert.deepEqual(await names("playblox_products"), ["qa-robux"]);
    await exec(
      "reset role; update public.playblox_games set is_published=true where slug='live-game'; delete from playblox_private.admin_owner",
    );
    await role("authenticated", owner);
    await reject(itemInsert("revoked", "live-game", "live-cat"), "42501");
  } finally {
    await db.close();
  }
});
