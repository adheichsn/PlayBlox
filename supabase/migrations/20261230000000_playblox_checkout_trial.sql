-- V1.3D.4: gated checkout drafts, not billing, payment or delivery.
begin;
create table playblox_private.checkout_trial_gate (
 singleton boolean primary key default true check(singleton),
 code_hash text not null check(code_hash ~ '^[0-9a-f]{64}$'),
 expires_at timestamptz not null,
 used integer not null default 0 check(used between 0 and 30)
);
create table playblox_private.checkout_trials (
 id uuid primary key default gen_random_uuid(),
 invoice text generated always as ('PBX-Q-' || upper(replace(id::text,'-',''))) stored unique,
 key_hash text not null unique check(key_hash ~ '^[0-9a-f]{64}$'),
 request_hash text not null check(request_hash ~ '^[0-9a-f]{64}$'),
 customer_user_id uuid references auth.users(id) on delete cascade,
 recipient text not null check(recipient ~ '^[A-Za-z0-9_]{3,20}$'),
 whatsapp text not null check(whatsapp ~ '^\+628[1-9][0-9]{7,10}$'),
 email text check(email is null or length(email)<=254),
 lines jsonb not null,
 total_idr bigint not null check(total_idr>0),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '24 hours')
);
create index checkout_trials_account_recent on playblox_private.checkout_trials(customer_user_id,created_at desc);
alter table playblox_private.checkout_trial_gate enable row level security;
alter table playblox_private.checkout_trials enable row level security;
revoke all on playblox_private.checkout_trial_gate,playblox_private.checkout_trials from public,anon,authenticated;

create function playblox_private.trial_digest(p text) returns text
language sql immutable set search_path='' as $$ select encode(sha256(convert_to(p,'UTF8')),'hex') $$;

