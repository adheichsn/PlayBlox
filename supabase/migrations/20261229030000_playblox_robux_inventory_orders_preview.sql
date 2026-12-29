-- V1.3D.2 | Owner-only, simulation-only Robux order inventory.
-- No real orders, payment, transfer, customer registration, seeds or reset.
begin;

alter table playblox_private.robux_preview_state
  add column low_stock_threshold integer not null default 500
  check (low_stock_threshold >= 0);

create table playblox_private.robux_test_orders (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  invoice text generated always as ('PBX-T-' || upper(substr(replace(id::text,'-',''),1,12))) stored unique,
  mode text not null default 'simulation' check (mode='simulation'),
  customer_scenario text not null check (customer_scenario in ('guest','account')),
  customer_user_id uuid references auth.users(id) on delete restrict check (customer_user_id is null),
  recipient_username text generated always as ('TEST_' || upper(substr(replace(id::text,'-',''),1,10))) stored,
  recipient_user_id bigint check (recipient_user_id is null),
  method text not null default 'username' check (method='username'),
  -- Snapshot survives product/catalog edits and deletion, never trusts price from client.
  package_id uuid,
  selection text not null check (selection in ('fixed','custom')),
  product_name text not null check (char_length(product_name) between 1 and 140),
  amount integer not null check (amount between 1 and 1000000),
  price_idr integer not null check (price_idr > 0),
  status text not null default 'awaiting_simulated_payment'
    check (status in ('awaiting_simulated_payment','simulated_processing','simulated_completed','cancelled','expired')),
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  expires_at timestamptz not null,
  check (expires_at > created_at),
  check ((selection='fixed' and package_id is not null) or (selection='custom' and package_id is null))
);
create table playblox_private.robux_test_order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references playblox_private.robux_test_orders(id) on delete restrict,
  version integer not null check (version >= 1),
  from_status text,
  to_status text not null check(to_status in ('awaiting_simulated_payment','simulated_processing','simulated_completed','cancelled','expired')),
  reservation_delta integer not null,
  actor_user_id uuid, -- owner at the time of action; null for system expiry
  created_at timestamptz not null,
  unique(order_id, version)
);
alter table playblox_private.robux_test_orders enable row level security;
alter table playblox_private.robux_test_order_events enable row level security;
revoke all on playblox_private.robux_test_orders, playblox_private.robux_test_order_events from public, anon, authenticated;
create index robux_test_orders_recent_idx on playblox_private.robux_test_orders(created_at desc,id desc);
create index robux_test_orders_reservation_idx on playblox_private.robux_test_orders(status,expires_at) where status in ('awaiting_simulated_payment','simulated_processing');

-- All mutations that affect the inventory serialize on the existing singleton.
-- Internal helpers are never exposed to public clients.
create function playblox_private.robux_lock_inventory() returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into playblox_private.robux_preview_state(singleton) values(true) on conflict do nothing;
  perform 1 from playblox_private.robux_preview_state where singleton for update;
end $$;
create function playblox_private.robux_expire_test_orders(p_now timestamptz) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  with changed as (
    update playblox_private.robux_test_orders
    set status='expired',version=version+1,updated_at=p_now
    where status='awaiting_simulated_payment' and expires_at <= p_now
    returning id,version,amount
  )
  insert into playblox_private.robux_test_order_events(order_id,version,from_status,to_status,reservation_delta,actor_user_id,created_at)
  select id,version,'awaiting_simulated_payment','expired',-amount,null,p_now from changed;
  get diagnostics n = row_count;
  return n;
end $$;
create function playblox_private.robux_reserved_at(p_now timestamptz) returns bigint
language sql stable security definer set search_path = '' as $$
 select coalesce(sum(amount),0)::bigint from playblox_private.robux_test_orders
 where status='simulated_processing' or (status='awaiting_simulated_payment' and expires_at > p_now)
$$;
revoke all on function playblox_private.robux_lock_inventory(), playblox_private.robux_expire_test_orders(timestamptz), playblox_private.robux_reserved_at(timestamptz) from public,anon,authenticated;

