-- Optional private notes are saved with a session when it ends. New notes are
-- never used in scoring, included in events, or exposed to the leaderboard.
alter table public.focus_sessions drop constraint if exists focus_sessions_intent_optional_check;
alter table public.focus_sessions add constraint focus_sessions_intent_optional_check
  check (intent is null or (
    char_length(intent) <= 1000 and
    translate(intent, E'\n\r\t', '') !~ '[[:cntrl:]]'
  ));

revoke execute on function public.end_focus_session(uuid,uuid) from public, anon, authenticated, service_role;
drop function public.end_focus_session(uuid,uuid);

set role app_competition;
create function public.end_focus_session(
  p_participant_id uuid, p_session_id uuid, p_note text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_session public.focus_sessions; v_now timestamptz := clock_timestamp();
  v_note text := nullif(btrim(p_note), '');
  v_actual integer; v_minutes integer; v_prior_minutes integer; v_prior_points integer;
  v_raw integer; v_points integer; v_date date;
begin
  if v_note is not null and (char_length(v_note) > 1000 or translate(v_note, E'\n\r\t', '') ~ '[[:cntrl:]]') then
    raise exception 'INVALID_SESSION_NOTE';
  end if;
  select * into v_session from public.focus_sessions
    where id=p_session_id and participant_id=p_participant_id for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_session.status <> 'active' then
    return jsonb_build_object('status',v_session.status,'durationSeconds',v_session.duration_seconds,
      'pointsAwarded',v_session.points_awarded,'capApplied',v_session.cap_applied);
  end if;
  if v_now > v_session.expires_at then
    update public.focus_sessions set status='expired',ended_at=v_now,intent=v_note where id=v_session.id;
    insert into public.focus_session_events(session_id,participant_id,event_type) values(v_session.id,p_participant_id,'expired');
    return jsonb_build_object('status','expired','durationSeconds',0,'pointsAwarded',0,'capApplied',false);
  end if;
  v_actual := greatest(0,floor(extract(epoch from (v_now-v_session.started_at)))::integer);
  if v_actual < 1800 then
    update public.focus_sessions set status='too_short',ended_at=v_now,duration_seconds=v_actual,intent=v_note where id=v_session.id;
    insert into public.focus_session_events(session_id,participant_id,event_type) values(v_session.id,p_participant_id,'too_short');
    return jsonb_build_object('status','too_short','durationSeconds',v_actual,'pointsAwarded',0,'capApplied',false);
  end if;
  v_minutes := least(v_actual,10800)/60;
  v_date := (v_now at time zone 'UTC')::date;
  perform 1 from public.participants where id=p_participant_id for update;
  select coalesce(sum(duration_minutes),0),coalesce(sum(points),0) into v_prior_minutes,v_prior_points
    from public.score_awards where participant_id=p_participant_id and scoring_date=v_date;
  v_raw := (case when v_prior_minutes=0 then 0 else least(v_prior_minutes+10,300) end);
  v_raw := least(v_prior_minutes+v_minutes+10,300)-v_raw;
  v_points := least(v_raw,greatest(0,300-v_prior_points));
  update public.focus_sessions set status='completed',ended_at=v_now,duration_seconds=v_minutes*60,
    intent=v_note,points_awarded=v_points,cap_applied=(v_points < v_raw),scoring_version=1 where id=v_session.id;
  insert into public.score_awards(session_id,participant_id,category_id,scoring_date,duration_minutes,points,cap_applied,policy_version)
    values(v_session.id,p_participant_id,v_session.category_id,v_date,v_minutes,v_points,(v_points < v_raw),1);
  insert into public.focus_session_events(session_id,participant_id,event_type,metadata)
    values(v_session.id,p_participant_id,'completed',jsonb_build_object('durationMinutes',v_minutes));
  insert into public.focus_session_events(session_id,participant_id,event_type,metadata)
    values(v_session.id,p_participant_id,'score_awarded',jsonb_build_object('points',v_points));
  return jsonb_build_object('status','completed','durationSeconds',v_minutes*60,'pointsAwarded',v_points,
    'capApplied',(v_points < v_raw));
end $$;
alter function public.end_focus_session(uuid,uuid,text) owner to app_competition;

create function public.get_private_focus_session_history(p_participant_id uuid, p_limit integer)
returns table(
  id uuid, category_id text, status text, started_at timestamptz, ended_at timestamptz,
  duration_seconds integer, points_awarded integer, note text
) language sql stable security definer set search_path = '' as $$
  select s.id,s.category_id,s.status,s.started_at,s.ended_at,s.duration_seconds,s.points_awarded,s.intent
  from public.focus_sessions s
  where s.participant_id=p_participant_id
  order by s.started_at desc
  limit least(greatest(p_limit,1),50)
$$;
alter function public.get_private_focus_session_history(uuid,integer) owner to app_competition;
reset role;

revoke execute on function public.end_focus_session(uuid,uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.end_focus_session(uuid,uuid,text) to service_role;
revoke execute on function public.get_private_focus_session_history(uuid,integer) from public, anon, authenticated, service_role;
grant execute on function public.get_private_focus_session_history(uuid,integer) to service_role;
