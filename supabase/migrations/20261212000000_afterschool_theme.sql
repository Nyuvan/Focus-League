-- AFTERSCHOOL.EXE theme: widen the participant theme allowlist.
-- Forward-only and rerunnable: the constraint is dropped and re-added, and
-- both creation functions keep their bodies, owners and privileges apart from
-- the theme list. Existing participants and rows are untouched.

alter table public.participants
  drop constraint if exists participants_theme_id_check;
alter table public.participants
  add constraint participants_theme_id_check
  check (theme_id in ('nexus', 'sketchbook', 'forest', 'ukiyo', 'minimal', 'afterschool'));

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
  if p_theme_id not in ('nexus', 'sketchbook', 'forest', 'ukiyo', 'minimal', 'afterschool') then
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

create or replace function public.create_participant_without_recovery(
  p_alias text, p_theme_id text, p_auth_user_id uuid
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_participant_id uuid;
begin
  if p_alias !~ '^[A-Za-z0-9][A-Za-z0-9_-]{2,31}$' then raise exception 'INVALID_ALIAS'; end if;
  if p_theme_id not in ('nexus', 'sketchbook', 'forest', 'ukiyo', 'minimal', 'afterschool') then raise exception 'INVALID_THEME'; end if;
  insert into public.participants (alias, theme_id) values (p_alias, p_theme_id) returning id into v_participant_id;
  insert into public.auth_identities (auth_user_id, participant_id) values (p_auth_user_id, v_participant_id);
  insert into public.audit_events (actor_type, actor_participant_id, action, entity_type, entity_id, metadata)
    values ('participant', v_participant_id, 'participant.created', 'participant', v_participant_id, '{}'::jsonb);
  return v_participant_id;
end;
$$;
