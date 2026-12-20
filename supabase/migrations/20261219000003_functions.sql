-- ThreeKeys: backend functions.
--
-- Every function is SECURITY DEFINER with an empty search_path and fully
-- qualified names. EXECUTE is revoked from everyone and granted explicitly.
-- Errors are raised with stable, machine-readable messages that the frontend
-- maps to translated text (see src/services/errors.ts).

-- ---------------------------------------------------------------------------
-- Profile creation on sign-up (email/password passes the username in metadata).
-- Google sign-ups and invalid/taken usernames simply get no profile yet: the
-- app then sends the user to /welcome to claim one via claim_username().
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text := lower(btrim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  v_display text := public.sanitize_text(coalesce(new.raw_user_meta_data ->> 'display_name', ''), false);
begin
  if v_username ~ '^[a-z0-9_]{3,20}$' and not public.is_reserved_username(v_username) then
    if v_display is null or v_display = '' then
      v_display := v_username;
    end if;
    begin
      insert into public.profiles (id, username, display_name)
      values (new.id, v_username, left(v_display, 40));
    exception when unique_violation or check_violation then
      null; -- never block sign-up; the user picks another name on /welcome
    end;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Public profile lookup (anon). Exposes only what a sender needs.
-- ---------------------------------------------------------------------------
create or replace function public.get_public_profile(p_username text)
returns table (username text, display_name text, accepting_messages boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.username, p.display_name, p.accepting_messages
  from public.profiles p
  where p.username = lower(btrim(p_username))
    and p.profile_enabled;
$$;

create or replace function public.username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select lower(btrim(p_username)) ~ '^[a-z0-9_]{3,20}$'
     and not public.is_reserved_username(lower(btrim(p_username)))
     and not exists (select 1 from public.profiles where username = lower(btrim(p_username)));
$$;

-- Creates the caller's profile, or renames it if it already exists.
create or replace function public.claim_username(p_username text, p_display_name text default null)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_username text := lower(btrim(coalesce(p_username, '')));
  v_display text := public.sanitize_text(p_display_name, false);
  v_row public.profiles;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if v_username !~ '^[a-z0-9_]{3,20}$' then
    raise exception 'invalid_username' using errcode = '22023';
  end if;
  if public.is_reserved_username(v_username) then
    raise exception 'username_reserved' using errcode = '22023';
  end if;
  if v_display is not null and char_length(v_display) > 40 then
    raise exception 'invalid_display_name' using errcode = '22023';
  end if;
  if v_display = '' then
    v_display := null;
  end if;

  begin
    insert into public.profiles (id, username, display_name)
    values (v_uid, v_username, coalesce(v_display, v_username))
    on conflict (id) do update
      set username = excluded.username,
          display_name = coalesce(v_display, public.profiles.display_name),
          updated_at = now()
    returning * into v_row;
  exception when unique_violation then
    raise exception 'username_taken' using errcode = '23505';
  end;
  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- Anonymous submission. Called ONLY by the send-treasure Edge Function with
-- the service-role key; the function supplies an HMAC fingerprint of the IP.
-- ---------------------------------------------------------------------------
create or replace function public.submit_message(
  p_username text,
  p_sender_name text,
  p_message text,
  p_clue text,
  p_chest_style text,
  p_fingerprint text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Limits (tune for your traffic; see README "Abuse prevention").
  c_per_sender_10min constant int := 6;
  c_per_sender_day constant int := 40;
  c_per_sender_recipient_hour constant int := 4;
  c_per_recipient_minute constant int := 30;
  c_max_links constant int := 2;

  v_name text := public.sanitize_text(p_sender_name, false);
  v_message text := public.sanitize_text(p_message, true);
  v_clue text := public.sanitize_text(p_clue, false);
  v_style text := coalesce(nullif(btrim(p_chest_style), ''), 'classic');
  v_normalized text;
  v_recipient public.profiles;
  v_hash text;
  v_global_hash text;
  v_count int;
  v_id uuid;
begin
  if p_fingerprint is null or char_length(p_fingerprint) < 16 then
    raise exception 'missing_fingerprint' using errcode = '22023';
  end if;

  -- Validation ------------------------------------------------------------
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
  -- Link spam: count URL-ish tokens across message and clue.
  select count(*) into v_count
  from regexp_matches(v_message || ' ' || coalesce(v_clue, ''), '(https?://|www\.|\m[a-z0-9-]+\.(com|net|org|io|ly|gg|xyz|ru|me|co)\M)', 'gi');
  if v_count > c_max_links then
    raise exception 'too_many_links' using errcode = '22023';
  end if;

  -- Recipient --------------------------------------------------------------
  select * into v_recipient
  from public.profiles
  where username = lower(btrim(coalesce(p_username, '')));
  if not found or not v_recipient.profile_enabled or not v_recipient.accepting_messages then
    raise exception 'recipient_unavailable' using errcode = 'P0002';
  end if;

  -- Abuse checks (serialised per sender to make limits race-free) ---------
  perform pg_advisory_xact_lock(hashtextextended('tk_sender:' || p_fingerprint, 0));

  if exists (select 1 from public.sender_blocks where sender_fingerprint = p_fingerprint) then
    raise exception 'submission_rejected' using errcode = '42501';
  end if;

  select count(*) into v_count from public.submission_log
  where sender_fingerprint = p_fingerprint and created_at > now() - interval '10 minutes';
  if v_count >= c_per_sender_10min then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  select count(*) into v_count from public.submission_log
  where sender_fingerprint = p_fingerprint and created_at > now() - interval '1 day';
  if v_count >= c_per_sender_day then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  select count(*) into v_count from public.submission_log
  where sender_fingerprint = p_fingerprint and recipient_id = v_recipient.id
    and created_at > now() - interval '1 hour';
  if v_count >= c_per_sender_recipient_hour then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  select count(*) into v_count from public.submission_log
  where recipient_id = v_recipient.id and created_at > now() - interval '1 minute';
  if v_count >= c_per_recipient_minute then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  -- Duplicates: same sender + same message to the same recipient (24h), or the
  -- same longer message to the same recipient from anyone (1h, spam waves).
  v_hash := encode(sha256(convert_to(p_fingerprint || '|' || lower(v_message), 'UTF8')), 'hex');
  v_global_hash := encode(sha256(convert_to(lower(regexp_replace(v_message, '\s+', ' ', 'g')), 'UTF8')), 'hex');

  if exists (
    select 1 from public.submission_log
    where recipient_id = v_recipient.id and content_hash = v_hash
      and created_at > now() - interval '1 day'
  ) then
    raise exception 'duplicate' using errcode = '23505';
  end if;
  if char_length(v_message) >= 40 and exists (
    select 1 from public.submission_log
    where recipient_id = v_recipient.id and global_content_hash = v_global_hash
      and created_at > now() - interval '1 hour'
  ) then
    raise exception 'duplicate' using errcode = '23505';
  end if;

  -- Store ------------------------------------------------------------------
  insert into public.messages (recipient_id, message_body, clue, chest_style)
  values (v_recipient.id, v_message, v_clue, v_style)
  returning id into v_id;

  insert into public.message_secrets (message_id, sender_name, normalized_sender_name, sender_fingerprint)
  values (v_id, v_name, v_normalized, p_fingerprint);

  insert into public.submission_log (recipient_id, sender_fingerprint, content_hash, global_content_hash)
  values (v_recipient.id, p_fingerprint, v_hash, v_global_hash);

  -- Opportunistic retention cleanup (keeps the log tiny on the free tier).
  if random() < 0.05 then
    delete from public.submission_log where created_at < now() - interval '2 days';
  end if;

  -- Never return anything about the stored message to the sender.
  return jsonb_build_object('ok', true, 'recipient', v_recipient.display_name);
end;
$$;

-- ---------------------------------------------------------------------------
-- Recipient actions
-- ---------------------------------------------------------------------------

-- Marks a chest as opened (idempotent). Returns the public message row.
create or replace function public.open_message(p_message_id uuid)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.messages;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  update public.messages
     set status = 'opened', opened_at = now()
   where id = p_message_id and recipient_id = v_uid and status = 'unopened'
  returning * into v_row;
  if not found then
    select * into v_row from public.messages where id = p_message_id and recipient_id = v_uid;
    if not found then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
  end if;
  return v_row;
end;
$$;

-- The guessing engine. All verification and attempt tracking happen here.
--
-- Concurrency: the message row is locked FOR UPDATE before any check, so
-- simultaneous requests are serialised; each sees the previous one's result.
-- Every guess (correct or not) consumes one key. The sender name is returned
-- only on a correct guess. Wrong guesses get no similarity information.
create or replace function public.guess_sender(p_message_id uuid, p_guess text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_msg public.messages;
  v_guess text;
  v_secret public.message_secrets;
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

  select * into v_msg
  from public.messages
  where id = p_message_id and recipient_id = v_uid
  for update;

  if not found then
    -- Same error whether the chest does not exist or belongs to someone else.
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_msg.status = 'solved' then
    raise exception 'already_solved' using errcode = '55000';
  end if;
  if v_msg.status = 'failed' or v_msg.attempts_remaining <= 0 then
    raise exception 'no_attempts_left' using errcode = '55000';
  end if;

  select * into v_secret from public.message_secrets where message_id = v_msg.id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  v_remaining := v_msg.attempts_remaining - 1;

  if v_guess = v_secret.normalized_sender_name then
    update public.messages
       set status = 'solved',
           attempts_remaining = v_remaining,
           solved_at = now(),
           opened_at = coalesce(opened_at, now())
     where id = v_msg.id;
    return jsonb_build_object(
      'result', 'correct',
      'attempts_remaining', v_remaining,
      'sender_name', v_secret.sender_name
    );
  end if;

  if v_remaining = 0 then
    update public.messages
       set status = 'failed',
           attempts_remaining = 0,
           failed_at = now(),
           opened_at = coalesce(opened_at, now())
     where id = v_msg.id;
    return jsonb_build_object('result', 'failed', 'attempts_remaining', 0);
  end if;

  update public.messages
     set status = 'opened',
         attempts_remaining = v_remaining,
         opened_at = coalesce(opened_at, now())
   where id = v_msg.id;
  return jsonb_build_object('result', 'incorrect', 'attempts_remaining', v_remaining);
end;
$$;

-- Returns the sender name again, only for the recipient of a solved chest.
create or replace function public.get_revealed_sender(p_message_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select s.sender_name into v_name
  from public.messages m
  join public.message_secrets s on s.message_id = m.id
  where m.id = p_message_id and m.recipient_id = v_uid and m.status = 'solved';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return v_name;
end;
$$;

create or replace function public.report_message(p_message_id uuid, p_reason text, p_details text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_msg public.messages;
  v_fp text;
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

  select * into v_msg from public.messages where id = p_message_id and recipient_id = v_uid;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select sender_fingerprint into v_fp from public.message_secrets where message_id = v_msg.id;

  insert into public.reports (message_id, reporter_id, reason, details, message_snapshot, clue_snapshot, sender_fingerprint)
  values (v_msg.id, v_uid, p_reason, v_details, v_msg.message_body, v_msg.clue, v_fp)
  on conflict (message_id, reporter_id) do update
    set reason = excluded.reason, details = excluded.details, status = 'open', created_at = now()
  returning id into v_id;
  return v_id;
end;
$$;

-- Permanently deletes the caller's account; profile, messages, secrets and
-- submission logs cascade. Reports keep their snapshot for moderation.
create or replace function public.delete_my_account()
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
  delete from auth.users where id = v_uid;
end;
$$;

-- ---------------------------------------------------------------------------
-- Moderation (users listed in public.moderators)
-- ---------------------------------------------------------------------------
create or replace function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.moderators where user_id = auth.uid());
$$;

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
    select r.id, r.message_id, r.reason, r.details, r.message_snapshot, r.clue_snapshot,
           r.status, r.created_at, r.reviewed_at,
           (r.message_id is not null),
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
  update public.reports set status = 'actioned', reviewed_at = now(), reviewed_by = v_uid
   where id = p_report_id or (v_report.message_id is not null and message_id = v_report.message_id);
  return 'actioned';
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke all on function public.normalize_sender_name(text) from public, anon, authenticated;
revoke all on function public.sanitize_text(text, boolean) from public, anon, authenticated;
revoke all on function public.is_reserved_username(text) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.get_public_profile(text) from public, anon, authenticated;
revoke all on function public.username_available(text) from public, anon, authenticated;
revoke all on function public.claim_username(text, text) from public, anon, authenticated;
revoke all on function public.submit_message(text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.open_message(uuid) from public, anon, authenticated;
revoke all on function public.guess_sender(uuid, text) from public, anon, authenticated;
revoke all on function public.get_revealed_sender(uuid) from public, anon, authenticated;
revoke all on function public.report_message(uuid, text, text) from public, anon, authenticated;
revoke all on function public.delete_my_account() from public, anon, authenticated;
revoke all on function public.is_moderator() from public, anon, authenticated;
revoke all on function public.moderation_list_reports(text, int, int) from public, anon, authenticated;
revoke all on function public.moderation_resolve_report(uuid, text) from public, anon, authenticated;

grant execute on function public.get_public_profile(text) to anon, authenticated;
grant execute on function public.username_available(text) to anon, authenticated;
grant execute on function public.claim_username(text, text) to authenticated;
grant execute on function public.open_message(uuid) to authenticated;
grant execute on function public.guess_sender(uuid, text) to authenticated;
grant execute on function public.get_revealed_sender(uuid) to authenticated;
grant execute on function public.report_message(uuid, text, text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.is_moderator() to authenticated;
grant execute on function public.moderation_list_reports(text, int, int) to authenticated;
grant execute on function public.moderation_resolve_report(uuid, text) to authenticated;

grant execute on function public.submit_message(text, text, text, text, text, text) to service_role;
grant execute on function public.normalize_sender_name(text) to service_role;
-- Used by a CHECK constraint, so anyone who may update a profile needs it.
grant execute on function public.is_reserved_username(text) to anon, authenticated, service_role;
