-- PLAYBLOX V1.3D.3: optional verified-email customer accounts, private saved contact.
-- No auth.users writes, seed, guest orders, real checkout, payment, or owner changes.
begin;
create table playblox_private.customer_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  whatsapp text check (whatsapp is null or whatsapp ~ '^\+628[1-9][0-9]{7,10}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table playblox_private.customer_profiles enable row level security;
revoke all on playblox_private.customer_profiles from public, anon, authenticated;

-- Untrusted metadata is not an authorization source. No caller-supplied UUID.
create function playblox_private.require_customer() returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
  if uid is null or public.playblox_is_admin() or not exists (
    select 1 from auth.users u where u.id = uid and u.email is not null
      and u.email_confirmed_at is not null and not coalesce(u.is_anonymous, false)
  ) then
    raise exception 'Verified customer required' using errcode = '42501';
  end if;
  return uid;
end;
$$;
revoke all on function playblox_private.require_customer() from public, anon, authenticated;

create function public.playblox_customer_profile() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := playblox_private.require_customer(); phone text;
begin
  select p.whatsapp into phone from playblox_private.customer_profiles p where p.user_id = uid;
  return jsonb_build_object('whatsapp', phone);
end;
$$;

create function public.playblox_save_customer_contact(p_whatsapp text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := playblox_private.require_customer();
begin
  if p_whatsapp is not null and (length(p_whatsapp) > 15 or p_whatsapp !~ '^\+628[1-9][0-9]{7,10}$') then
    raise exception 'Invalid contact format' using errcode = '22023';
  end if;
  insert into playblox_private.customer_profiles(user_id, whatsapp)
    values(uid, p_whatsapp)
    on conflict(user_id) do update set whatsapp = excluded.whatsapp, updated_at = now();
  return jsonb_build_object('whatsapp', p_whatsapp);
end;
$$;
revoke all on function public.playblox_customer_profile(), public.playblox_save_customer_contact(text) from public, anon, authenticated;
grant execute on function public.playblox_customer_profile(), public.playblox_save_customer_contact(text) to authenticated;
commit;
