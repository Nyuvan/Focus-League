-- Focus League identity milestone (ARCHITECTURE §8, SECURITY §4.4/§7).
-- Participant + AuthIdentity mapping + recovery credential/reservation.
-- Sessions, scoring, and leaderboard tables belong to later milestones.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'app_identity') then
    create role app_identity nologin bypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'app_competition') then
    create role app_competition nologin bypassrls;
  end if;
end
$$;

-- The migration role (supabase_admin locally/hosted) creates the definer
-- roles but is not a member of them, so ALTER FUNCTION ... OWNER TO fails
-- with "must be able to SET ROLE". Granting the definer roles to the
-- session (migration) role only lets the trusted migration transfer
-- ownership. These roles are never granted to anon, authenticated, or
-- any application client role. Rerunnable: repeated GRANTs are no-ops.
do $$
begin
  execute format('grant app_identity to %I', session_user);
  execute format('grant app_competition to %I', session_user);
end
$$;

-- Transferring function ownership also requires CREATE on the namespace
-- for the new owner (app_identity owns the definer functions in public).
grant usage, create on schema public to app_identity;

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  alias text not null check (char_length(alias) between 3 and 32),
  alias_key text generated always as (lower(alias)) stored unique,
  theme_id text not null default 'minimal'
    check (theme_id in ('nexus', 'sketchbook', 'forest', 'ukiyo', 'minimal')),
  timezone text not null default 'UTC',
  status text not null default 'active'
    check (status in ('active', 'suspended', 'deleted')),
  suspended_at timestamptz,
  alias_changed_at timestamptz,
  recovery_code_set_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists participants_status_idx on public.participants (status);

create table if not exists public.auth_identities (
  auth_user_id uuid primary key references auth.users (id) on delete cascade,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz,
  revoked_at timestamptz
);
create unique index if not exists auth_identities_one_active_per_participant
  on public.auth_identities (participant_id) where revoked_at is null;
create index if not exists auth_identities_participant_idx
  on public.auth_identities (participant_id);

create table if not exists public.recovery_credentials (
  participant_id uuid primary key references public.participants (id) on delete cascade,
  code_lookup bytea not null unique,
  secret_hash bytea not null,
  salt bytea not null,
  version smallint not null default 1,
  failed_attempts smallint not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  rotated_at timestamptz,
  used_at timestamptz,
  redeem_started_at timestamptz,
  redeem_expires_at timestamptz
);

