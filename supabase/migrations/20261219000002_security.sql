-- ThreeKeys: Row Level Security and privileges.
--
-- Supabase grants ALL on new public tables and EXECUTE on new functions to
-- anon/authenticated by default, so everything here starts from "revoke all"
-- and re-grants only what the frontend genuinely needs.

alter table public.profiles enable row level security;
alter table public.messages enable row level security;
alter table public.message_secrets enable row level security;
alter table public.reports enable row level security;
alter table public.moderators enable row level security;
alter table public.sender_blocks enable row level security;
alter table public.submission_log enable row level security;

revoke all on table
  public.profiles,
  public.messages,
  public.message_secrets,
  public.reports,
  public.moderators,
  public.sender_blocks,
  public.submission_log
from public, anon, authenticated;

revoke all on sequence public.submission_log_id_seq from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- profiles: owners read their own row and may update a few columns.
-- Public profile lookups go through get_public_profile() which exposes only
-- username, display_name and whether messages are accepted.
-- ---------------------------------------------------------------------------
grant select on public.profiles to authenticated;
grant update (display_name, accepting_messages, profile_enabled) on public.profiles to authenticated;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- messages: recipients read and delete their own chests. Status/attempt
-- changes happen only in security-definer functions (no UPDATE grant).
-- Inserts happen only through submit_message() (service role).
-- ---------------------------------------------------------------------------
grant select, delete on public.messages to authenticated;

create policy messages_select_own on public.messages
  for select to authenticated
  using (recipient_id = (select auth.uid()));

create policy messages_delete_own on public.messages
  for delete to authenticated
  using (recipient_id = (select auth.uid()));

-- message_secrets, reports, moderators, sender_blocks, submission_log:
-- RLS enabled with NO policies and no grants => unreachable from clients.
-- They are only touched by security-definer functions below.

-- The service role (used only inside the Edge Function) gets what it needs.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
