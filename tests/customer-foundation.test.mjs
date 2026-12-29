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
test("Customer profiles private and identity-bound; guest/owner/unverified/anonymous denied; existing owner and order permissions preserved", async () => {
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
    const verify = (
      await query(await load("verify/verify_customer_foundation.sql"))
    ).rows[0];
    assert.equal(Object.keys(verify).length, 9);
    for (const [k, v] of Object.entries(verify)) assert.equal(v, true, k);
    assert.equal(
      Number(
        (await query("select count(*) from playblox_private.customer_profiles"))
          .rows[0].count,
      ),
      0,
    );
    await role("anon");
    await fail("select public.playblox_customer_profile()", "42501");
    await fail(
      "select public.playblox_save_customer_contact('+6281234567890')",
      "42501",
    );
    await fail("select * from playblox_private.customer_profiles", "42501");
    await role("authenticated", owner);
    assert.equal(await rpc("playblox_is_admin"), true);
    await fail("select public.playblox_customer_profile()", "42501");
    await fail(
      "select public.playblox_save_customer_contact('+6281234567890')",
      "42501",
    );
    assert.ok(await rpc("playblox_robux_test_order_snapshot", ["all", "", 1]));
    for (const id of [unverified, anonymous, ""]) {
      await role("authenticated", id);
      await fail("select public.playblox_customer_profile()", "42501");
      await fail(
        "select public.playblox_save_customer_contact('+6281234567890')",
        "42501",
      );
    }
    await role("authenticated", a);
    assert.equal(await rpc("playblox_is_admin"), false);
    assert.deepEqual(await rpc("playblox_customer_profile"), {
      whatsapp: null,
    });
    for (const bad of [
      "081234567890",
      "+447123456789",
      "+628012345678",
      "+628123456789012345",
      "garbage",
    ])
      await assert.rejects(
        rpc("playblox_save_customer_contact", [bad]),
        (e) => e.code === "22023",
      );
    assert.deepEqual(
      await rpc("playblox_save_customer_contact", ["+6281234567890"]),
      { whatsapp: "+6281234567890" },
    );
    await fail("select * from playblox_private.customer_profiles", "42501");
    await fail("select public.playblox_admin_overview()", "42501");
    await fail(
      "select public.playblox_robux_test_order_snapshot('all','',1)",
      "42501",
    );
    await fail("select playblox_private.require_customer()", "42501");
    await role("authenticated", b);
    assert.deepEqual(await rpc("playblox_customer_profile"), {
      whatsapp: null,
    });
    assert.deepEqual(
      await rpc("playblox_save_customer_contact", ["+6289876543210"]),
      { whatsapp: "+6289876543210" },
    );
    await role("authenticated", a);
    assert.deepEqual(await rpc("playblox_customer_profile"), {
      whatsapp: "+6281234567890",
    });
    assert.deepEqual(await rpc("playblox_save_customer_contact", [null]), {
      whatsapp: null,
    });
    await role("authenticated", b);
    assert.deepEqual(await rpc("playblox_customer_profile"), {
      whatsapp: "+6289876543210",
    });
    await exec("reset role");
    await query("delete from auth.users where id=$1", [b]);
    assert.equal(
      Number(
        (await query("select count(*) from playblox_private.customer_profiles"))
          .rows[0].count,
      ),
      1,
    );
  } finally {
    await db.close();
  }
});
