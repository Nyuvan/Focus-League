-- Follow-up hardening for already-deployed focus session RPCs.
-- Preserve the app_competition owner and its existing service_role-only ACLs.
set role app_competition;
create or replace function public.get_active_focus_session(p_participant_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_session public.focus_sessions;
begin
  with expired as (
    update public.focus_sessions set status='expired', ended_at=clock_timestamp()
      where participant_id=p_participant_id and status='active' and expires_at < clock_timestamp()
      returning id, participant_id
  )
  insert into public.focus_session_events(session_id,participant_id,event_type)
    select id,participant_id,'expired' from expired;
  select * into v_session from public.focus_sessions
    where participant_id=p_participant_id and status='active' limit 1;
  if not found then return null; end if;
  return jsonb_build_object('id',v_session.id,'categoryId',v_session.category_id,
    'intent',v_session.intent,'startedAt',v_session.started_at,'expiresAt',v_session.expires_at,
    'serverNow',clock_timestamp());
end $$;
alter function public.get_active_focus_session(uuid) owner to app_competition;

create or replace function public.start_focus_session(
  p_participant_id uuid, p_category_id text, p_intent text, p_client_request_id uuid
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_now timestamptz := clock_timestamp(); v_session public.focus_sessions; v_hour_starts integer; v_day_starts integer;
begin
  perform 1 from public.participants where id=p_participant_id and status='active' for update;
  if not found then raise exception 'PARTICIPANT_UNAVAILABLE'; end if;
  if p_intent is null or char_length(btrim(p_intent)) < 8 or char_length(btrim(p_intent)) > 280
     or p_intent ~ '[[:cntrl:]]' then raise exception 'INVALID_INTENT'; end if;
  if not exists (select 1 from public.categories where id=p_category_id and active) then raise exception 'INVALID_CATEGORY'; end if;
  update public.focus_sessions set status='expired', ended_at=v_now
    where participant_id=p_participant_id and status='active' and expires_at < v_now;
  select * into v_session from public.focus_sessions where participant_id=p_participant_id and status='active' limit 1;
  if found then
    return jsonb_build_object('alreadyActive',true,'id',v_session.id,'categoryId',v_session.category_id,
      'intent',v_session.intent,'startedAt',v_session.started_at,'expiresAt',v_session.expires_at,'serverNow',v_now);
  end if;
  select count(*) filter (where created_at > v_now - interval '1 hour'),
         count(*) filter (where created_at > v_now - interval '1 day')
    into v_hour_starts, v_day_starts
    from public.focus_sessions where participant_id=p_participant_id;
  if v_hour_starts >= 10 or v_day_starts >= 30 then raise exception 'START_RATE_LIMITED'; end if;
  insert into public.focus_sessions(participant_id,category_id,intent,status,started_at,expires_at,client_request_id)
    values(p_participant_id,p_category_id,btrim(p_intent),'active',v_now,v_now+interval '185 minutes',p_client_request_id)
    on conflict (participant_id,client_request_id) do update set client_request_id=excluded.client_request_id
    returning * into v_session;
  insert into public.focus_session_events(session_id,participant_id,event_type)
    values(v_session.id,p_participant_id,'started') on conflict do nothing;
  return jsonb_build_object('alreadyActive',false,'id',v_session.id,'categoryId',v_session.category_id,
    'intent',v_session.intent,'startedAt',v_session.started_at,'expiresAt',v_session.expires_at,'serverNow',v_now);
exception when unique_violation then
  select * into v_session from public.focus_sessions where participant_id=p_participant_id and status='active' limit 1;
  if found then return jsonb_build_object('alreadyActive',true,'id',v_session.id,'categoryId',v_session.category_id,
    'intent',v_session.intent,'startedAt',v_session.started_at,'expiresAt',v_session.expires_at,'serverNow',clock_timestamp()); end if;
  raise;
end $$;
alter function public.start_focus_session(uuid,text,text,uuid) owner to app_competition;

reset role;
