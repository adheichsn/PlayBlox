// Real PostgreSQL WASM engine in memory. Nothing here connects to Supabase.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { tables } from "../scripts/check-catalog-db.mjs";

const migration = await fs.readFile(
  new URL(
    "../supabase/migrations/20261223000000_playblox_catalog_foundation.sql",
    import.meta.url,
  ),
  "utf8",
);
const verification = await fs.readFile(
  new URL("../supabase/verify/verify_foundation.sql", import.meta.url),
  "utf8",
);

test("V1.2A database foundation (isolated PGlite)", async (t) => {
  const db = new PGlite();
  const q = (sql) => db.query(sql);
  const exec = (sql) => db.exec(sql);
  const fail = async (sql, code) => {
    await assert.rejects(
      q(sql),
      (error) =>
        Array.isArray(code) ? code.includes(error.code) : error.code === code,
      `Expected PostgreSQL ${code}: ${sql}`,
    );
  };
  const slugs = async (table) =>
    (await q(`select slug from public.${table} order by slug`)).rows.map(
      (r) => r.slug,
    );
  const asRole = async (role, run) => {
    await exec(`set role ${role}`);
    try {
      await run();
    } finally {
      await exec("reset role");
    }
  };

  try {
    // Model Supabase built-in roles and historic automatic table grants.
    await exec(`
      create role anon nologin;
      create role authenticated nologin;
      grant usage on schema public to anon, authenticated;
      alter default privileges in schema public grant all on tables to anon, authenticated;
    `);
    await exec(migration);

    await t.test(
      "fresh migration creates six empty RLS tables, selective policies and read-only roles",
      async () => {
        const result = (await q(verification)).rows;
        assert.equal(result.length, 6);
        assert.deepEqual(
          result.map((r) => r.table_name).sort(),
          [...tables].sort(),
        );
        for (const row of result) {
          assert.equal(Number(row.business_rows), 0, row.table_name);
          assert.equal(row.rls_enabled, true, row.table_name);
          assert.equal(row.public_read_only, true, row.table_name);
          assert.equal(row.security_ok, true, row.table_name);
        }
        assert.equal(
          (
            await q(
              "select count(*) as n from pg_class where relnamespace='public'::regnamespace and relkind='r' and relname like 'playblox_%'",
            )
          ).rows[0].n,
          6,
        );
      },
    );

    // Only test rows in this ephemeral process; never bundled as migration/seed.
    await exec(`
      insert into public.playblox_games(slug,name,genre,description,is_published,featured_rank) values
      ('qa-game','QA Game','Test','Test only',true,1),
      ('qa-draft','QA Draft','Test','Test only',false,null);
      insert into public.playblox_catalog_categories(slug,name,kind,storefront_group,is_published) values
      ('qa-gamepass','QA Gamepass','game_item','gamepass',true),
      ('qa-robux','QA Robux','robux','robux',true),
      ('qa-hidden-cat','QA Hidden','game_item','items',false);
      insert into public.playblox_robux_methods(code,name,description,recipient_type,is_published) values
      ('qa-method','QA Method','Test only','username',true),
      ('qa-hidden-method','QA Hidden Method','Test only','voucher',false);
      insert into public.playblox_products(slug,kind,category_id,game_id,name,description,price_idr,is_published)
      select 'qa-visible','game_item',c.id,g.id,'QA Visible','Test only',100,true
      from public.playblox_catalog_categories c, public.playblox_games g where c.slug='qa-gamepass' and g.slug='qa-game';
      insert into public.playblox_products(slug,kind,category_id,game_id,name,description,price_idr,is_published)
      select 'qa-hidden-game','game_item',c.id,g.id,'QA Hidden Game','Test only',100,true
      from public.playblox_catalog_categories c, public.playblox_games g where c.slug='qa-gamepass' and g.slug='qa-draft';
      insert into public.playblox_products(slug,kind,category_id,game_id,name,description,price_idr,is_published)
      select 'qa-hidden-category','game_item',c.id,g.id,'QA Hidden Category','Test only',100,true
      from public.playblox_catalog_categories c, public.playblox_games g where c.slug='qa-hidden-cat' and g.slug='qa-game';
      insert into public.playblox_products(slug,kind,category_id,game_id,name,description,price_idr)
      select 'qa-draft-product','game_item',c.id,g.id,'QA Draft Product','Test only',100
      from public.playblox_catalog_categories c, public.playblox_games g where c.slug='qa-gamepass' and g.slug='qa-game';
      insert into public.playblox_products(slug,kind,category_id,robux_method_id,robux_amount,name,description,price_idr,is_published)
      select 'qa-robux-visible','robux',c.id,m.id,100,'QA Robux','Test only',100,true
      from public.playblox_catalog_categories c, public.playblox_robux_methods m where c.slug='qa-robux' and m.code='qa-method';
      insert into public.playblox_products(slug,kind,category_id,robux_method_id,robux_amount,name,description,price_idr,is_published)
      select 'qa-robux-hidden','robux',c.id,m.id,100,'QA Robux Hidden','Test only',100,true
      from public.playblox_catalog_categories c, public.playblox_robux_methods m where c.slug='qa-robux' and m.code='qa-hidden-method';
      insert into public.playblox_homepage_banners(slug,label,title,description,cta,target_type,game_id,is_published)
      select 'qa-visible-banner','QA','QA title','Test only','QA CTA','game',g.id,true
      from public.playblox_games g where g.slug='qa-game';
      insert into public.playblox_homepage_banners(slug,label,title,description,cta,target_type,game_id,is_published)
      select 'qa-hidden-banner','QA','QA title','Test only','QA CTA','game',g.id,true
      from public.playblox_games g where g.slug='qa-draft';
      insert into public.playblox_homepage_banners(slug,label,title,description,cta,target_type,is_published,starts_at,ends_at) values
      ('qa-robux-banner','QA','QA title','Test only','QA CTA','robux',true,null,null),
      ('qa-future-banner','QA','QA title','Test only','QA CTA','robux',true,now()+interval '1 day',null),
      ('qa-expired-banner','QA','QA title','Test only','QA CTA','robux',true,null,now()-interval '1 day'),
      ('qa-draft-banner','QA','QA title','Test only','QA CTA','robux',false,null,null);
      insert into public.playblox_announcements(slug,message,is_published,starts_at,ends_at) values
      ('qa-visible-message','Test only',true,null,null),
      ('qa-draft-message','Test only',false,null,null),
      ('qa-future-message','Test only',true,now()+interval '1 day',null),
      ('qa-expired-message','Test only',true,null,now()-interval '1 day');
    `);

    await t.test(
      "anon and authenticated can read only published and eligible rows",
      async () => {
        for (const role of ["anon", "authenticated"])
          await asRole(role, async () => {
            assert.deepEqual(await slugs("playblox_games"), ["qa-game"]);
            assert.deepEqual(await slugs("playblox_catalog_categories"), [
              "qa-gamepass",
              "qa-robux",
            ]);
            assert.deepEqual(
              (
                await q(
                  "select code from public.playblox_robux_methods order by code",
                )
              ).rows.map((r) => r.code),
              ["qa-method"],
            );
            assert.deepEqual(await slugs("playblox_products"), [
              "qa-robux-visible",
              "qa-visible",
            ]);
            assert.deepEqual(await slugs("playblox_homepage_banners"), [
              "qa-robux-banner",
              "qa-visible-banner",
            ]);
            assert.deepEqual(await slugs("playblox_announcements"), [
              "qa-visible-message",
            ]);
          });
      },
    );

    await t.test(
      "all six tables reject anonymous/customer insert update delete truncate",
      async () => {
        for (const role of ["anon", "authenticated"])
          await asRole(role, async () => {
            for (const table of tables) {
              await fail(`insert into public.${table} default values`, "42501");
              await fail(
                `update public.${table} set is_published=false`,
                "42501",
              );
              await fail(`delete from public.${table}`, "42501");
              await fail(`truncate public.${table}`, "42501");
            }
          });
      },
    );

    await t.test(
      "unpublishing parents hides related products and banners",
      async () => {
        await q(
          "update public.playblox_games set is_published=false where slug='qa-game'",
        );
        await q(
          "update public.playblox_robux_methods set is_published=false where code='qa-method'",
        );
        await asRole("anon", async () => {
          assert.deepEqual(await slugs("playblox_products"), []);
          assert.deepEqual(await slugs("playblox_homepage_banners"), []);
        });
        await q(
          "update public.playblox_games set is_published=true where slug='qa-game'",
        );
        await q(
          "update public.playblox_robux_methods set is_published=true where code='qa-method'",
        );
      },
    );

    await t.test(
      "constraints reject invalid price, kind, duplicate SKU, unsafe art, schedules and invalid custom config",
      async () => {
        await fail(
          "update public.playblox_products set price_idr=0 where slug='qa-visible'",
          "23514",
        );
        await fail(
          "update public.playblox_products set price_idr=-1 where slug='qa-visible'",
          "23514",
        );
        await fail(
          "update public.playblox_products set game_id=null where slug='qa-visible'",
          "23514",
        );
        await fail(
          "update public.playblox_products set robux_amount=100 where slug='qa-visible'",
          "23514",
        );
        await fail(
          "update public.playblox_products set category_id=(select id from public.playblox_catalog_categories where slug='qa-robux') where slug='qa-visible'",
          "23503",
        );
        await fail(
          "insert into public.playblox_products(slug,kind,category_id,robux_method_id,robux_amount,name,description,price_idr) select 'qa-duplicate','robux',category_id,robux_method_id,robux_amount,name,description,price_idr from public.playblox_products where slug='qa-robux-visible'",
          "23505",
        );
        await fail(
          "update public.playblox_games set featured_rank=1 where slug='qa-draft'",
          "23505",
        );
        await fail(
          "update public.playblox_games set art_path='/art/../private.txt' where slug='qa-game'",
          "23514",
        );
        await fail(
          "update public.playblox_games set art_path='https://example.com/image.webp' where slug='qa-game'",
          "23514",
        );
        await fail(
          "update public.playblox_homepage_banners set background_color='url(other)' where slug='qa-visible-banner'",
          "23514",
        );
        await fail(
          "update public.playblox_announcements set starts_at=now(),ends_at=now() where slug='qa-visible-message'",
          "23514",
        );
        await fail(
          "update public.playblox_robux_methods set custom_amount_enabled=true where code='qa-method'",
          "23514",
        );
        await fail(
          "update public.playblox_robux_methods set sla_min_days=3 where code='qa-method'",
          "23514",
        );
        await fail(
          "update public.playblox_robux_methods set recipient_type='password' where code='qa-method'",
          "23514",
        );
        await fail("delete from public.playblox_games where slug='qa-game'", [
          "23503",
          "23001",
        ]);
        await q(
          "update public.playblox_robux_methods set custom_amount_enabled=true,custom_min_amount=100,custom_max_amount=5000,custom_step=1,custom_unit_price_idr=120 where code='qa-method'",
        );
        await q(
          "update public.playblox_games set art_source='storage',art_path='games/qa-game/v1.webp' where slug='qa-game'",
        );
      },
    );

    await t.test(
      "owner edits update timestamps; migration rerun never overwrites data",
      async () => {
        const before = (
          await q(
            "select updated_at from public.playblox_products where slug='qa-visible'",
          )
        ).rows[0].updated_at;
        await new Promise((resolve) => setTimeout(resolve, 5));
        await q(
          "update public.playblox_products set price_idr=200 where slug='qa-visible'",
        );
        const after = (
          await q(
            "select updated_at,price_idr from public.playblox_products where slug='qa-visible'",
          )
        ).rows[0];
        assert.ok(new Date(after.updated_at) > new Date(before));
        assert.equal(after.price_idr, 200);
        await assert.rejects(exec(migration));
        // PostgreSQL marks a failed explicit transaction aborted; rollback before verifying.
        await exec("rollback");
        assert.equal(
          (
            await q(
              "select price_idr from public.playblox_products where slug='qa-visible'",
            )
          ).rows[0].price_idr,
          200,
        );
      },
    );
  } finally {
    await db.close();
  }
});
