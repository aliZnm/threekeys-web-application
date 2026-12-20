-- ===========================================================================
-- ThreeKeys: account-free Treasure Wall
--
-- No sign-up and no admins: everyone has the same access. Each browser gets a
-- Supabase *anonymous* session (a real auth user with no email or password),
-- and that session's id is what owns a treasure and holds a person's three
-- keys. Treasures reported by 3 different people are removed automatically.
--
-- Limitation (documented in the README): someone who clears their browser
-- data or opens a private window gets a new anonymous session, and so fresh
-- keys. Nothing account-free can fully prevent that.
-- ===========================================================================

-- Treasures and keys belong to auth users directly (anonymous users have no
-- profile row).
alter table public.public_treasures drop constraint if exists public_treasures_author_id_fkey;
alter table public.public_treasures
  add constraint public_treasures_author_id_fkey foreign key (author_id) references auth.users (id) on delete cascade;

alter table public.public_treasure_guesses drop constraint if exists public_treasure_guesses_user_id_fkey;
alter table public.public_treasure_guesses
  add constraint public_treasure_guesses_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade;

-- Community reports: one per person per treasure.
create table if not exists public.wall_reports (
  treasure_id uuid not null references public.public_treasures (id) on delete cascade,
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reason text not null,
  details text,
  created_at timestamptz not null default now(),
  primary key (treasure_id, reporter_id),
  constraint wall_reports_reason check (reason in ('harassment', 'threat', 'hate', 'sexual', 'spam', 'impersonation', 'self_harm', 'other')),
  constraint wall_reports_details_length check (details is null or char_length(details) <= 500)
);
alter table public.wall_reports enable row level security;
revoke all on public.wall_reports from public, anon, authenticated;
grant all on public.wall_reports to service_role;

-- ---------------------------------------------------------------------------
-- Posting: any session (anonymous included). Limits per session, plus a
-- wall-wide brake, because new anonymous sessions are cheap to create.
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
  c_wall_per_minute constant int := 60;
  c_max_links constant int := 2;

  v_uid uuid := auth.uid();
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
  select count(*) into v_count from public.public_treasures
  where created_at > now() - interval '1 minute';
  if v_count >= c_wall_per_minute then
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
-- Reporting: 3 different people remove a treasure.
-- ---------------------------------------------------------------------------
drop function if exists public.report_public_treasure(uuid, text, text);

create function public.report_public_treasure(p_id uuid, p_reason text, p_details text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_remove_after constant int := 3;
  v_uid uuid := auth.uid();
  v_author uuid;
  v_details text := public.sanitize_text(p_details, true);
  v_count int;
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

  -- lock the treasure so simultaneous reports count correctly
  select author_id into v_author from public.public_treasures where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_author = v_uid then
    raise exception 'own_treasure' using errcode = '42501';
  end if;

  insert into public.wall_reports (treasure_id, reporter_id, reason, details)
  values (p_id, v_uid, p_reason, v_details)
  on conflict (treasure_id, reporter_id) do update set reason = excluded.reason, details = excluded.details;

  select count(*) into v_count from public.wall_reports where treasure_id = p_id;
  if v_count >= c_remove_after then
    delete from public.public_treasures where id = p_id;
    return jsonb_build_object('removed', true);
  end if;
  return jsonb_build_object('removed', false);
end;
$$;

revoke all on function public.post_public_treasure(text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.report_public_treasure(uuid, text, text) from public, anon, authenticated;
grant execute on function public.post_public_treasure(text, text, text, text, text) to authenticated;
grant execute on function public.report_public_treasure(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
