-- ThreeKeys: core schema
-- Tables, constraints, indexes and cascade rules.
-- Security (RLS, grants) lives in 20261219000002_security.sql,
-- backend functions in 20261219000003_functions.sql.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Normalises a sender name / guess for comparison.
--   * Unicode NFKC (folds Arabic presentation forms, full-width Latin, etc.)
--   * removes Arabic tatweel (U+0640) and tashkeel/harakat (U+064B-U+065F, U+0670)
--   * removes zero-width and bidi control characters
--   * collapses every run of whitespace into one space and trims
--   * lower-cases with ICU root rules (independent of the database locale)
-- Letters are never substituted: hamza forms (أ إ آ ا), taa marbuta (ة/ه)
-- and alef maksura (ى/ي) stay distinct, because they are meaningful.
-- This MUST stay in sync with src/lib/normalize.ts (tests/db/normalize.test.ts checks parity).
create or replace function public.normalize_sender_name(p_input text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select lower(
    btrim(
      regexp_replace(
        regexp_replace(
          normalize(p_input, NFKC),
          '[\u0640\u064B-\u065F\u0670\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]',
          '',
          'g'
        ),
        '[\s\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+',
        ' ',
        'g'
      ),
      ' '
    ) collate "und-x-icu"
  );
$$;

-- Removes control characters and bidi overrides from free text.
-- p_multiline = true keeps line breaks (max two in a row), otherwise all
-- whitespace is collapsed to single spaces.
create or replace function public.sanitize_text(p_input text, p_multiline boolean)
returns text
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  v text := p_input;
begin
  if v is null then
    return null;
  end if;
  v := normalize(v, NFC);
  v := replace(v, E'\r\n', E'\n');
  v := replace(v, E'\r', E'\n');
  -- C0/C1 controls except \n and \t, DEL, bidi overrides/isolates, BOM
  v := regexp_replace(v, '[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069\uFEFF]', '', 'g');
  v := replace(v, E'\t', ' ');
  if p_multiline then
    v := regexp_replace(v, '[ \u00A0]+\n', E'\n', 'g');
    v := regexp_replace(v, '\n{3,}', E'\n\n', 'g');
    v := regexp_replace(v, '[ \u00A0]{2,}', ' ', 'g');
  else
    v := regexp_replace(v, '[\s\u00A0\u2028\u2029]+', ' ', 'g');
  end if;
  return btrim(v, E' \n');
end;
$$;

create or replace function public.is_reserved_username(p_username text)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select lower(p_username) = any (array[
    'admin', 'administrator', 'root', 'system', 'support', 'help', 'moderator', 'moderation',
    'mod', 'threekeys', 'three_keys', 'official', 'staff', 'team', 'security', 'api', 'auth',
    'login', 'logout', 'register', 'signup', 'signin', 'settings', 'room', 'demo', 'privacy',
    'terms', 'guidelines', 'about', 'null', 'undefined', 'anonymous', 'everyone', 'u'
  ]);
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  display_name text not null,
  accepting_messages boolean not null default true,
  profile_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,20}$'),
  constraint profiles_username_not_reserved check (not public.is_reserved_username(username)),
  constraint profiles_display_name_length check (char_length(btrim(display_name)) between 1 and 40)
);

-- Usernames are stored lower-case, so this unique index makes them case-insensitive.
create unique index profiles_username_key on public.profiles (username);

-- ---------------------------------------------------------------------------
-- messages (the treasure chests)
-- ---------------------------------------------------------------------------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  message_body text not null,
  clue text,
  chest_style text not null default 'classic',
  attempts_remaining smallint not null default 3,
  status text not null default 'unopened',
  opened_at timestamptz,
  solved_at timestamptz,
  failed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint messages_body_length check (char_length(message_body) between 1 and 500),
  constraint messages_clue_length check (clue is null or char_length(clue) between 1 and 100),
  constraint messages_chest_style check (chest_style in ('classic', 'royal', 'midnight')),
  constraint messages_attempts_range check (attempts_remaining between 0 and 3),
  constraint messages_status check (status in ('unopened', 'opened', 'solved', 'failed')),
  constraint messages_unopened_consistency check (status <> 'unopened' or (attempts_remaining = 3 and opened_at is null)),
  constraint messages_solved_consistency check ((status = 'solved') = (solved_at is not null)),
  constraint messages_failed_consistency check ((status = 'failed') = (failed_at is not null)),
  constraint messages_failed_no_attempts check (status <> 'failed' or attempts_remaining = 0),
  constraint messages_open_attempts check (status not in ('unopened', 'opened') or attempts_remaining > 0)
);

create index messages_recipient_created_idx on public.messages (recipient_id, created_at desc, id desc);
create index messages_recipient_status_created_idx on public.messages (recipient_id, status, created_at desc);

-- ---------------------------------------------------------------------------
-- message_secrets (never exposed to clients)
-- ---------------------------------------------------------------------------
create table public.message_secrets (
  message_id uuid primary key references public.messages (id) on delete cascade,
  sender_name text not null,
  normalized_sender_name text not null,
  -- HMAC of the sender's IP address (computed in the Edge Function with a
  -- server-side secret). Used only for rate limiting and abuse blocking.
  sender_fingerprint text,
  created_at timestamptz not null default now(),
  constraint message_secrets_name_length check (char_length(sender_name) between 1 and 50),
  constraint message_secrets_normalized_present check (char_length(normalized_sender_name) between 1 and 50)
);

create index message_secrets_fingerprint_idx on public.message_secrets (sender_fingerprint);

-- ---------------------------------------------------------------------------
-- reports
-- ---------------------------------------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  -- set null so a report (and its snapshot) survives deletion of the message
  message_id uuid references public.messages (id) on delete set null,
  reporter_id uuid references public.profiles (id) on delete set null,
  reason text not null,
  details text,
  message_snapshot text not null,
  clue_snapshot text,
  sender_fingerprint text,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null,
  constraint reports_reason check (reason in ('harassment', 'threat', 'hate', 'sexual', 'spam', 'impersonation', 'self_harm', 'other')),
  constraint reports_details_length check (details is null or char_length(details) <= 500),
  constraint reports_status check (status in ('open', 'dismissed', 'actioned')),
  constraint reports_unique_per_reporter unique (message_id, reporter_id)
);

create index reports_status_created_idx on public.reports (status, created_at desc);
create index reports_fingerprint_idx on public.reports (sender_fingerprint);

-- ---------------------------------------------------------------------------
-- moderation & abuse prevention
-- ---------------------------------------------------------------------------
create table public.moderators (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.sender_blocks (
  sender_fingerprint text primary key,
  reason text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Short-lived log used for rate limiting and duplicate detection.
-- Rows older than two days are purged automatically by submit_message().
create table public.submission_log (
  id bigint generated always as identity primary key,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  sender_fingerprint text not null,
  content_hash text not null,
  global_content_hash text not null,
  created_at timestamptz not null default now()
);

create index submission_log_fingerprint_idx on public.submission_log (sender_fingerprint, created_at desc);
create index submission_log_recipient_idx on public.submission_log (recipient_id, created_at desc);
create index submission_log_content_idx on public.submission_log (recipient_id, content_hash);
create index submission_log_global_content_idx on public.submission_log (recipient_id, global_content_hash);
create index submission_log_created_idx on public.submission_log (created_at);
