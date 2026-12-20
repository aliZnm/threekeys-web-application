-- ===========================================================================
-- ThreeKeys: the public Treasure Wall
--
-- Signed-in users post treasures addressed "To: <any name>". Everyone can
-- browse and read them. Every signed-in viewer gets their OWN three keys per
-- treasure to guess the hidden sender; a correct guess reveals the name to
-- that viewer only.
--
-- Same security model as private treasures:
--   * the hidden sender name lives in public_treasure_secrets, which no client
--     role can read;
--   * the tables have RLS on, no policies and no grants: every read and write
--     goes through the security-definer functions below, which never return
--     the sender name or the author before a correct guess;
--   * keys are counted per (treasure, viewer) in the database with row locks.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.public_treasures (
  id uuid primary key default gen_random_uuid(),
  -- deleting the author's account removes their treasures
  author_id uuid not null references public.profiles (id) on delete cascade,
  recipient_name text not null,
  message_body text not null,
  clue text,
  chest_style text not null default 'classic',
  created_at timestamptz not null default now(),
  constraint public_treasures_recipient_length check (char_length(recipient_name) between 1 and 50),
  constraint public_treasures_body_length check (char_length(message_body) between 1 and 500),
  constraint public_treasures_clue_length check (clue is null or char_length(clue) between 1 and 100),
  constraint public_treasures_style check (chest_style in ('classic', 'royal', 'midnight'))
);
create index public_treasures_created_idx on public.public_treasures (created_at desc, id desc);
create index public_treasures_author_idx on public.public_treasures (author_id, created_at desc);

create table public.public_treasure_secrets (
  treasure_id uuid primary key references public.public_treasures (id) on delete cascade,
  sender_name text not null,
  normalized_sender_name text not null,
  content_hash text not null,
  created_at timestamptz not null default now()
);

