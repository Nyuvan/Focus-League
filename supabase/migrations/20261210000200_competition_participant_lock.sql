-- start_focus_session serializes against participant suspension/deletion with
-- SELECT ... FOR UPDATE. PostgreSQL requires UPDATE privilege to take that
-- lock; this internal role is non-login and is never granted to client roles.
grant select, update on public.participants to app_competition;