-- Preserve V1.3D.1 stock journal and public shape. Guard old adjustment entrypoint
-- so a negative adjustment cannot leave active test reservations uncovered.
create or replace function public.playblox_adjust_robux_stock(p_delta integer,p_reason text) returns integer
language plpgsql security definer set search_path = '' as $$
declare next_balance bigint; reserved bigint; t timestamptz;
begin
 if not public.playblox_is_admin() then raise exception 'Owner required' using errcode='42501'; end if;
 if p_delta is null or p_delta=0 or p_reason is null or char_length(btrim(p_reason)) not between 1 and 200 then
  raise exception 'Invalid adjustment' using errcode='22023';
 end if;
 perform playblox_private.robux_lock_inventory();
 t:=clock_timestamp();
 perform playblox_private.robux_expire_test_orders(t);
 reserved:=playblox_private.robux_reserved_at(t);
 select stock::bigint + p_delta::bigint into next_balance from playblox_private.robux_preview_state where singleton;
 if next_balance < reserved or next_balance > 2147483647 then raise exception 'Stock below active reservation or outside range' using errcode='22023'; end if;
 update playblox_private.robux_preview_state set stock=next_balance::integer,updated_at=t where singleton;
 insert into playblox_private.robux_stock_journal(delta,balance,reason) values(p_delta,next_balance::integer,btrim(p_reason));
 return next_balance::integer;
end $$;

