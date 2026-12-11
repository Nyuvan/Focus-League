-- Phase 1B prerequisites bootstrap.
-- The focus_sessions migrations (20261209214253+) grant to app_competition
-- and reference public.participants, but both were originally created later
-- in 20261210000000_identity.sql, so a fresh database could not apply the
-- chain. This idempotent first migration creates exactly those prerequisites
-- (copied verbatim from the identity migration) so the chain applies in
-- order. It is a no-op where the objects already exist (existing remote):
-- every statement below is IF NOT EXISTS or a repeated grant.
-- Do not edit the later migrations; their CREATE TABLE IF NOT EXISTS /
-- CREATE ROLE guards make their repeated definitions harmless no-ops.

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

-- Same session_user membership grants as the identity migration: lets the
-- trusted migration role transfer function ownership to the definer roles.
-- Never granted to anon, authenticated, or any application client role.
do $$
begin
  execute format('grant app_identity to %I', session_user);
  execute format('grant app_competition to %I', session_user);
end
$$;

-- Function-ownership transfer requires CREATE on the namespace for the
-- new owners (app_identity and app_competition own definer functions).
grant usage, create on schema public to app_identity;
grant usage, create on schema public to app_competition;

-- Verbatim copy of the participants definition in
-- 20261210000000_identity.sql (which creates it IF NOT EXISTS, so on an
-- existing remote this is skipped). No later migration alters these columns.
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