create table if not exists public.recovery_reservations (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants (id) on delete cascade,
  credential_version smallint not null,
  token_hash bytea not null unique,
  status text not null default 'pending'
    check (status in ('pending', 'consumed', 'expired', 'cancelled')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz
);
create unique index if not exists recovery_reservations_one_pending
  on public.recovery_reservations (participant_id) where status = 'pending';
create index if not exists recovery_reservations_expires_idx
  on public.recovery_reservations (expires_at);

create table if not exists public.audit_events (
  id bigint generated always as identity primary key,
  actor_type text not null check (actor_type in ('participant', 'admin', 'system')),
  actor_participant_id uuid references public.participants (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_events_created_idx on public.audit_events (created_at desc);
create index if not exists audit_events_entity_idx
  on public.audit_events (entity_type, entity_id);

create table if not exists public.rate_limit_buckets (
  key text primary key,
  window_start timestamptz not null,
  count integer not null default 0 check (count >= 0),
  expires_at timestamptz not null
);
create index if not exists rate_limit_buckets_expires_idx
  on public.rate_limit_buckets (expires_at);

-- updated_at maintenance
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end;
$$;

drop trigger if exists participants_set_updated_at on public.participants;
create trigger participants_set_updated_at
  before update on public.participants
  for each row execute function public.set_updated_at();

-- RLS: deny by default on every private table (AGENTS.md §4.2).
alter table public.participants enable row level security;
alter table public.participants force row level security;
alter table public.auth_identities enable row level security;
alter table public.auth_identities force row level security;
alter table public.recovery_credentials enable row level security;
alter table public.recovery_credentials force row level security;
alter table public.recovery_reservations enable row level security;
alter table public.recovery_reservations force row level security;
alter table public.audit_events enable row level security;
alter table public.audit_events force row level security;
alter table public.rate_limit_buckets enable row level security;
alter table public.rate_limit_buckets force row level security;

revoke all on public.participants, public.auth_identities, public.recovery_credentials,
  public.recovery_reservations, public.audit_events, public.rate_limit_buckets
  from public, anon, authenticated;
grant select, insert, update, delete on public.participants,
  public.auth_identities, public.recovery_credentials, public.recovery_reservations,
  public.audit_events, public.rate_limit_buckets to service_role;

-- Active-participant resolver used by RLS policies. SECURITY DEFINER so
-- policies never recurse through auth_identities RLS.
create or replace function public.current_participant_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select participant_id
  from public.auth_identities
  where auth_user_id = auth.uid() and revoked_at is null
$$;
alter function public.current_participant_id() owner to app_identity;
revoke execute on function public.current_participant_id() from public;
grant execute on function public.current_participant_id() to authenticated;

grant select on public.participants, public.auth_identities to authenticated;

drop policy if exists participants_select_own on public.participants;
create policy participants_select_own on public.participants
  for select to authenticated
  using (id = public.current_participant_id() and status <> 'deleted');

drop policy if exists auth_identities_select_own on public.auth_identities;
create policy auth_identities_select_own on public.auth_identities
  for select to authenticated
  using (auth_user_id = auth.uid());

-- Atomic participant creation: Participant + mapping + credential + audit.
create or replace function public.create_participant_with_credential(
  p_alias text,
  p_theme_id text,
  p_auth_user_id uuid,
  p_code_lookup bytea,
  p_secret_hash bytea,
  p_salt bytea
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_participant_id uuid;
begin
  if p_alias !~ '^[A-Za-z0-9][A-Za-z0-9_-]{2,31}$' then
    raise exception 'INVALID_ALIAS';
  end if;
  if p_theme_id not in ('nexus', 'sketchbook', 'forest', 'ukiyo', 'minimal') then
    raise exception 'INVALID_THEME';
  end if;
  if octet_length(p_code_lookup) <> 32 or octet_length(p_secret_hash) <> 32
     or octet_length(p_salt) <> 16 then
    raise exception 'INVALID_CREDENTIAL_MATERIAL';
  end if;

  insert into public.participants (alias, theme_id, recovery_code_set_at)
  values (p_alias, p_theme_id, now())
  returning id into v_participant_id;

  insert into public.auth_identities (auth_user_id, participant_id)
  values (p_auth_user_id, v_participant_id);

  insert into public.recovery_credentials
    (participant_id, code_lookup, secret_hash, salt)
  values (v_participant_id, p_code_lookup, p_secret_hash, p_salt);

  insert into public.audit_events
    (actor_type, actor_participant_id, action, entity_type, entity_id, metadata)
  values
    ('participant', v_participant_id, 'participant.created', 'participant',
     v_participant_id, '{}'::jsonb);

  return v_participant_id;
end;
$$;
alter function public.create_participant_with_credential(text, text, uuid, bytea, bytea, bytea)
  owner to app_identity;
revoke execute on function public.create_participant_with_credential(text, text, uuid, bytea, bytea, bytea)
  from public;
grant execute on function public.create_participant_with_credential(text, text, uuid, bytea, bytea, bytea)
  to service_role;

-- Lookup fetch for slow-hash verification (service role only).
create or replace function public.get_credential_by_lookup(p_code_lookup bytea)
returns table (
  participant_id uuid,
  version smallint,
  secret_hash bytea,
  salt bytea,
  locked_until timestamptz,
  redeem_expires_at timestamptz
)
language sql
security definer
set search_path = ''
as $$
  select c.participant_id, c.version, c.secret_hash, c.salt, c.locked_until,
         c.redeem_expires_at
  from public.recovery_credentials c
  join public.participants p on p.id = c.participant_id
  where c.code_lookup = p_code_lookup and p.status <> 'deleted'
$$;
alter function public.get_credential_by_lookup(bytea) owner to app_identity;
revoke execute on function public.get_credential_by_lookup(bytea) from public;
grant execute on function public.get_credential_by_lookup(bytea) to service_role;

-- One pending reservation per Participant; issuing cancels the previous.
create or replace function public.create_recovery_reservation(
  p_participant_id uuid,
  p_credential_version smallint,
  p_token_hash bytea,
  p_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_credential record;
  v_reservation_id uuid;
begin
  select * into v_credential
  from public.recovery_credentials
  where participant_id = p_participant_id
  for update;

  if not found or v_credential.version <> p_credential_version then
    raise exception 'RESERVATION_INVALID';
  end if;
  if v_credential.locked_until is not null and v_credential.locked_until > now() then
    raise exception 'RESERVATION_INVALID';
  end if;
  if v_credential.redeem_expires_at is not null and v_credential.redeem_expires_at > now() then
    raise exception 'RESERVATION_INVALID';
  end if;
  if octet_length(p_token_hash) <> 32 then
    raise exception 'RESERVATION_INVALID';
  end if;

  update public.recovery_reservations
  set status = 'cancelled'
  where participant_id = p_participant_id and status = 'pending';

  insert into public.recovery_reservations
    (participant_id, credential_version, token_hash, expires_at)
  values (p_participant_id, p_credential_version, p_token_hash, p_expires_at)
  returning id into v_reservation_id;

  return v_reservation_id;
end;
$$;
alter function public.create_recovery_reservation(uuid, smallint, bytea, timestamptz)
  owner to app_identity;
revoke execute on function public.create_recovery_reservation(uuid, smallint, bytea, timestamptz)
  from public;
grant execute on function public.create_recovery_reservation(uuid, smallint, bytea, timestamptz)
  to service_role;

-- Atomic consumption + rebind. Called by PostgREST as the fresh anonymous
-- user; auth.uid() must equal the new identity being bound.
create or replace function public.redeem_recovery_code(
  p_nonce text,
  p_new_auth_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token_hash bytea;
  v_reservation record;
  v_consumed record;
  v_credential record;
  v_participant record;
begin
  if auth.uid() is null or auth.uid() <> p_new_auth_user_id then
    raise exception 'REDEEM_INVALID';
  end if;

  v_token_hash := sha256(convert_to(p_nonce, 'UTF8'));

  update public.recovery_reservations
  set status = 'consumed', consumed_at = now()
  where token_hash = v_token_hash and status = 'pending' and expires_at > now()
  returning * into v_consumed;

  if not found then
    raise exception 'REDEEM_INVALID';
  end if;
  v_reservation := v_consumed;

  select * into v_credential
  from public.recovery_credentials
  where participant_id = v_reservation.participant_id
  for update;
  if not found or v_credential.version <> v_reservation.credential_version then
    raise exception 'REDEEM_INVALID';
  end if;

  select * into v_participant
  from public.participants
  where id = v_reservation.participant_id
  for update;
  if not found or v_participant.status = 'deleted' then
    raise exception 'REDEEM_INVALID';
  end if;

  update public.auth_identities
  set revoked_at = now()
  where participant_id = v_reservation.participant_id and revoked_at is null;

  update public.auth_identities
  set revoked_at = now()
  where auth_user_id = p_new_auth_user_id and revoked_at is null;

  insert into public.auth_identities (auth_user_id, participant_id)
  values (p_new_auth_user_id, v_reservation.participant_id);

  update public.recovery_credentials
  set redeem_started_at = now(), redeem_expires_at = now() + interval '5 minutes',
      used_at = now()
  where participant_id = v_reservation.participant_id;

  insert into public.audit_events
    (actor_type, actor_participant_id, action, entity_type, entity_id, metadata)
  values
    ('participant', v_reservation.participant_id, 'recovery.redeemed', 'participant',
     v_reservation.participant_id, '{}'::jsonb);

  return v_reservation.participant_id;
end;
$$;
alter function public.redeem_recovery_code(text, uuid) owner to app_identity;
revoke execute on function public.redeem_recovery_code(text, uuid) from public;
grant execute on function public.redeem_recovery_code(text, uuid) to authenticated;

-- Rotation replaces lookup/hash/salt and bumps the credential version.
create or replace function public.rotate_recovery_credential(
  p_participant_id uuid,
  p_expected_version smallint,
  p_code_lookup bytea,
  p_secret_hash bytea,
  p_salt bytea
)
returns smallint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new_version smallint;
begin
  if octet_length(p_code_lookup) <> 32 or octet_length(p_secret_hash) <> 32
     or octet_length(p_salt) <> 16 then
    raise exception 'INVALID_CREDENTIAL_MATERIAL';
  end if;

  update public.recovery_credentials
  set version = version + 1,
      code_lookup = p_code_lookup,
      secret_hash = p_secret_hash,
      salt = p_salt,
      failed_attempts = 0,
      locked_until = null,
      redeem_started_at = null,
      redeem_expires_at = null,
      rotated_at = now()
  where participant_id = p_participant_id and version = p_expected_version
  returning version into v_new_version;

  if v_new_version is null then
    raise exception 'ROTATION_CONFLICT';
  end if;

  insert into public.audit_events
    (actor_type, actor_participant_id, action, entity_type, entity_id, metadata)
  values
    ('participant', p_participant_id, 'recovery.rotated', 'participant',
     p_participant_id, '{}'::jsonb);

  return v_new_version;
end;
$$;
alter function public.rotate_recovery_credential(uuid, smallint, bytea, bytea, bytea)
  owner to app_identity;
revoke execute on function public.rotate_recovery_credential(uuid, smallint, bytea, bytea, bytea)
  from public;
grant execute on function public.rotate_recovery_credential(uuid, smallint, bytea, bytea, bytea)
  to service_role;

-- Deletion: suspended self-delete is blocked for at most 30 days (P-051).
-- Only a random-reference audit record survives; private rows cascade.
create or replace function public.delete_participant(p_participant_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_participant record;
begin
  select * into v_participant
  from public.participants
  where id = p_participant_id
  for update;

  if not found then
    raise exception 'PARTICIPANT_NOT_FOUND';
  end if;

  if v_participant.status = 'suspended'
     and (v_participant.suspended_at is null
          or v_participant.suspended_at + interval '30 days' > now()) then
    raise exception 'PARTICIPANT_SUSPENDED';
  end if;

  insert into public.audit_events
    (actor_type, actor_participant_id, action, entity_type, entity_id, metadata)
  values
    ('system', null, 'participant.deleted', 'participant',
     gen_random_uuid(), '{}'::jsonb);

  delete from public.participants where id = p_participant_id;
end;
$$;
alter function public.delete_participant(uuid) owner to app_identity;
revoke execute on function public.delete_participant(uuid) from public;
grant execute on function public.delete_participant(uuid) to service_role;

-- Fixed-window rate-limit buckets (service role only).
create or replace function public.consume_rate_limit_bucket(
  p_key text,
  p_window_start timestamptz,
  p_expires_at timestamptz
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.rate_limit_buckets (key, window_start, count, expires_at)
  values (p_key, p_window_start, 1, p_expires_at)
  on conflict (key) do update
    set count = public.rate_limit_buckets.count + 1
  returning count into v_count;
  return v_count;
end;
$$;
alter function public.consume_rate_limit_bucket(text, timestamptz, timestamptz)
  owner to app_identity;
revoke execute on function public.consume_rate_limit_bucket(text, timestamptz, timestamptz)
  from public;
grant execute on function public.consume_rate_limit_bucket(text, timestamptz, timestamptz)
  to service_role;

-- Supabase default privileges grant EXECUTE on new functions to anon,
-- authenticated, and service_role at CREATE time; revoking PUBLIC above
-- does not remove those explicit grants. Narrow every definer function
-- to its documented grantees only.
revoke execute on function public.current_participant_id() from public, anon, authenticated, service_role;
revoke execute on function public.create_participant_with_credential(text, text, uuid, bytea, bytea, bytea) from public, anon, authenticated, service_role;
revoke execute on function public.get_credential_by_lookup(bytea) from public, anon, authenticated, service_role;
revoke execute on function public.create_recovery_reservation(uuid, smallint, bytea, timestamptz) from public, anon, authenticated, service_role;
revoke execute on function public.redeem_recovery_code(text, uuid) from public, anon, authenticated, service_role;
revoke execute on function public.rotate_recovery_credential(uuid, smallint, bytea, bytea, bytea) from public, anon, authenticated, service_role;
revoke execute on function public.delete_participant(uuid) from public, anon, authenticated, service_role;
revoke execute on function public.consume_rate_limit_bucket(text, timestamptz, timestamptz) from public, anon, authenticated, service_role;

grant execute on function public.current_participant_id() to authenticated;
grant execute on function public.redeem_recovery_code(text, uuid) to authenticated;
grant execute on function public.create_participant_with_credential(text, text, uuid, bytea, bytea, bytea) to service_role;
grant execute on function public.get_credential_by_lookup(bytea) to service_role;
grant execute on function public.create_recovery_reservation(uuid, smallint, bytea, timestamptz) to service_role;
grant execute on function public.rotate_recovery_credential(uuid, smallint, bytea, bytea, bytea) to service_role;
grant execute on function public.delete_participant(uuid) to service_role;
grant execute on function public.consume_rate_limit_bucket(text, timestamptz, timestamptz) to service_role;
