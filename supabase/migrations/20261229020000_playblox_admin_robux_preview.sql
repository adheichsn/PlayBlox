-- V1.3D.1: preview-only direct username catalog and manual stock journal.
-- Apply once after V1.3C; no seeds, paid orders, or fulfillment.
begin;
create policy public_robux_method_read_guard on public.playblox_robux_methods as restrictive for select to anon using (is_published);
grant insert (code,recipient_type,name,description,is_published,custom_amount_enabled,custom_min_amount,custom_max_amount,custom_step,custom_unit_price_idr),
 update (name,description,is_published,custom_amount_enabled,custom_min_amount,custom_max_amount,custom_step,custom_unit_price_idr)
 on public.playblox_robux_methods to authenticated;
do $$
declare scope text := '(code = ''username'' and recipient_type = ''username'' and (select public.playblox_is_admin()))';
begin
 execute format('create policy owner_robux_method_read on public.playblox_robux_methods for select to authenticated using (%s)',scope);
 execute format('create policy owner_robux_method_read_guard on public.playblox_robux_methods as restrictive for select to authenticated using (is_published or %s)',scope);
 execute format('create policy owner_robux_method_insert on public.playblox_robux_methods for insert to authenticated with check (%s)',scope);
 execute format('create policy owner_robux_method_insert_guard on public.playblox_robux_methods as restrictive for insert to authenticated with check (%s)',scope);
 execute format('create policy owner_robux_method_update on public.playblox_robux_methods for update to authenticated using (%s) with check (%s)',scope,scope);
 execute format('create policy owner_robux_method_update_guard on public.playblox_robux_methods as restrictive for update to authenticated using (%s) with check (%s)',scope,scope);
end $$;

grant insert (robux_method_id,robux_amount), update (robux_method_id,robux_amount)
 on public.playblox_products to authenticated;
do $$
declare
  direct text := '(kind = ''robux'' and exists (select 1 from public.playblox_robux_methods m where m.id = robux_method_id and m.code = ''username'' and m.recipient_type = ''username''))';
  scope text;
  writable text;
  visible text;
  p text;
begin
 scope := format('((select public.playblox_is_admin()) and (kind = ''game_item'' or %s))',direct);
 writable := format('(%s and (kind = ''game_item'' or (availability in (''preview'',''unavailable'') and stock_quantity is null)))',scope);
 select qual into strict visible from pg_policies where schemaname='public' and tablename='playblox_products' and policyname='playblox_products_public_read';
 execute format('alter policy owner_product_read on public.playblox_products using (%s)',scope);
 execute format('alter policy owner_product_read_guard on public.playblox_products using (%s or (%s))',scope,visible);
 foreach p in array array['owner_product_insert','owner_product_insert_guard'] loop
  execute format('alter policy %I on public.playblox_products with check (%s)',p,writable);
 end loop;
 foreach p in array array['owner_product_update','owner_product_update_guard'] loop
  execute format('alter policy %I on public.playblox_products using (%s) with check (%s)',p,scope,writable);
 end loop;
 foreach p in array array['owner_product_delete','owner_product_delete_guard'] loop
  execute format('alter policy %I on public.playblox_products using (%s)',p,scope);
 end loop;
end $$;

create table playblox_private.robux_preview_state (
  singleton boolean primary key default true check (singleton),
  stock integer not null default 0 check (stock >= 0),
  maintenance boolean not null default false,
  updated_at timestamptz not null default now()
);
create table playblox_private.robux_stock_journal (
  id uuid primary key default gen_random_uuid(),
  delta integer not null check (delta <> 0),
  balance integer not null check (balance >= 0),
  reason text not null check (char_length(btrim(reason)) between 1 and 200),
  created_at timestamptz not null default now()
);
alter table playblox_private.robux_preview_state enable row level security;
alter table playblox_private.robux_stock_journal enable row level security;
revoke all on table playblox_private.robux_preview_state, playblox_private.robux_stock_journal from public, anon, authenticated;
create index robux_stock_journal_recent on playblox_private.robux_stock_journal(created_at desc,id desc);

create function public.playblox_robux_public_status() returns jsonb
language sql stable security definer set search_path = '' as $$
 select jsonb_build_object('stock', coalesce((select stock from playblox_private.robux_preview_state where singleton),0),
 'maintenance', coalesce((select maintenance from playblox_private.robux_preview_state where singleton),false),
 'mode','preview')
$$;
create function public.playblox_robux_admin_stock() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
 if not public.playblox_is_admin() then raise exception 'Owner required' using errcode='42501'; end if;
 return public.playblox_robux_public_status() || jsonb_build_object('events',
 coalesce((select jsonb_agg(to_jsonb(j) order by j.created_at desc,j.id desc) from
 (select id,delta,balance,reason,created_at from playblox_private.robux_stock_journal order by created_at desc,id desc limit 20) j),'[]'::jsonb));
end $$;
create function public.playblox_adjust_robux_stock(p_delta integer,p_reason text) returns integer
language plpgsql security definer set search_path = '' as $$
declare next_balance bigint;
begin
 if not public.playblox_is_admin() then raise exception 'Owner required' using errcode='42501'; end if;
 if p_delta is null or p_delta = 0 or p_reason is null or char_length(btrim(p_reason)) not between 1 and 200 then
  raise exception 'Invalid adjustment' using errcode='22023';
 end if;
 insert into playblox_private.robux_preview_state(singleton) values(true) on conflict do nothing;
 select stock::bigint + p_delta::bigint into next_balance from playblox_private.robux_preview_state where singleton for update;
 if next_balance < 0 or next_balance > 2147483647 then raise exception 'Invalid stock balance' using errcode='22023'; end if;
 update playblox_private.robux_preview_state set stock=next_balance::integer,updated_at=now() where singleton;
 insert into playblox_private.robux_stock_journal(delta,balance,reason) values(p_delta,next_balance::integer,btrim(p_reason));
 return next_balance::integer;
end $$;
create function public.playblox_set_robux_maintenance(p_enabled boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
 if not public.playblox_is_admin() then raise exception 'Owner required' using errcode='42501'; end if;
 if p_enabled is null then raise exception 'Invalid status' using errcode='22023'; end if;
 insert into playblox_private.robux_preview_state(singleton,maintenance) values(true,p_enabled)
 on conflict(singleton) do update set maintenance=excluded.maintenance,updated_at=now();
 return p_enabled;
end $$;
revoke all on function public.playblox_robux_public_status(),public.playblox_robux_admin_stock(),public.playblox_adjust_robux_stock(integer,text),public.playblox_set_robux_maintenance(boolean) from public,anon,authenticated;
grant execute on function public.playblox_robux_public_status() to anon,authenticated;
grant execute on function public.playblox_robux_admin_stock(),public.playblox_adjust_robux_stock(integer,text),public.playblox_set_robux_maintenance(boolean) to authenticated;
commit;
