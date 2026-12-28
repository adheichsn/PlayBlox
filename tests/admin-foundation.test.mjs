import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const load = (name) =>
  fs.readFile(new URL("../supabase/" + name, import.meta.url), "utf8");
const owner = "11111111-1111-4111-8111-111111111111",
  customer = "22222222-2222-4222-8222-222222222222";
test("single owner, private membership, authorized real overview, no new catalog write permissions", async () => {
  const db = new PGlite();
  const query = (s) => db.query(s),
    exec = (s) => db.exec(s);
  const fail = (s, code) => assert.rejects(query(s), (e) => e.code === code);
  const rpc = async (name) =>
    (await query("select public." + name + "() as result")).rows[0].result;
  try {
    await exec(`
      create role anon nologin; create role authenticated nologin;
      grant usage on schema public to anon,authenticated;
      alter default privileges in schema public grant all on tables to anon,authenticated;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to authenticated,anon;
      insert into auth.users values ('${owner}'),('${customer}');
    `);
    await exec(
      await load("migrations/20261223000000_playblox_catalog_foundation.sql"),
    );
    await exec(
      await load("migrations/20261228010000_playblox_admin_foundation.sql"),
    );
    let audit = (await query(await load("verify/verify_admin.sql"))).rows[0];
    assert.equal(Number(audit.owner_count), 0);
    for (const [key, val] of Object.entries(audit))
      if (key !== "owner_count") assert.equal(val, true, key);
    await exec("set role anon");
    await fail("select public.playblox_is_admin()", "42501");
    await fail("select public.playblox_admin_overview()", "42501");
    await fail("select * from playblox_private.admin_owner", "42501");
    await exec("reset role; set role authenticated");
    await exec(
      `select set_config('request.jwt.claim.sub','${customer}',false)`,
    );
    assert.equal(await rpc("playblox_is_admin"), false);
    await fail("select public.playblox_admin_overview()", "42501");
    await fail(
      `insert into playblox_private.admin_owner(user_id) values ('${customer}')`,
      "42501",
    );
    await exec("reset role");
    await exec(
      `insert into playblox_private.admin_owner(user_id) values ('${owner}')`,
    );
    await fail(
      `insert into playblox_private.admin_owner(user_id) values ('${customer}')`,
      "23505",
    );
    await fail(
      `insert into playblox_private.admin_owner(singleton,user_id) values (false,'${customer}')`,
      "23514",
    );
    await exec("set role authenticated");
    await exec(`select set_config('request.jwt.claim.sub','${owner}',false)`);
    assert.equal(await rpc("playblox_is_admin"), true);
    const empty = await rpc("playblox_admin_overview");
    assert.equal(Object.keys(empty).length, 7);
    assert.ok(
      Object.values(empty).every((x) => x.total === 0 && x.published === 0),
    );
    await fail(
      "insert into public.playblox_games(slug,name,genre,description) values ('blocked','Blocked','QA','QA')",
      "42501",
    );
    await fail("select * from playblox_private.admin_owner", "42501");
    await exec("reset role");
    await exec(`
      insert into public.playblox_games(slug,name,genre,description,is_published)
      values ('qa-game','Game','QA','QA',true),('qa-draft','Draft','QA','QA',false);
      insert into public.playblox_catalog_categories(slug,name,kind,storefront_group,is_published)
      values ('qa-category','Items','game_item','gamepass',true),('qa-robux','Robux','robux','robux',false);
      insert into public.playblox_robux_methods(code,name,description,recipient_type)
      values ('qa-method','QA','QA','username');
      insert into public.playblox_products(slug,kind,category_id,game_id,name,description,price_idr,is_published)
      select 'qa-item','game_item',c.id,g.id,'QA item','QA',12000,true from public.playblox_catalog_categories c,public.playblox_games g where c.slug='qa-category' and g.slug='qa-game';
      insert into public.playblox_products(slug,kind,category_id,robux_method_id,robux_amount,name,description,price_idr)
      select 'qa-sku','robux',c.id,m.id,100,'QA sku','QA',12000 from public.playblox_catalog_categories c,public.playblox_robux_methods m where c.slug='qa-robux';
      insert into public.playblox_announcements(slug,message,is_published) values ('qa-ann','QA only',true);
      set role authenticated;
    `);
    const counts = await rpc("playblox_admin_overview");
    assert.deepEqual(counts.games, { total: 2, published: 1 });
    assert.deepEqual(counts.categories, { total: 2, published: 1 });
    assert.deepEqual(counts.methods, { total: 1, published: 0 });
    assert.deepEqual(counts.gameItems, { total: 1, published: 1 });
    assert.deepEqual(counts.robuxPackages, { total: 1, published: 0 });
    assert.deepEqual(counts.announcements, { total: 1, published: 1 });
    assert.deepEqual(
      (await query("select slug from public.playblox_games")).rows,
      [{ slug: "qa-game" }],
    );
    await exec(
      `select set_config('request.jwt.claim.sub','${customer}',false)`,
    );
    assert.equal(await rpc("playblox_is_admin"), false);
    await fail("select public.playblox_admin_overview()", "42501");
    await exec("reset role");
    await exec(`delete from auth.users where id='${owner}'`);
    assert.equal(
      (
        await query(
          "select count(*)::int as n from playblox_private.admin_owner",
        )
      ).rows[0].n,
      0,
    );
    await exec(
      `set role authenticated; select set_config('request.jwt.claim.sub','${owner}',false)`,
    );
    assert.equal(await rpc("playblox_is_admin"), false);
  } finally {
    await db.close();
  }
});