-- One row per (treasure, viewer): that viewer's own keys.
create table public.public_treasure_guesses (
  treasure_id uuid not null references public.public_treasures (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  attempts_remaining smallint not null default 3,
  status text not null default 'opened',
  created_at timestamptz not null default now(),
  solved_at timestamptz,
  failed_at timestamptz,
  primary key (treasure_id, user_id),
  constraint public_guesses_attempts check (attempts_remaining between 0 and 3),
  constraint public_guesses_status check (status in ('opened', 'solved', 'failed')),
  constraint public_guesses_failed_consistency check (status <> 'failed' or attempts_remaining = 0)
);
create index public_treasure_guesses_user_idx on public.public_treasure_guesses (user_id);

-- Reports can point at a public treasure instead of a private message.
alter table public.reports
  add column public_treasure_id uuid references public.public_treasures (id) on delete set null;
alter table public.reports
  add constraint reports_unique_public_per_reporter unique (public_treasure_id, reporter_id);

-- ---------------------------------------------------------------------------
-- Lock everything down: functions only
-- ---------------------------------------------------------------------------
alter table public.public_treasures enable row level security;
alter table public.public_treasure_secrets enable row level security;
alter table public.public_treasure_guesses enable row level security;

revoke all on public.public_treasures from public, anon, authenticated;
revoke all on public.public_treasure_secrets from public, anon, authenticated;
revoke all on public.public_treasure_guesses from public, anon, authenticated;
grant all on public.public_treasures to service_role;
grant all on public.public_treasure_secrets to service_role;
grant all on public.public_treasure_guesses to service_role;

-- ---------------------------------------------------------------------------
-- Post a treasure (signed-in users)
-- ---------------------------------------------------------------------------
create or replace function public.post_public_treasure(
  p_recipient_name text,
  p_sender_name text,
  p_message text,
  p_clue text default null,
  p_chest_style text default 'classic'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_per_author_10min constant int := 5;
  c_per_author_day constant int := 30;
  c_max_links constant int := 2;

  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_recipient text := public.sanitize_text(p_recipient_name, false);
  v_name text := public.sanitize_text(p_sender_name, false);
  v_message text := public.sanitize_text(p_message, true);
  v_clue text := public.sanitize_text(p_clue, false);
  v_style text := coalesce(nullif(btrim(p_chest_style), ''), 'classic');
  v_normalized text;
  v_hash text;
  v_count int;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select * into v_profile from public.profiles where id = v_uid;
  if not found or not v_profile.profile_enabled then
    raise exception 'submission_rejected' using errcode = '42501';
  end if;

  if v_recipient is null or char_length(v_recipient) < 1 or char_length(v_recipient) > 50 then
    raise exception 'invalid_recipient_name' using errcode = '22023';
  end if;
  if v_name is null or char_length(v_name) < 1 or char_length(v_name) > 50 then
    raise exception 'invalid_sender_name' using errcode = '22023';
  end if;
  v_normalized := public.normalize_sender_name(v_name);
  if v_normalized = '' or char_length(v_normalized) > 50 then
    raise exception 'invalid_sender_name' using errcode = '22023';
  end if;
  if v_message is null or char_length(v_message) < 1 or char_length(v_message) > 500 then
    raise exception 'invalid_message' using errcode = '22023';
  end if;
  if v_clue = '' then
    v_clue := null;
  end if;
  if v_clue is not null and char_length(v_clue) > 100 then
    raise exception 'invalid_clue' using errcode = '22023';
  end if;
  if v_style not in ('classic', 'royal', 'midnight') then
    raise exception 'invalid_chest_style' using errcode = '22023';
  end if;
  select count(*) into v_count
  from regexp_matches(v_message || ' ' || coalesce(v_clue, ''), '(https?://|www\.|\m[a-z0-9-]+\.(com|net|org|io|ly|gg|xyz|ru|me|co)\M)', 'gi');
  if v_count > c_max_links then
    raise exception 'too_many_links' using errcode = '22023';
  end if;

  -- Serialise per author so the limits hold under parallel requests.
  perform pg_advisory_xact_lock(hashtextextended('tk_author:' || v_uid::text, 0));

  if exists (select 1 from public.sender_blocks where sender_fingerprint = 'user:' || v_uid::text) then
    raise exception 'submission_rejected' using errcode = '42501';
  end if;

  select count(*) into v_count from public.public_treasures
  where author_id = v_uid and created_at > now() - interval '10 minutes';
  if v_count >= c_per_author_10min then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  select count(*) into v_count from public.public_treasures
  where author_id = v_uid and created_at > now() - interval '1 day';
  if v_count >= c_per_author_day then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  v_hash := encode(sha256(convert_to(lower(regexp_replace(v_message, '\s+', ' ', 'g')), 'UTF8')), 'hex');
  if exists (
    select 1 from public.public_treasure_secrets s
    join public.public_treasures t on t.id = s.treasure_id
    where t.author_id = v_uid and s.content_hash = v_hash and s.created_at > now() - interval '1 day'
  ) then
    raise exception 'duplicate' using errcode = '23505';
  end if;
  -- the same longer text from anyone within an hour looks like a spam wave
  if char_length(v_message) >= 40 and exists (
    select 1 from public.public_treasure_secrets
    where content_hash = v_hash and created_at > now() - interval '1 hour'
  ) then
    raise exception 'duplicate' using errcode = '23505';
  end if;

  insert into public.public_treasures (author_id, recipient_name, message_body, clue, chest_style)
  values (v_uid, v_recipient, v_message, v_clue, v_style)
  returning id into v_id;
  insert into public.public_treasure_secrets (treasure_id, sender_name, normalized_sender_name, content_hash)
  values (v_id, v_name, v_normalized, v_hash);
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Browse the wall (everyone). Never returns sender names or authors.
-- ---------------------------------------------------------------------------
create or replace function public.list_public_treasures(
  p_search text default null,
  p_limit int default 24,
  p_offset int default 0
)
returns table (
  id uuid,
  recipient_name text,
  chest_style text,
  created_at timestamptz,
  my_status text,
  my_attempts int,
  is_mine boolean,
  solved_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
  v_pattern text;
begin
  if v_search is not null then
    if char_length(v_search) > 50 then
      v_search := left(v_search, 50);
    end if;
    -- treat the search as plain text, not a LIKE pattern
    v_pattern := '%' || replace(replace(replace(v_search, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;
  return query
    select t.id, t.recipient_name, t.chest_style, t.created_at,
           coalesce(g.status, 'unopened'),
           coalesce(g.attempts_remaining, 3)::int,
           (v_uid is not null and t.author_id = v_uid),
           (select count(*) from public.public_treasure_guesses s where s.treasure_id = t.id and s.status = 'solved')
    from public.public_treasures t
    left join public.public_treasure_guesses g on g.treasure_id = t.id and g.user_id = v_uid
    where v_pattern is null or t.recipient_name ilike v_pattern
    order by t.created_at desc, t.id desc
    limit least(greatest(coalesce(p_limit, 24), 1), 60)
    offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- ---------------------------------------------------------------------------
-- Read one treasure (everyone). The sender name is included only for the
-- author or for a viewer who already guessed it.
-- ---------------------------------------------------------------------------
create or replace function public.get_public_treasure(p_id uuid)
returns table (
  id uuid,
  recipient_name text,
  message_body text,
  clue text,
  chest_style text,
  created_at timestamptz,
  my_status text,
  my_attempts int,
  is_mine boolean,
  solved_count bigint,
  revealed_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  return query
    select t.id, t.recipient_name, t.message_body, t.clue, t.chest_style, t.created_at,
           coalesce(g.status, 'unopened'),
           coalesce(g.attempts_remaining, 3)::int,
           (v_uid is not null and t.author_id = v_uid),
           (select count(*) from public.public_treasure_guesses s where s.treasure_id = t.id and s.status = 'solved'),
           case
             when v_uid is not null and (t.author_id = v_uid or g.status = 'solved')
               then (select sec.sender_name from public.public_treasure_secrets sec where sec.treasure_id = t.id)
             else null
           end
    from public.public_treasures t
    left join public.public_treasure_guesses g on g.treasure_id = t.id and g.user_id = v_uid
    where t.id = p_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Open (creates the viewer's three keys; idempotent)
-- ---------------------------------------------------------------------------
create or replace function public.open_public_treasure(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_author uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select author_id into v_author from public.public_treasures where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_author = v_uid then
    return; -- authors already know the answer
  end if;
  insert into public.public_treasure_guesses (treasure_id, user_id)
  values (p_id, v_uid)
  on conflict (treasure_id, user_id) do nothing;
end;
$$;

-- ---------------------------------------------------------------------------
-- Guess (signed-in viewers, three keys each, race-free)
-- ---------------------------------------------------------------------------
create or replace function public.guess_public_treasure(p_id uuid, p_guess text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_author uuid;
  v_guess text;
  v_row public.public_treasure_guesses;
  v_secret public.public_treasure_secrets;
  v_remaining int;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_guess is null or char_length(p_guess) > 120 then
    raise exception 'invalid_guess' using errcode = '22023';
  end if;
  v_guess := public.normalize_sender_name(p_guess);
  if v_guess = '' or char_length(v_guess) > 50 then
    raise exception 'invalid_guess' using errcode = '22023';
  end if;

  select author_id into v_author from public.public_treasures where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_author = v_uid then
    raise exception 'own_treasure' using errcode = '42501';
  end if;

  insert into public.public_treasure_guesses (treasure_id, user_id)
  values (p_id, v_uid)
  on conflict (treasure_id, user_id) do nothing;

  -- the row lock serialises this viewer's parallel guesses
  select * into v_row from public.public_treasure_guesses
  where treasure_id = p_id and user_id = v_uid
  for update;

  if v_row.status = 'solved' then
    raise exception 'already_solved' using errcode = '55000';
  end if;
  if v_row.status = 'failed' or v_row.attempts_remaining <= 0 then
    raise exception 'no_attempts_left' using errcode = '55000';
  end if;

  select * into v_secret from public.public_treasure_secrets where treasure_id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  v_remaining := v_row.attempts_remaining - 1;

  if v_guess = v_secret.normalized_sender_name then
    update public.public_treasure_guesses
       set status = 'solved', attempts_remaining = v_remaining, solved_at = now()
     where treasure_id = p_id and user_id = v_uid;
    return jsonb_build_object('result', 'correct', 'attempts_remaining', v_remaining, 'sender_name', v_secret.sender_name);
  end if;

  if v_remaining = 0 then
    update public.public_treasure_guesses
       set status = 'failed', attempts_remaining = 0, failed_at = now()
     where treasure_id = p_id and user_id = v_uid;
    return jsonb_build_object('result', 'failed', 'attempts_remaining', 0);
  end if;

  update public.public_treasure_guesses
     set attempts_remaining = v_remaining
   where treasure_id = p_id and user_id = v_uid;
  return jsonb_build_object('result', 'incorrect', 'attempts_remaining', v_remaining);
end;
$$;

-- ---------------------------------------------------------------------------
-- Delete (author) and report (any signed-in user)
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_public_treasure(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  delete from public.public_treasures where id = p_id and author_id = v_uid;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.report_public_treasure(p_id uuid, p_reason text, p_details text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_t public.public_treasures;
  v_details text := public.sanitize_text(p_details, true);
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_reason is null or p_reason not in ('harassment', 'threat', 'hate', 'sexual', 'spam', 'impersonation', 'self_harm', 'other') then
    raise exception 'invalid_reason' using errcode = '22023';
  end if;
  if v_details = '' then
    v_details := null;
  end if;
  if v_details is not null and char_length(v_details) > 500 then
    raise exception 'invalid_details' using errcode = '22023';
  end if;
  select * into v_t from public.public_treasures where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  insert into public.reports (public_treasure_id, reporter_id, reason, details, message_snapshot, clue_snapshot, sender_fingerprint)
  values (v_t.id, v_uid, p_reason, v_details, 'To: ' || v_t.recipient_name || E'\n\n' || v_t.message_body, v_t.clue,
          'user:' || v_t.author_id::text)
  on conflict (public_treasure_id, reporter_id) do update
    set reason = excluded.reason, details = excluded.details, status = 'open', created_at = now()
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Moderation now also covers public treasures (same signatures as before).
-- ---------------------------------------------------------------------------
create or replace function public.moderation_list_reports(
  p_status text default 'open',
  p_limit int default 25,
  p_offset int default 0
)
returns table (
  id uuid,
  message_id uuid,
  reason text,
  details text,
  message_snapshot text,
  clue_snapshot text,
  status text,
  created_at timestamptz,
  reviewed_at timestamptz,
  message_exists boolean,
  sender_report_count bigint,
  sender_blocked boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_moderator() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select r.id, coalesce(r.message_id, r.public_treasure_id), r.reason, r.details, r.message_snapshot, r.clue_snapshot,
           r.status, r.created_at, r.reviewed_at,
           (r.message_id is not null or r.public_treasure_id is not null),
           (select count(*) from public.reports r2
             where r.sender_fingerprint is not null and r2.sender_fingerprint = r.sender_fingerprint),
           exists (select 1 from public.sender_blocks b where b.sender_fingerprint = r.sender_fingerprint)
    from public.reports r
    where p_status is null or r.status = p_status
    order by r.created_at desc
    limit least(greatest(coalesce(p_limit, 25), 1), 100)
    offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create or replace function public.moderation_resolve_report(p_report_id uuid, p_action text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_report public.reports;
begin
  if not public.is_moderator() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_action not in ('dismiss', 'remove_message', 'block_sender') then
    raise exception 'invalid_action' using errcode = '22023';
  end if;
  select * into v_report from public.reports where id = p_report_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if p_action = 'dismiss' then
    update public.reports set status = 'dismissed', reviewed_at = now(), reviewed_by = v_uid where id = p_report_id;
    return 'dismissed';
  end if;

  if p_action = 'block_sender' and v_report.sender_fingerprint is not null then
    insert into public.sender_blocks (sender_fingerprint, reason, created_by)
    values (v_report.sender_fingerprint, 'report:' || v_report.reason, v_uid)
    on conflict (sender_fingerprint) do nothing;
  end if;

  if v_report.message_id is not null then
    delete from public.messages where id = v_report.message_id;
  end if;
  if v_report.public_treasure_id is not null then
    delete from public.public_treasures where id = v_report.public_treasure_id;
  end if;
  update public.reports set status = 'actioned', reviewed_at = now(), reviewed_by = v_uid
   where id = p_report_id
      or (v_report.message_id is not null and message_id = v_report.message_id)
      or (v_report.public_treasure_id is not null and public_treasure_id = v_report.public_treasure_id);
  return 'actioned';
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke all on function public.post_public_treasure(text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.list_public_treasures(text, int, int) from public, anon, authenticated;
revoke all on function public.get_public_treasure(uuid) from public, anon, authenticated;
revoke all on function public.open_public_treasure(uuid) from public, anon, authenticated;
revoke all on function public.guess_public_treasure(uuid, text) from public, anon, authenticated;
revoke all on function public.delete_my_public_treasure(uuid) from public, anon, authenticated;
revoke all on function public.report_public_treasure(uuid, text, text) from public, anon, authenticated;
revoke all on function public.moderation_list_reports(text, int, int) from public, anon, authenticated;
revoke all on function public.moderation_resolve_report(uuid, text) from public, anon, authenticated;

grant execute on function public.list_public_treasures(text, int, int) to anon, authenticated;
grant execute on function public.get_public_treasure(uuid) to anon, authenticated;
grant execute on function public.post_public_treasure(text, text, text, text, text) to authenticated;
grant execute on function public.open_public_treasure(uuid) to authenticated;
grant execute on function public.guess_public_treasure(uuid, text) to authenticated;
grant execute on function public.delete_my_public_treasure(uuid) to authenticated;
grant execute on function public.report_public_treasure(uuid, text, text) to authenticated;
grant execute on function public.moderation_list_reports(text, int, int) to authenticated;
grant execute on function public.moderation_resolve_report(uuid, text) to authenticated;

-- Ask the Supabase API to pick up the new functions right away.
notify pgrst, 'reload schema';
