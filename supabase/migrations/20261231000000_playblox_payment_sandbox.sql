-- PLAYBLOX V1.3D.5A: provider-neutral INTERNAL sandbox. Never receives funds.
-- No real gateway, provider webhook, QR payload, stock mutation or fulfillment.
begin;

create table playblox_private.payment_sandbox (
 id uuid primary key default gen_random_uuid(),
 trial_id uuid not null unique references playblox_private.checkout_trials(id) on delete cascade,
 reference text generated always as ('PBX-S-' || upper(replace(id::text,'-',''))) stored unique,
 amount_idr bigint not null check (amount_idr>0),
 currency text not null default 'IDR' check(currency='IDR'),
 provider text not null default 'internal_test' check(provider='internal_test'),
 method text not null default 'qris_simulation' check(method='qris_simulation'),
 state text not null default 'pending' check(state in ('pending','paid_test','failed_test','cancelled_test')),
 created_at timestamptz not null,
 expires_at timestamptz not null,
 updated_at timestamptz not null,
 check(expires_at>created_at)
);
create table playblox_private.payment_sandbox_events (
 event_id uuid primary key,
 payment_id uuid not null references playblox_private.payment_sandbox(id) on delete cascade,
 event_type text not null check(event_type in ('success','failure','cancel')),
 amount_idr bigint not null check(amount_idr>0),
 currency text not null check(currency='IDR'),
 result text not null check(result in ('applied','ignored_terminal','ignored_expired','ignored_amount')),
 from_state text not null check(from_state in ('pending','paid_test','failed_test','cancelled_test','expired')),
 to_state text not null check(to_state in ('pending','paid_test','failed_test','cancelled_test','expired')),
 actor_id uuid not null,
 created_at timestamptz not null
);
create index payment_sandbox_recent on playblox_private.payment_sandbox(created_at desc);
create index payment_sandbox_events_recent on playblox_private.payment_sandbox_events(payment_id,created_at desc);
alter table playblox_private.payment_sandbox enable row level security;
alter table playblox_private.payment_sandbox_events enable row level security;
revoke all on playblox_private.payment_sandbox,playblox_private.payment_sandbox_events from public,anon,authenticated;

create function playblox_private.sandbox_effective_state(p playblox_private.payment_sandbox, at_time timestamptz) returns text
language sql stable set search_path='' as $$
 select case when p.state='pending' and p.expires_at<=at_time then 'expired' else p.state end
$$;
create function playblox_private.sandbox_payment_view(p playblox_private.payment_sandbox) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',p.id,'reference',p.reference,'amount_idr',p.amount_idr,'currency',p.currency,
 'provider',p.provider,'method',p.method,'status',playblox_private.sandbox_effective_state(p,statement_timestamp()),
 'created_at',p.created_at,'expires_at',p.expires_at,'updated_at',p.updated_at)
$$;
-- Extend existing authorized draft views; payment is null for old drafts.
-- No payment metadata is accessible without the original account or guest key.
create or replace function playblox_private.trial_view(t playblox_private.checkout_trials, include_contact boolean default false) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('invoice',t.invoice,'recipient',t.recipient,'lines',t.lines,'total_idr',t.total_idr,
 'created_at',t.created_at,'expires_at',t.expires_at,'status',case when t.expires_at<=now() then 'expired' else 'draft' end,
 'mode',case when t.customer_user_id is null then 'guest' else 'account' end,
 'payment',(select playblox_private.sandbox_payment_view(p) from playblox_private.payment_sandbox p where p.trial_id=t.id))
 || case when include_contact then jsonb_build_object('whatsapp',t.whatsapp,'email',t.email) else '{}'::jsonb end
$$;

create function public.playblox_payment_sandbox_start(p_invoice text,p_key text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); t playblox_private.checkout_trials%rowtype; p playblox_private.payment_sandbox%rowtype;
 g playblox_private.checkout_trial_gate%rowtype; at_time timestamptz;
begin
 if uid is not null then uid:=playblox_private.require_customer(); end if;
 if p_invoice is null or p_invoice !~ '^PBX-Q-[0-9A-F]{32}$' then raise exception 'Draft not found' using errcode='42501'; end if;
 select * into t from playblox_private.checkout_trials where invoice=p_invoice and
 ((customer_user_id is not null and customer_user_id=uid) or
 (customer_user_id is null and p_key ~ '^[0-9a-f]{64}$' and key_hash=playblox_private.trial_digest(p_key)))
 for update;
 if not found then raise exception 'Draft not found' using errcode='42501'; end if;
 -- A draft row lock serializes concurrent creates. Reopening returns the same reference.
 select * into p from playblox_private.payment_sandbox where trial_id=t.id;
 if found then return playblox_private.sandbox_payment_view(p); end if;
 select * into g from playblox_private.checkout_trial_gate where singleton for share;
 at_time:=clock_timestamp();
 if not found or g.expires_at<=at_time or t.expires_at<=at_time then
  raise exception 'Trial session closed or draft expired' using errcode='42501';
 end if;
 insert into playblox_private.payment_sandbox(trial_id,amount_idr,created_at,expires_at,updated_at)
 values(t.id,t.total_idr,at_time,least(t.expires_at,at_time+interval '15 minutes'),at_time) returning * into p;
 return playblox_private.sandbox_payment_view(p);
