-- Browser-bound anonymous identity: no recovery-code ceremony for new participants.
-- Existing recovery rows are retained; recovery RPCs are no longer exposed.

grant select, insert, update, delete on public.participants, public.auth_identities,
  public.recovery_credentials, public.recovery_reservations, public.audit_events,
  public.rate_limit_buckets to app_identity;
grant usage, select on sequence public.audit_events_id_seq to app_identity;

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
  if p_theme_id not in ('nexus', 'sketchbook', 'forest', 'ukiyo', 'minimal') then raise exception 'INVALID_THEME'; end if;
  insert into public.participants (alias, theme_id) values (p_alias, p_theme_id) returning id into v_participant_id;
  insert into public.auth_identities (auth_user_id, participant_id) values (p_auth_user_id, v_participant_id);
  insert into public.audit_events (actor_type, actor_participant_id, action, entity_type, entity_id, metadata)
    values ('participant', v_participant_id, 'participant.created', 'participant', v_participant_id, '{}'::jsonb);
  return v_participant_id;
end;
$$;
alter function public.create_participant_without_recovery(text, text, uuid) owner to app_identity;
revoke execute on function public.create_participant_without_recovery(text, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.create_participant_without_recovery(text, text, uuid) to service_role;

revoke execute on function public.create_participant_with_credential(text, text, uuid, bytea, bytea, bytea) from public, anon, authenticated, service_role;
revoke execute on function public.get_credential_by_lookup(bytea) from public, anon, authenticated, service_role;
revoke execute on function public.create_recovery_reservation(uuid, smallint, bytea, timestamptz) from public, anon, authenticated, service_role;
revoke execute on function public.redeem_recovery_code(text, uuid) from public, anon, authenticated, service_role;
revoke execute on function public.rotate_recovery_credential(uuid, smallint, bytea, bytea, bytea) from public, anon, authenticated, service_role;
