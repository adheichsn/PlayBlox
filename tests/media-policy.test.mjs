import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const migration = await fs.readFile(
  new URL(
    "../supabase/migrations/20261228000000_playblox_media_foundation.sql",
    import.meta.url,
  ),
  "utf8",
);
const verification = await fs.readFile(
  new URL("../supabase/verify/verify_media.sql", import.meta.url),
  "utf8",
);
test("storage guard blocks broad customer policies only for artwork bucket", async () => {
  const db = new PGlite();
  try {
    // Model storage metadata and roles; not the real Storage HTTP service.
    await db.exec(`
      create role anon nologin; create role authenticated nologin;
      create schema storage;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id int primary key,bucket_id text,name text);
      alter table storage.buckets enable row level security;
      alter table storage.objects enable row level security;
      grant usage on schema storage to anon,authenticated;
      grant select,insert,update,delete on all tables in schema storage to anon,authenticated;
      create policy unsafe_wide_bucket on storage.buckets for all to anon,authenticated using(true) with check(true);
      create policy unsafe_wide_object on storage.objects for all to anon,authenticated using(true) with check(true);
      insert into storage.buckets values ('other','other',false,5000000,array['image/png']);
      insert into storage.objects values (2,'other','other.png');
    `);
    await assert.rejects(db.exec(migration), /Create playblox-art/);
    await db.exec("rollback");
    await db.exec(`insert into storage.buckets values ('playblox-art','playblox-art',true,5242880,array['image/webp','image/png','image/jpeg','image/avif','image/gif']);
      insert into storage.objects values (1,'playblox-art','qa.png');`);
    await db.exec(migration);
    const {
      rows: [audit],
    } = await db.query(verification);
    assert.ok(
      Object.values(audit).every((v) => v === true),
      JSON.stringify(audit),
    );
    for (const role of ["anon", "authenticated"]) {
      await db.exec("set role " + role);
      assert.deepEqual(
        (await db.query("select id from storage.buckets order by id")).rows,
        [{ id: "other" }],
      );
      assert.deepEqual(
        (await db.query("select id from storage.objects")).rows,
        [{ id: 2 }],
      );
      await assert.rejects(
        db.query(
          "insert into storage.objects values (3,'playblox-art','bad.png')",
        ),
      );
      await assert.rejects(
        db.query(
          "update storage.objects set bucket_id='playblox-art' where id=2",
        ),
      );
      assert.equal(
        (
          await db.query(
            "update storage.objects set name='changed' where id=1 returning id",
          )
        ).rows.length,
        0,
      );
      assert.equal(
        (await db.query("delete from storage.objects where id=1 returning id"))
          .rows.length,
        0,
      );
      assert.equal(
        (
          await db.query(
            "delete from storage.buckets where id='playblox-art' returning id",
          )
        ).rows.length,
        0,
      );
      await db.exec("reset role");
    }
    assert.equal(
      (await db.query("select count(*)::int as n from storage.objects")).rows[0]
        .n,
      2,
    );
  } finally {
    await db.close();
  }
});