create function public.playblox_create_robux_test_order(p_request_id uuid,p_scenario text,p_package_id uuid,p_custom_amount integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 old_order playblox_private.robux_test_orders%rowtype;
 new_id uuid; new_invoice text; n integer; price bigint; name_snapshot text;
 stock_amount integer; stopped boolean; t timestamptz;
begin
 if not public.playblox_is_admin() then raise exception 'Owner required' using errcode='42501'; end if;
 if p_request_id is null or p_scenario is null or p_scenario not in ('guest','account')
   or ((p_package_id is null) = (p_custom_amount is null))
   or (p_custom_amount is not null and p_custom_amount not between 1 and 1000000) then
   raise exception 'Invalid order request' using errcode='22023';
 end if;
 perform playblox_private.robux_lock_inventory();
 t:=clock_timestamp();
 perform playblox_private.robux_expire_test_orders(t);
 select * into old_order from playblox_private.robux_test_orders where request_id=p_request_id;
 if found then
   if old_order.customer_scenario<>p_scenario or old_order.package_id is distinct from p_package_id
      or (p_package_id is null and old_order.amount is distinct from p_custom_amount) then
    raise exception 'Request key already used with different input' using errcode='22023';
   end if;
   return jsonb_build_object('id',old_order.id,'invoice',old_order.invoice,'reused',true);
 end if;
 select stock,maintenance into stock_amount,stopped from playblox_private.robux_preview_state where singleton;
 if stopped then raise exception 'Maintenance' using errcode='P0001'; end if;
 if p_package_id is not null then
  select p.robux_amount,p.price_idr,p.name into n,price,name_snapshot
  from public.playblox_products p
  join public.playblox_robux_methods m on m.id=p.robux_method_id
  join public.playblox_catalog_categories c on c.id=p.category_id
  where p.id=p_package_id and p.kind='robux' and p.is_published and p.availability='preview'
   and m.code='username' and m.recipient_type='username' and m.is_published
   and c.kind='robux' and c.is_published;
 else
  select p_custom_amount,p_custom_amount::bigint*m.custom_unit_price_idr,'Nominal custom' into n,price,name_snapshot
  from public.playblox_robux_methods m
  where m.code='username' and m.recipient_type='username' and m.is_published and m.custom_amount_enabled
   and p_custom_amount between m.custom_min_amount and m.custom_max_amount
   and (p_custom_amount-m.custom_min_amount)%m.custom_step=0;
 end if;
 if n is null or n not between 1 and 1000000 or price is null or price not between 1 and 2147483647 then
  raise exception 'Invalid or unpublished catalog selection' using errcode='22023';
 end if;
 if stock_amount::bigint-playblox_private.robux_reserved_at(t)<n then
  raise exception 'Insufficient preview inventory' using errcode='23514';
 end if;
 insert into playblox_private.robux_test_orders(request_id,customer_scenario,package_id,selection,product_name,amount,price_idr,created_at,updated_at,expires_at)
 values(p_request_id,p_scenario,p_package_id,case when p_package_id is null then 'custom' else 'fixed' end,name_snapshot,n,price::integer,t,t,t+interval '15 minutes')
 returning id,invoice into new_id,new_invoice;
 insert into playblox_private.robux_test_order_events(order_id,version,from_status,to_status,reservation_delta,actor_user_id,created_at)
 values(new_id,1,null,'awaiting_simulated_payment',n,auth.uid(),t);
 return jsonb_build_object('id',new_id,'invoice',new_invoice,'reused',false);
end $$;

create function public.playblox_transition_robux_test_order(p_id uuid,p_version integer,p_action text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o playblox_private.robux_test_orders%rowtype; dest text; t timestamptz; delta integer:=0;
begin
 if not public.playblox_is_admin() then raise exception 'Owner required' using errcode='42501'; end if;
 if p_id is null or p_version is null or p_version<1 or p_action is null or p_action not in ('simulate_payment','simulate_complete','cancel') then
  raise exception 'Invalid transition' using errcode='22023';
 end if;
 perform playblox_private.robux_lock_inventory();
 t:=clock_timestamp();
 perform playblox_private.robux_expire_test_orders(t);
 select * into o from playblox_private.robux_test_orders where id=p_id;
 if not found or o.version<>p_version then raise exception 'Order changed or expired' using errcode='40001'; end if;
 if p_action='simulate_payment' and o.status='awaiting_simulated_payment' then dest:='simulated_processing';
 elsif p_action='simulate_complete' and o.status='simulated_processing' then dest:='simulated_completed'; delta:=-o.amount;
 elsif p_action='cancel' and o.status in ('awaiting_simulated_payment','simulated_processing') then dest:='cancelled'; delta:=-o.amount;
 else raise exception 'Invalid state transition' using errcode='22023';
 end if;
 update playblox_private.robux_test_orders set status=dest,version=version+1,updated_at=t where id=p_id;
 insert into playblox_private.robux_test_order_events(order_id,version,from_status,to_status,reservation_delta,actor_user_id,created_at)
 values(o.id,o.version+1,o.status,dest,delta,auth.uid(),t);
 -- Simulation completion releases the hold; it never debits the recorded stock or reports a transfer.
 return jsonb_build_object('id',o.id,'status',dest,'version',o.version+1);
end $$;

create function public.playblox_sweep_robux_test_orders() returns integer
language plpgsql security definer set search_path = '' as $$
begin
 if not public.playblox_is_admin() then raise exception 'Owner required' using errcode='42501'; end if;
 perform playblox_private.robux_lock_inventory();
 return playblox_private.robux_expire_test_orders(clock_timestamp());
end $$;
create function public.playblox_set_robux_low_stock_threshold(p_threshold integer) returns integer
language plpgsql security definer set search_path = '' as $$
begin
 if not public.playblox_is_admin() then raise exception 'Owner required' using errcode='42501'; end if;
 if p_threshold is null or p_threshold<0 then raise exception 'Invalid threshold' using errcode='22023'; end if;
 perform playblox_private.robux_lock_inventory();
 perform playblox_private.robux_expire_test_orders(clock_timestamp());
 update playblox_private.robux_preview_state set low_stock_threshold=p_threshold,updated_at=clock_timestamp() where singleton;
 return p_threshold;
end $$;

-- A single read statement gives a consistent snapshot of counts, reservations,
-- catalogue options, page rows and events. Expired holds stop counting immediately
-- on reads without a background scheduler; write/sweep persists the expiry event.
create function public.playblox_robux_test_order_snapshot(p_status text default 'all',p_query text default '',p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t timestamptz:=statement_timestamp();
begin
 if not public.playblox_is_admin() then raise exception 'Owner required' using errcode='42501'; end if;
 if p_status is null or p_status not in ('all','awaiting_simulated_payment','simulated_processing','simulated_completed','cancelled','expired')
  or p_query is null or length(p_query)>40 or p_query !~ '^[A-Za-z0-9-]*$'
  or p_page is null or p_page not between 1 and 100000 then raise exception 'Invalid filter' using errcode='22023'; end if;
 return (
 with effective as (
  select o.*,case when status='awaiting_simulated_payment' and expires_at <= t then 'expired' else status end as effective_status
  from playblox_private.robux_test_orders o
 ), stats as (
  select count(*) as total,count(*) filter(where effective_status='simulated_completed') as completed,
   coalesce(sum(amount) filter(where effective_status='simulated_completed'),0) as simulated_amount,
   count(*) filter(where status<>effective_status) as pending_expiry,
   count(*) filter(where effective_status='awaiting_simulated_payment') as waiting,
   count(*) filter(where effective_status='simulated_processing') as processing,
   coalesce(sum(amount) filter(where effective_status in ('awaiting_simulated_payment','simulated_processing')),0) as reserved
  from effective
 ), filtered as (
  select * from effective where (p_status='all' or effective_status=p_status) and invoice like '%'||upper(p_query)||'%'
 ), page_rows as (
  select * from filtered order by created_at desc,id desc limit 20 offset ((p_page-1)*20)
 ), stock_state as (
  select coalesce((select stock from playblox_private.robux_preview_state where singleton),0) as stock,
   coalesce((select maintenance from playblox_private.robux_preview_state where singleton),false) as maintenance,
   coalesce((select low_stock_threshold from playblox_private.robux_preview_state where singleton),500) as threshold
 )
 select jsonb_build_object(
  'mode','simulation','now',t,'page',p_page,'filtered_count',(select count(*) from filtered),
  'stock',s.stock,'reserved',a.reserved,'available',s.stock-a.reserved,'threshold',s.threshold,'maintenance',s.maintenance,
  'total',a.total,'completed',a.completed,'simulated_amount',a.simulated_amount,'pending_expiry',a.pending_expiry,'waiting',a.waiting,'processing',a.processing,
  'orders',coalesce((select jsonb_agg(jsonb_build_object(
    'id',o.id,'invoice',o.invoice,'customer_scenario',o.customer_scenario,'recipient_username',o.recipient_username,
    'selection',o.selection,'product_name',o.product_name,'amount',o.amount,'price_idr',o.price_idr,
    'status',o.effective_status,'version',o.version,'created_at',o.created_at,'updated_at',o.updated_at,'expires_at',o.expires_at,
    'expiry_pending',o.status<>o.effective_status,
    'events',coalesce((select jsonb_agg(jsonb_build_object('version',e.version,'from_status',e.from_status,'to_status',e.to_status,'reservation_delta',e.reservation_delta,'created_at',e.created_at) order by e.version) from playblox_private.robux_test_order_events e where e.order_id=o.id),'[]'::jsonb)
  ) order by o.created_at desc,o.id desc) from page_rows o),'[]'::jsonb),
  'packages',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'amount',p.robux_amount,'price_idr',p.price_idr) order by p.sort_order,p.robux_amount) from (
   select p.id,p.name,p.robux_amount,p.price_idr,p.sort_order from public.playblox_products p
   join public.playblox_robux_methods m on m.id=p.robux_method_id
   join public.playblox_catalog_categories c on c.id=p.category_id
   where p.kind='robux' and p.is_published and p.availability='preview' and c.kind='robux' and c.is_published and m.code='username' and m.recipient_type='username' and m.is_published
   order by p.sort_order,p.robux_amount,p.id limit 201
  ) p),'[]'::jsonb),
  'custom',(select jsonb_build_object('min',m.custom_min_amount,'max',m.custom_max_amount,'step',m.custom_step,'rate',m.custom_unit_price_idr)
   from public.playblox_robux_methods m where m.code='username' and m.recipient_type='username' and m.is_published and m.custom_amount_enabled)
 ) from stats a cross join stock_state s
 );
end $$;

revoke all on function public.playblox_create_robux_test_order(uuid,text,uuid,integer),public.playblox_transition_robux_test_order(uuid,integer,text),public.playblox_sweep_robux_test_orders(),public.playblox_set_robux_low_stock_threshold(integer),public.playblox_robux_test_order_snapshot(text,text,integer) from public,anon,authenticated;
grant execute on function public.playblox_create_robux_test_order(uuid,text,uuid,integer),public.playblox_transition_robux_test_order(uuid,integer,text),public.playblox_sweep_robux_test_orders(),public.playblox_set_robux_low_stock_threshold(integer),public.playblox_robux_test_order_snapshot(text,text,integer) to authenticated;
-- Explicitly retain the restricted stock RPC grant after replacement.
revoke all on function public.playblox_adjust_robux_stock(integer,text) from public,anon,authenticated;
grant execute on function public.playblox_adjust_robux_stock(integer,text) to authenticated;
commit;
