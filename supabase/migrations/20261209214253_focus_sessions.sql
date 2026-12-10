-- Focus sessions and server-authoritative scoring (approved MVP defaults).
-- All writes happen inside SECURITY DEFINER RPCs; client roles receive no table writes.
grant usage, create on schema public to app_competition;

do $$
begin
  execute format('grant app_competition to %I', session_user);
end
$$;

create table public.categories (
  id text primary key check (id in ('cp-dsa','open-source','ai-ml','speaking')),
  label text not null,
  active boolean not null default true
);
insert into public.categories (id, label) values
  ('cp-dsa','Competitive programming & DSA'),
  ('open-source','Open source'),
  ('ai-ml','AI & machine learning'),
  ('speaking','Speaking & communication')
on conflict (id) do update set label = excluded.label, active = true;

create table public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants(id) on delete cascade,
  category_id text not null references public.categories(id),
  intent text not null check (char_length(intent) between 8 and 280),
  status text not null check (status in ('active','completed','too_short','cancelled','expired')),
  started_at timestamptz not null,
  expires_at timestamptz not null,
  ended_at timestamptz,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  points_awarded integer not null default 0 check (points_awarded >= 0),
  cap_applied boolean not null default false,
  scoring_version smallint,
  client_request_id uuid not null,
  created_at timestamptz not null default now(),
  unique (participant_id, client_request_id)
);
create unique index focus_sessions_one_active_per_participant
  on public.focus_sessions(participant_id) where status = 'active';
create index focus_sessions_participant_start_idx
  on public.focus_sessions(participant_id, started_at desc);

create table public.focus_session_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.focus_sessions(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  event_type text not null check (event_type in ('started','completed','too_short','cancelled','expired','score_awarded')),
  metadata jsonb not null default '{}'::jsonb,
  unique (session_id, event_type),
  created_at timestamptz not null default now()
);

create table public.score_awards (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique references public.focus_sessions(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  category_id text not null references public.categories(id),
  scoring_date date not null,
  duration_minutes integer not null check (duration_minutes >= 30),
  points integer not null check (points >= 0),
  cap_applied boolean not null default false,
  policy_version smallint not null,
  created_at timestamptz not null default now()
);
create index score_awards_participant_date_idx on public.score_awards(participant_id, scoring_date);

alter table public.categories enable row level security;
alter table public.categories force row level security;
alter table public.focus_sessions enable row level security;
alter table public.focus_sessions force row level security;
alter table public.focus_session_events enable row level security;
alter table public.focus_session_events force row level security;
alter table public.score_awards enable row level security;
alter table public.score_awards force row level security;
revoke all on public.categories, public.focus_sessions, public.focus_session_events, public.score_awards from public, anon, authenticated;
grant select on public.categories to service_role, app_competition;
grant select, insert, update, delete on public.focus_sessions, public.focus_session_events, public.score_awards to service_role, app_competition;

create or replace function public.get_active_focus_session(p_participant_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_session public.focus_sessions;
begin
  update public.focus_sessions set status='expired', ended_at=clock_timestamp()
    where participant_id=p_participant_id and status='active' and expires_at < clock_timestamp();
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
declare v_now timestamptz := clock_timestamp(); v_session public.focus_sessions;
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

create or replace function public.end_focus_session(p_participant_id uuid,p_session_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_session public.focus_sessions; v_now timestamptz := clock_timestamp();
  v_actual integer; v_minutes integer; v_prior_minutes integer; v_prior_points integer;
  v_raw integer; v_points integer; v_date date;
begin
  select * into v_session from public.focus_sessions
    where id=p_session_id and participant_id=p_participant_id for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_session.status <> 'active' then
    return jsonb_build_object('status',v_session.status,'durationSeconds',v_session.duration_seconds,
      'pointsAwarded',v_session.points_awarded,'capApplied',v_session.cap_applied);
  end if;
  if v_now > v_session.expires_at then
    update public.focus_sessions set status='expired',ended_at=v_now where id=v_session.id;
    insert into public.focus_session_events(session_id,participant_id,event_type) values(v_session.id,p_participant_id,'expired');
    return jsonb_build_object('status','expired','durationSeconds',0,'pointsAwarded',0,'capApplied',false);
  end if;
  v_actual := greatest(0,floor(extract(epoch from (v_now-v_session.started_at)))::integer);
  if v_actual < 1800 then
    update public.focus_sessions set status='too_short',ended_at=v_now,duration_seconds=v_actual where id=v_session.id;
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
    points_awarded=v_points,cap_applied=(v_points < v_raw),scoring_version=1 where id=v_session.id;
  insert into public.score_awards(session_id,participant_id,category_id,scoring_date,duration_minutes,points,cap_applied,policy_version)
    values(v_session.id,p_participant_id,v_session.category_id,v_date,v_minutes,v_points,(v_points < v_raw),1);
  insert into public.focus_session_events(session_id,participant_id,event_type,metadata)
    values(v_session.id,p_participant_id,'completed',jsonb_build_object('durationMinutes',v_minutes));
  insert into public.focus_session_events(session_id,participant_id,event_type,metadata)
    values(v_session.id,p_participant_id,'score_awarded',jsonb_build_object('points',v_points));
  return jsonb_build_object('status','completed','durationSeconds',v_minutes*60,'pointsAwarded',v_points,
    'capApplied',(v_points < v_raw));
end $$;
alter function public.end_focus_session(uuid,uuid) owner to app_competition;

create or replace function public.cancel_focus_session(p_participant_id uuid,p_session_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_session public.focus_sessions; v_now timestamptz := clock_timestamp();
begin
  select * into v_session from public.focus_sessions where id=p_session_id and participant_id=p_participant_id for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_session.status='active' then
    if v_now > v_session.expires_at then
      update public.focus_sessions set status='expired',ended_at=v_now where id=v_session.id;
      v_session.status := 'expired';
    else
      update public.focus_sessions set status='cancelled',ended_at=v_now where id=v_session.id;
      v_session.status := 'cancelled';
    end if;
    insert into public.focus_session_events(session_id,participant_id,event_type)
      values(v_session.id,p_participant_id,v_session.status);
  end if;
  return jsonb_build_object('status',v_session.status);
end $$;
alter function public.cancel_focus_session(uuid,uuid) owner to app_competition;

create or replace function public.get_daily_focus_summary(p_participant_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'points',coalesce(sum(a.points),0),
    'minutes',coalesce(sum(a.duration_minutes),0),
    'sessions',count(a.id),
    'serverNow',clock_timestamp()
  ) from public.score_awards a
  where a.participant_id=p_participant_id and a.scoring_date=(now() at time zone 'UTC')::date
$$;
alter function public.get_daily_focus_summary(uuid) owner to app_competition;

-- Service role is only the server-to-database transport; app_competition owns the rules.
revoke execute on function public.get_active_focus_session(uuid) from public,anon,authenticated,service_role;
revoke execute on function public.start_focus_session(uuid,text,text,uuid) from public,anon,authenticated,service_role;
revoke execute on function public.end_focus_session(uuid,uuid) from public,anon,authenticated,service_role;
revoke execute on function public.cancel_focus_session(uuid,uuid) from public,anon,authenticated,service_role;
revoke execute on function public.get_daily_focus_summary(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_active_focus_session(uuid) to service_role;
grant execute on function public.start_focus_session(uuid,text,text,uuid) to service_role;
grant execute on function public.end_focus_session(uuid,uuid) to service_role;
grant execute on function public.cancel_focus_session(uuid,uuid) to service_role;
grant execute on function public.get_daily_focus_summary(uuid) to service_role;