end $$;

-- Only the verified single owner can submit synthetic provider events. No public webhook exists.
-- Payment amount is compared with an immutable checkout snapshot, never modified by an event.
create function public.playblox_payment_sandbox_event(p_payment uuid,p_event uuid,p_amount bigint,p_currency text,p_type text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p playblox_private.payment_sandbox%rowtype; e playblox_private.payment_sandbox_events%rowtype;
 at_time timestamptz; old_state text; next_state text; outcome text;
begin
 if not public.playblox_is_admin() then raise exception 'Owner required' using errcode='42501'; end if;
 if p_payment is null or p_event is null or p_amount is null or p_amount<=0 or p_amount>10000000000000
 or p_currency is distinct from 'IDR' or p_type is null or p_type not in ('success','failure','cancel') then
  raise exception 'Invalid synthetic event' using errcode='22023';
 end if;
 select * into p from playblox_private.payment_sandbox where id=p_payment for update;
 if not found then raise exception 'Payment not found' using errcode='22023'; end if;
 select * into e from playblox_private.payment_sandbox_events where event_id=p_event;
 if found then
  if e.payment_id<>p_payment or e.amount_idr<>p_amount or e.currency<>p_currency or e.event_type<>p_type then
   raise exception 'Event identity conflict' using errcode='22023';
  end if;
  return jsonb_build_object('result',e.result,'replay',true,'payment',playblox_private.sandbox_payment_view(p));
 end if;
 if (select count(*) from playblox_private.payment_sandbox_events where payment_id=p_payment)>=30 then
  raise exception 'Synthetic event limit reached' using errcode='22023';
 end if;
 at_time:=clock_timestamp();
 old_state:=playblox_private.sandbox_effective_state(p,at_time);
 next_state:=old_state;
 if p_amount<>p.amount_idr then outcome:='ignored_amount';
 elsif old_state='expired' then outcome:='ignored_expired';
 elsif old_state<>'pending' then outcome:='ignored_terminal';
 else
  outcome:='applied';
  next_state:=case p_type when 'success' then 'paid_test' when 'failure' then 'failed_test' else 'cancelled_test' end;
  update playblox_private.payment_sandbox set state=next_state,updated_at=at_time where id=p_payment returning * into p;
 end if;
 insert into playblox_private.payment_sandbox_events(event_id,payment_id,event_type,amount_idr,currency,result,from_state,to_state,actor_id,created_at)
 values(p_event,p_payment,p_type,p_amount,p_currency,outcome,old_state,next_state,auth.uid(),at_time);
 return jsonb_build_object('result',outcome,'replay',false,'payment',playblox_private.sandbox_payment_view(p));
end $$;

create function public.playblox_payment_sandbox_owner() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.playblox_is_admin() then raise exception 'Owner required' using errcode='42501'; end if;
 return jsonb_build_object(
 'counts',jsonb_build_object(
 'total',(select count(*) from playblox_private.payment_sandbox),
 'pending',(select count(*) from playblox_private.payment_sandbox p where playblox_private.sandbox_effective_state(p,statement_timestamp())='pending'),
 'paid_test',(select count(*) from playblox_private.payment_sandbox where state='paid_test'),
 'failed_test',(select count(*) from playblox_private.payment_sandbox where state='failed_test'),
 'cancelled_test',(select count(*) from playblox_private.payment_sandbox where state='cancelled_test'),
 'expired',(select count(*) from playblox_private.payment_sandbox p where playblox_private.sandbox_effective_state(p,statement_timestamp())='expired')),
 'payments',coalesce((select jsonb_agg(playblox_private.sandbox_payment_view(p) ||
 jsonb_build_object('invoice',t.invoice,'mode',case when t.customer_user_id is null then 'guest' else 'account' end)
 order by p.created_at desc) from (select * from playblox_private.payment_sandbox order by created_at desc limit 50) p
 join playblox_private.checkout_trials t on t.id=p.trial_id),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(jsonb_build_object('event_id',e.event_id,'reference',p.reference,
 'event_type',e.event_type,'amount_idr',e.amount_idr,'result',e.result,'from_state',e.from_state,'to_state',e.to_state,'created_at',e.created_at)
 order by e.created_at desc) from (select * from playblox_private.payment_sandbox_events order by created_at desc limit 30) e
 join playblox_private.payment_sandbox p on p.id=e.payment_id),'[]'::jsonb));
end $$;

revoke all on function playblox_private.sandbox_effective_state(playblox_private.payment_sandbox,timestamptz),
playblox_private.sandbox_payment_view(playblox_private.payment_sandbox),
playblox_private.trial_view(playblox_private.checkout_trials,boolean) from public,anon,authenticated;
revoke all on function public.playblox_payment_sandbox_start(text,text),
public.playblox_payment_sandbox_event(uuid,uuid,bigint,text,text),
public.playblox_payment_sandbox_owner() from public,anon,authenticated;
grant execute on function public.playblox_payment_sandbox_start(text,text) to anon,authenticated;
grant execute on function public.playblox_payment_sandbox_event(uuid,uuid,bigint,text,text),
public.playblox_payment_sandbox_owner() to authenticated;
commit;