-- Validate independent of client; use current published records, never client prices.
create function public.playblox_checkout_quote(p_lines jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare item jsonb; result jsonb:='[]'; qty integer; seen bigint; n integer;
 price bigint; total bigint:=0; changed boolean:=false; title text; k text;
 product public.playblox_products%rowtype; method public.playblox_robux_methods%rowtype;
 keys text[]:=array[]::text[]; available bigint; num integer;
begin
 if p_lines is null or jsonb_typeof(p_lines)<>'array' then raise exception 'Invalid selections' using errcode='22023'; end if;
 num:=jsonb_array_length(p_lines);
 if num not between 1 and 30 or length(p_lines::text)>12000 then raise exception 'Invalid selections' using errcode='22023'; end if;
 for item in select value from jsonb_array_elements(p_lines) loop
  if jsonb_typeof(item)<>'object' or coalesce(jsonb_typeof(item->'quantity'),'')<>'number'
    or coalesce(jsonb_typeof(item->'seenPrice'),'')<>'number'
    or coalesce(item->>'quantity','') !~ '^[0-9]{1,2}$' or coalesce(item->>'seenPrice','') !~ '^[0-9]{1,10}$'
  then raise exception 'Invalid selection' using errcode='22023'; end if;
  qty:=(item->>'quantity')::integer; seen:=(item->>'seenPrice')::bigint;
  if qty not between 1 and 99 or seen not between 1 and 2147483647 then raise exception 'Invalid quantity or price' using errcode='22023'; end if;
  n:=null;
  if item->>'kind'='product' then
   if coalesce(item->>'productId','') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then raise exception 'Invalid product' using errcode='22023'; end if;
   select p.* into product from public.playblox_products p
    join public.playblox_catalog_categories c on c.id=p.category_id and c.kind=p.kind and c.is_published
    where p.id=(item->>'productId')::uuid and p.is_published;
   if not found then raise exception 'Product unavailable' using errcode='P0001'; end if;
   k:='p:'||product.id::text; title:=product.name; price:=product.price_idr;
   if product.kind='game_item' then
    if product.availability<>'available' or (product.stock_quantity is not null and product.stock_quantity<qty)
      or not exists(select 1 from public.playblox_games g where g.id=product.game_id and g.is_published)
    then raise exception 'Product unavailable' using errcode='P0001'; end if;
   elsif product.kind='robux' then
    if product.availability<>'preview' or not exists(select 1 from public.playblox_robux_methods m where m.id=product.robux_method_id and m.code='username' and m.recipient_type='username' and m.is_published)
    then raise exception 'Robux unavailable' using errcode='P0001'; end if;
    n:=product.robux_amount;
   else raise exception 'Invalid product' using errcode='22023'; end if;
  elsif item->>'kind'='custom' then
   if coalesce(item->>'methodId','') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    or coalesce(jsonb_typeof(item->'amount'),'')<>'number' or coalesce(item->>'amount','') !~ '^[0-9]{1,7}$' then raise exception 'Invalid amount' using errcode='22023'; end if;
   n:=(item->>'amount')::integer;
   select m.* into method from public.playblox_robux_methods m where m.id=(item->>'methodId')::uuid and m.code='username' and m.recipient_type='username' and m.is_published and m.custom_amount_enabled;
   if not found or n not between method.custom_min_amount and method.custom_max_amount or (n-method.custom_min_amount)%method.custom_step<>0 then raise exception 'Robux unavailable' using errcode='P0001'; end if;
   k:='c:'||method.id::text||':'||n; title:='Robux custom'; price:=n::bigint*method.custom_unit_price_idr;
  else raise exception 'Invalid selection' using errcode='22023'; end if;
  if k=any(keys) then raise exception 'Duplicate selection' using errcode='22023'; end if;
  keys:=array_append(keys,k);
  if n is not null then
   if num<>1 or qty<>1 then raise exception 'Robux must be separate' using errcode='22023'; end if;
   select s.stock::bigint-playblox_private.robux_reserved_at(now()) into available from playblox_private.robux_preview_state s where s.singleton and not s.maintenance;
   if available is null or available<n then raise exception 'Robux unavailable' using errcode='P0001'; end if;
  end if;
  changed:=changed or seen<>price;
  total:=total+price*qty;
  result:=result||jsonb_build_array(jsonb_build_object('key',k,'name',title,'quantity',qty,'unit_price',price,'subtotal',price*qty,'robux',n));
 end loop;
 return jsonb_build_object('lines',result,'total_idr',total,'price_changed',changed);
end $$;

create function playblox_private.trial_view(t playblox_private.checkout_trials, include_contact boolean default false) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('invoice',t.invoice,'recipient',t.recipient,'lines',t.lines,'total_idr',t.total_idr,
 'created_at',t.created_at,'expires_at',t.expires_at,'status',case when t.expires_at<=now() then 'expired' else 'draft' end,
 'mode',case when t.customer_user_id is null then 'guest' else 'account' end)
 || case when include_contact then jsonb_build_object('whatsapp',t.whatsapp,'email',t.email) else '{}'::jsonb end
$$;

create function public.playblox_checkout_gate(p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not public.playblox_is_admin() then raise exception 'Owner required' using errcode='42501'; end if;
 if p_hash is null then delete from playblox_private.checkout_trial_gate;
 elsif p_hash ~ '^[0-9a-f]{64}$' then
  insert into playblox_private.checkout_trial_gate(singleton,code_hash,expires_at) values(true,p_hash,clock_timestamp()+interval '60 minutes')
  on conflict(singleton) do update set code_hash=excluded.code_hash,expires_at=excluded.expires_at,used=0;
 else raise exception 'Invalid hash' using errcode='22023'; end if;
 return jsonb_build_object('enabled',p_hash is not null);
end $$;

create function public.playblox_checkout_create(p_lines jsonb,p_recipient text,p_whatsapp text,p_email text,p_code text,p_key text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); g playblox_private.checkout_trial_gate%rowtype; t playblox_private.checkout_trials%rowtype;
 kh text; rh text; q jsonb;
begin
 if uid is not null then uid:=playblox_private.require_customer(); end if;
 if p_recipient is null or p_recipient !~ '^[A-Za-z0-9_]{3,20}$' or p_whatsapp is null or p_whatsapp !~ '^\+628[1-9][0-9]{7,10}$'
 or (p_email is not null and (length(p_email)>254 or p_email !~ '^[^[:space:]@<>]+@[^[:space:]@<>]+\.[^[:space:]@<>]+$' or p_email ~ '[[:cntrl:]]'))
 or p_code is null or p_code !~ '^[0-9a-f]{64}$' or p_key is null or p_key !~ '^[0-9a-f]{64}$'
 or p_lines is null or length(p_lines::text)>12000 then raise exception 'Invalid checkout' using errcode='22023'; end if;
 kh:=playblox_private.trial_digest(p_key);
 rh:=playblox_private.trial_digest(jsonb_build_array(p_lines,p_recipient,p_whatsapp,p_email)::text);
 -- Serialize submissions and gate rotation; retry of a prior request is harmless.
 perform pg_advisory_xact_lock(14273001);
 select * into t from playblox_private.checkout_trials where key_hash=kh;
 if found then
  if t.customer_user_id is distinct from uid or t.request_hash<>rh then raise exception 'Invalid retry' using errcode='22023'; end if;
  return playblox_private.trial_view(t);
 end if;
 select * into g from playblox_private.checkout_trial_gate where singleton for update;
 if not found or g.expires_at<=clock_timestamp() or g.used>=30 or g.code_hash<>playblox_private.trial_digest(p_code) then raise exception 'Trial access closed' using errcode='42501'; end if;
 if (select count(*) from playblox_private.checkout_trials)>=250 then raise exception 'Trial storage full' using errcode='P0001'; end if;
 q:=public.playblox_checkout_quote(p_lines);
 if (q->>'price_changed')::boolean then raise exception 'Price changed' using errcode='P0001'; end if;
 insert into playblox_private.checkout_trials(key_hash,request_hash,customer_user_id,recipient,whatsapp,email,lines,total_idr)
 values(kh,rh,uid,p_recipient,p_whatsapp,p_email,q->'lines',(q->>'total_idr')::bigint) returning * into t;
 update playblox_private.checkout_trial_gate set used=used+1 where singleton;
 return playblox_private.trial_view(t);
end $$;

create function public.playblox_checkout_track(p_invoice text,p_key text default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); t playblox_private.checkout_trials%rowtype;
begin
 if uid is not null then uid:=playblox_private.require_customer(); end if;
 if p_invoice is null or p_invoice !~ '^PBX-Q-[0-9A-F]{32}$' then return null; end if;
 select * into t from playblox_private.checkout_trials where invoice=p_invoice and
 ((customer_user_id is not null and customer_user_id=uid) or
 (customer_user_id is null and p_key ~ '^[0-9a-f]{64}$' and key_hash=playblox_private.trial_digest(p_key)));
 if not found then return null; end if;
 return playblox_private.trial_view(t);
end $$;

create function public.playblox_checkout_history() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=playblox_private.require_customer();
begin
 return coalesce((select jsonb_agg(playblox_private.trial_view(t) order by t.created_at desc)
 from (select * from playblox_private.checkout_trials where customer_user_id=uid order by created_at desc limit 30) t),'[]'::jsonb);
end $$;

create function public.playblox_checkout_owner() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare g playblox_private.checkout_trial_gate%rowtype;
begin
 if not public.playblox_is_admin() then raise exception 'Owner required' using errcode='42501'; end if;
 select * into g from playblox_private.checkout_trial_gate where singleton;
 return jsonb_build_object('enabled',coalesce(g.expires_at>now() and g.used<30,false),'expires_at',g.expires_at,'used',coalesce(g.used,0),
 'count',(select count(*) from playblox_private.checkout_trials),
 'drafts',coalesce((select jsonb_agg(playblox_private.trial_view(t,true) order by t.created_at desc)
 from (select * from playblox_private.checkout_trials order by created_at desc limit 30) t),'[]'::jsonb));
end $$;

create function public.playblox_checkout_purge() returns integer
language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if not public.playblox_is_admin() then raise exception 'Owner required' using errcode='42501'; end if;
 delete from playblox_private.checkout_trials where expires_at<=now();
 get diagnostics n=row_count; return n;
end $$;

revoke all on function playblox_private.trial_digest(text),playblox_private.trial_view(playblox_private.checkout_trials,boolean) from public,anon,authenticated;
revoke all on function public.playblox_checkout_quote(jsonb),public.playblox_checkout_create(jsonb,text,text,text,text,text),public.playblox_checkout_track(text,text),public.playblox_checkout_history(),public.playblox_checkout_gate(text),public.playblox_checkout_owner(),public.playblox_checkout_purge() from public,anon,authenticated;
grant execute on function public.playblox_checkout_quote(jsonb),public.playblox_checkout_create(jsonb,text,text,text,text,text),public.playblox_checkout_track(text,text) to anon,authenticated;
grant execute on function public.playblox_checkout_history(),public.playblox_checkout_gate(text),public.playblox_checkout_owner(),public.playblox_checkout_purge() to authenticated;
commit;
