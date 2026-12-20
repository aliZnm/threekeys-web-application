# ThreeKeys

**Three keys. One secret. Can you unlock it?**

ThreeKeys is an anonymous messaging site where secrets arrive in animated 3D
treasure chests, and readers get **three golden keys** (three tries) to guess
who wrote them. A correct guess shows the sender's name. After three wrong
guesses the name stays hidden from that person for good. The message itself
can always be read.

There are two ways to use it:

- **The Treasure Wall** (`/wall`, the main experience). Signed-in users write a
  treasure addressed "To: [any name]". Every treasure appears on the public
  wall. Anyone can open and read them, and **every signed-in person gets their
  own three keys** per treasure. Whoever guesses right sees the name, just for
  them. Visitors can search the wall by name.
- **Private treasures** (`/u/username`). Each person also has a personal link.
  Messages sent there go only to that person's Treasure Room, and only they
  can read and guess them.

- Frontend: React 19, Vite, TypeScript, Tailwind CSS v4, React Router,
  Three.js / React Three Fiber / drei, GSAP and Lucide icons.
- Backend: Supabase (Postgres with Row Level Security, Auth, one Edge Function).
- Hosting: Vercel (static SPA). It works on the free tiers of both services.
- Languages: English and Arabic, with full right-to-left layout.

---

## Contents

1. [How it works](#how-it-works)
2. [Project structure](#project-structure)
3. [Local development](#local-development)
4. [Supabase setup](#supabase-setup)
5. [Environment variables](#environment-variables)
6. [Deploying to Vercel](#deploying-to-vercel)
7. [Testing](#testing)
8. [Security model](#security-model)
9. [Replacing the procedural chest with a GLB model](#replacing-the-procedural-chest-with-a-glb-model)
10. [Free-tier notes](#free-tier-notes)
11. [Security checklist before launch](#security-checklist-before-launch)
12. [What has and has not been verified](#what-has-and-has-not-been-verified)

---

## How it works

| Step | Where it happens |
| --- | --- |
| A visitor opens `/u/sarah`, writes a message, a clue (optional) and their name, and picks a chest style | `PublicProfilePage` |
| The form posts to the **`send-treasure` Edge Function**. It validates the input, checks Turnstile if enabled, computes an HMAC fingerprint of the IP and calls `submit_message` with the service role | `supabase/functions/send-treasure` |
| `submit_message` (Postgres) cleans the text, applies rate limits and duplicate checks, and stores the message in `messages` and the name in `message_secrets` | `20261219000003_functions.sql` |
| Sarah signs in and sees her chests in the Treasure Room. Chest states are drawn as lightweight SVGs, with no WebGL per card | `TreasureRoomPage` |
| Opening a chest plays the 3D sequence (`open_message` marks it opened) and shows the message as normal HTML | `OpenTreasurePage`, `TreasureExperience` |
| Each guess calls `guess_sender`. It locks the row, uses one key (right or wrong), compares normalised names, and returns the real name **only** when the guess is correct | `guess_sender` |

The browser never receives the sender's name, its normalised form, a hash of it
or anything else it could be worked out from, until a guess is correct. Keys are
counted in the database, so a reload, a second tab or a direct API call cannot
get keys back.

### The Treasure Wall

| Step | Where it happens |
| --- | --- |
| A signed-in user fills in "Who is it for?", their name, the message, a clue (optional) and a chest | `WallWritePage` → `post_public_treasure` (same cleaning, link limit, rate limits and duplicate checks as private treasures, per author) |
| Everyone browses `/wall` and can search by the "To" name. Cards show the viewer's own progress | `WallPage` → `list_public_treasures` |
| Anyone reads a treasure. Signed-in viewers open it, which creates their three keys | `WallTreasurePage` → `get_public_treasure`, `open_public_treasure` |
| Each guess uses one of **that viewer's** keys and reveals the name only to them | `guess_public_treasure` (row lock per treasure and viewer) |
| The author sees their own treasure, can delete it, and cannot guess it | `delete_my_public_treasure` |
| Any signed-in user can report a treasure. Moderators can remove it and block the author from posting | `report_public_treasure`, moderation functions |

The wall uses its own tables (`public_treasures`, `public_treasure_secrets`,
`public_treasure_guesses`) with RLS on and **no grants to client roles**.
Everything goes through the functions above, which never return the sender
name or the author, except the name to someone who guessed it or to the author.

### Name matching

A guess is compared after normalising both names in the same way, in SQL
(`normalize_sender_name`) and in TypeScript (`supabase/functions/_shared/text.ts`).
A test checks that the two versions agree:

- Unicode NFKC, trimming, and collapsing runs of whitespace into one space
- Case-insensitive (`JAMIE lee` = `Jamie Lee`)
- Arabic: tashkeel (diacritics), tatweel (ـ), zero-width and bidi control
  characters are ignored. `مُحَمَّد` = `محمـد` = `محمد`
- Letters are **not** merged: `أحمد` ≠ `احمد`, `ة` ≠ `ه`, `ى` ≠ `ي`.
  There is no fuzzy matching and no hints.

---

## Project structure

```
src/
  components/          shared React components (TreasureExperience, GuessPanel, ShareCardDialog …)
  components/three/    3D scene: TreasureChest, TreasureChestLid, GoldenLock, GoldenKey,
                       FloatingLetter, MagicParticles, ChestPlatform, SceneLighting,
                       ChestAnimationController, ChestStage (lazy-loaded), rig.ts, materials.ts
  components/ui/       buttons, fields, dialogs, toasts, SVG chest illustration, logo …
  pages/               one file per route (legal pages under pages/legal)
  hooks/               useAuth, useI18n, useReducedMotion, useUsernameCheck …
  services/            Supabase calls (auth, profiles, messages, treasures, moderation)
  lib/                 env, Supabase client, device/WebGL detection, share helpers, share-card renderer
  locales/             en.ts (source of truth for keys) and ar.ts
  styles/index.css     Tailwind theme tokens and component classes
  types/
public/                favicon, manifest, robots.txt, assets/og-image.jpg, apple-touch-icon
supabase/
  migrations/          schema → security (RLS + grants) → functions
  functions/send-treasure/   Edge Function (index.ts = Deno entry, handler.ts = testable logic)
  functions/_shared/text.ts  validation and normalisation shared by the Edge Function, the frontend and tests
  config.toml
tests/
  db/      tests against real Postgres for RLS, guessing, submission, moderation and normalisation
  edge/    Edge Function handler, as unit tests and against the real database
  unit/    text helpers, locale completeness
scripts/
  pg-test-cluster.mjs      starts a throwaway Postgres 16 with the migrations applied
  e2e/local-supabase.mjs   TEST-ONLY local stand-in for Supabase (PostgREST + mini auth)
  e2e/run-e2e.cjs          end-to-end browser test (Playwright)
  screenshots.cjs          responsive sweep (5 widths × 2 languages, overflow check)
  generate-assets.cjs      regenerates og-image.jpg and apple-touch-icon.png
```

---

## Local development

Requirements: Node 20.19+ or 22+, npm.

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run dev
```

Without Supabase values the site still runs. The landing page, the demo
(`/demo`) and the legal pages work fully. Pages that need the backend show a
"backend not configured" notice.

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | type-check, then production build into `dist/` |
| `npm run typecheck` | `tsc -b` |
| `npm run lint` | oxlint |
| `npm test` | all Vitest suites (starts a local Postgres, see [Testing](#testing)) |
| `npm run test:unit` | only the tests that need no database |
| `npm run test:db` | only the database tests |
| `npm run e2e:local-api` / `npm run e2e` / `npm run e2e:screens` | browser tests, see [Testing](#testing) |

---

## Supabase setup

### 1. Create the project

Create a free project at <https://supabase.com>. Note the **Project URL**, the
**anon / publishable key** and the **service-role key**. The service-role key
is used only inside the Edge Function. It never goes in the frontend, in
`.env.local` or in Vercel.

### 2. Apply the migrations

With the [Supabase CLI](https://supabase.com/docs/guides/cli):

```bash
npx supabase login
```

```bash
npx supabase link --project-ref YOUR_PROJECT_REF
```

```bash
npx supabase db push
```

Alternatively, paste the files in `supabase/migrations/` into the SQL
editor, **in filename order**: schema, security, functions, then
`20261220000001_public_wall.sql` (the Treasure Wall). Each must say
**Success** before you run the next. If the app later reports
"Could not find the function … in the schema cache", run
`notify pgrst, 'reload schema';` in the SQL editor.

### 3. Configure Auth

Dashboard → **Authentication → URL Configuration**:

- **Site URL**: `https://your-domain.example`
- **Redirect URLs**: add
  - `https://your-domain.example/room`
  - `https://your-domain.example/welcome`
  - `https://your-domain.example/reset-password`
  - `http://localhost:5173/**` (for local development)

**Email/password:** enabled by default. Keep "Confirm email" on for production.
The built-in email sender on the free tier is heavily rate-limited, so set up
custom SMTP (Authentication → Emails → SMTP) before launch. You can also edit
the email templates there.

**Google (optional):**

1. In Google Cloud Console, create an OAuth client of type *Web application*.
   Set the authorised redirect URI to
   `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`.
2. Supabase → Authentication → Providers → Google: enable it and paste the
   client ID and secret.
3. Set `VITE_ENABLE_GOOGLE_AUTH=true` in the frontend env. The Google button is
   hidden otherwise.

New Google users go to `/welcome` to choose their username.

### 4. Deploy the Edge Function

```bash
npx supabase functions deploy send-treasure --no-verify-jwt
```

`--no-verify-jwt` is required because anonymous visitors call it. The function
does its own validation, rate limiting and optional captcha check.
`supabase/config.toml` also sets `verify_jwt = false` for it.

Set its secrets. `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided
automatically.

```bash
npx supabase secrets set FINGERPRINT_SECRET="$(openssl rand -hex 32)"
```

```bash
npx supabase secrets set ALLOWED_ORIGINS="https://your-domain.example"
```

Optional, if you use Cloudflare Turnstile:

```bash
npx supabase secrets set TURNSTILE_SECRET_KEY="0x..."
```

`FINGERPRINT_SECRET` is the HMAC key used to fingerprint sender IPs for rate
limiting and blocking. Raw IPs are never stored. If it is missing, the function
falls back to the service-role key. Set your own value anyway, so the
fingerprint key can be rotated separately.

### 5. Add moderators

Moderators are listed in a table that only the service role can write to. Run
this in the SQL editor:

```sql
insert into public.moderators (user_id)
select id from public.profiles where username = 'your_username';
```

They can then open `/moderation` to review reports. The actions are dismiss,
remove the message, and remove the message and block the sender's fingerprint.
Moderators see the reported message and clue but **not** the sender's name or
fingerprint.

---

## Environment variables

### Frontend (Vite, public by design)

| Name | Required | Description |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | yes | `https://YOUR_PROJECT_REF.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | yes | anon / publishable key. Safe to expose because RLS and function grants protect the data |
| `VITE_SITE_URL` | recommended | public origin, used in share links, auth redirects and OG tags. On Vercel it falls back to `VERCEL_PROJECT_PRODUCTION_URL` |
| `VITE_ENABLE_GOOGLE_AUTH` | no | `true` shows "Continue with Google" |
| `VITE_TURNSTILE_SITE_KEY` | no | enables the Turnstile widget on the send form |

Every `VITE_*` value ends up in the JavaScript bundle. **Never put a secret in a
`VITE_*` variable.**

### Edge Function secrets (server only)

| Name | Required | Description |
| --- | --- | --- |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | provided by Supabase | |
| `FINGERPRINT_SECRET` | strongly recommended | 32+ random bytes |
| `ALLOWED_ORIGINS` | recommended | comma-separated list of origins allowed to call the function. The default `*` is fine for testing |
| `TURNSTILE_SECRET_KEY` | only with Turnstile | when set, every submission must pass Turnstile |

---

## Deploying to Vercel

1. Push the repository to GitHub and import it in Vercel. It detects Vite on its
   own: build command `npm run build`, output folder `dist`.
2. Add the frontend variables above under Project → Settings → Environment
   Variables.
3. Deploy. `vercel.json` already provides:
   - SPA rewrites, so `/u/sarah` and `/room/…` work on reload
   - long-lived caching for hashed assets
   - security headers: CSP (allows only this site, `*.supabase.co` and
     Cloudflare Turnstile), HSTS, `X-Frame-Options: DENY`,
     `Referrer-Policy`, `Permissions-Policy`
4. Add your Vercel domain to the Supabase redirect URLs and to
   `ALLOWED_ORIGINS`.

If you host elsewhere, copy the rewrites and headers from `vercel.json`.

---

## Testing

### Automated checks

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

`npm test` starts a throwaway **Postgres 16** cluster in `.pgtest/` on port
54329. It installs a small Supabase stand-in (`anon`, `authenticated` and
`service_role` roles, `auth.users`, `auth.uid()`, Supabase's default grants) and
applies the real migrations. If you already have a database, set
`TEST_DATABASE_URL` instead. The tests need `initdb` and `pg_ctl` on the `PATH`
(on Debian/Ubuntu: `apt install postgresql`).

What the suites cover:

- **Treasure Wall:** names hidden from everyone but the guesser and the author,
  separate three keys per person (10 simultaneous guesses use exactly 3),
  search treated as plain text, authors can't guess, validation, rate limits,
  blocking, reports and moderation, account deletion.
- **Guessing:** a correct guess reveals the name. A wrong guess uses one key.
  The third wrong guess buries the name. No guessing after solved or failed. Only
  the owner can guess. Name matching follows the rules above, with no fuzzy
  matches. **12 simultaneous wrong guesses use exactly 3 keys.** A right guess
  racing a wrong one is resolved consistently.
- **Authorisation:** `message_secrets`, `submission_log`, `sender_blocks`,
  `moderators` and `reports` cannot be read by `anon` or `authenticated`. Users
  can't read or change other users' messages. Attempts and status can't be
  changed with a direct update. `anon` can't insert messages.
- **Submission:** length limits in code points, cleaning of control and bidi
  characters, too many links, paused or disabled recipients, blocked senders,
  rate limits (also under concurrency) and duplicates.
- **Profiles:** usernames are unique regardless of case, reserved names are
  refused, renaming works, account deletion cascades.
- **Moderation:** non-moderators are refused, reports contain no names or
  fingerprints, remove and block actions work.
- **Edge Function handler:** CORS, method and size limits, honeypot,
  too-fast submissions, mapping of validation errors, Turnstile calls (mocked),
  IP fingerprinting, and a full run against the real database.
- **Locales:** every English key exists in Arabic with the same placeholders.

### End-to-end browser tests (no Supabase account needed)

`scripts/e2e/local-supabase.mjs` is a **test-only** stand-in. It runs
[PostgREST](https://postgrest.org) against the test database, plus a small
gateway that copies the Supabase Auth endpoints the app uses and runs the real
Edge Function handler. It is not meant for production.

```bash
node scripts/pg-test-cluster.mjs start
```

Download a PostgREST v12 binary from its GitHub releases, then:

```bash
POSTGREST_BIN=/path/to/postgrest npm run e2e:local-api
```

That prints an `ANON_KEY`. In a second terminal, build against it and serve:

```bash
VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_ANON_KEY=<printed key> VITE_SITE_URL=http://localhost:4174 npx vite build --outDir dist-e2e
```

```bash
npx vite preview --outDir dist-e2e --port 4174
```

```bash
ANON_KEY=<printed key> npm run e2e -- http://localhost:4174 http://localhost:54321 postgres://postgres@127.0.0.1:54329/postgres e2e-shots
```

`run-e2e.cjs` uses the real UI to:

- register (live username check, duplicate usernames regardless of case)
- send anonymously, including the 7-step sealing animation, the confirmation
  page and duplicate protection
- correct guess on the first try, with the reveal surviving a reload, and check
  the name is never in localStorage or sessionStorage
- three wrong guesses with reloads in between (keys stay used), the buried
  state, and that no name appears in the page
- correct guess on the third try
- 8 simultaneous API guesses using exactly 3 keys
- Arabic RTL and a guess written without tashkeel and with tatweel
- reporting, the moderator view (no names), remove and block
- another user getting "not found" on someone else's chest
- pausing the inbox, deleting a treasure, the share-card preview and account
  deletion

`wall-e2e.cjs` tests the Treasure Wall the same way: writing a treasure,
visitors reading without names, search, sign-in to guess, a wrong guess that
survives a reload, a correct guess revealed only to that person, a third person
still having all three keys, reporting, Arabic layout, no sideways scrolling
from 320 to 1280 px, and deleting:

```bash
node scripts/e2e/wall-e2e.cjs http://localhost:4174 postgres://postgres@127.0.0.1:54329/postgres e2e-wall-shots
```

Responsive sweep (5 widths × 2 languages; fails on horizontal overflow or
wrong text direction):

```bash
npm run e2e:screens -- http://localhost:4174 screenshots you@example.test yourpassword
```

### Manual checklist (with a real Supabase project)

- [ ] Sign-up confirmation email arrives, and its link lands on `/room`
- [ ] Password reset email → `/reset-password` → new password works
- [ ] Google sign-in → `/welcome` → choose a username
- [ ] Edge Function deployed with `--no-verify-jwt`, and a message can be sent from `/u/<you>`
- [ ] With Turnstile on, the widget appears and sending works. With a wrong secret, sending is refused
- [ ] Shared links show the OG image (check with a link-preview debugger)

---

## Security model

- **No direct writes by visitors.** `anon` has no table privileges. Messages
  can only be created by `submit_message`, which only `service_role` may run,
  and only the Edge Function holds that key.
- **Hidden names.** `message_secrets` has RLS turned on, no policies, and no
  grants to `anon` or `authenticated`. Names leave the database only through
  `guess_sender`, on a correct guess, and `get_revealed_sender`, once a message
  is solved. Both check that `auth.uid()` owns the message.
- **Keys are counted in the database.** `guess_sender` takes
  `SELECT … FOR UPDATE` on the message, so simultaneous guesses are handled one
  at a time. Attempts and status columns can't be changed with a direct update.
- **Security-definer functions** use `set search_path = ''` and fully qualified
  names. `EXECUTE` is revoked from `public` and granted to specific roles only.
- **Little data about senders.** Only the name (needed for the game) is kept,
  plus an HMAC of the IP. The raw IP is never stored. Rate-limit records are
  deleted after about 2 days.
- **Abuse controls:** per-fingerprint and per-recipient rate limits (with an
  advisory lock so parallel requests can't slip past), duplicate detection,
  a limit on links, a honeypot field, a minimum fill time, optional Turnstile,
  sender blocking, reports and moderation.
- **Text is cleaned** of control, zero-width and bidi-override characters on
  the server. React escapes all output, and there is no `dangerouslySetInnerHTML`.
- **No names in the browser.** Revealed names are kept in React state only,
  never in localStorage or sessionStorage.
- **Honest anonymity.** The privacy page explains that anonymity is towards
  other users. Platform administrators and infrastructure providers can
  technically access stored data.

---

## Replacing the procedural chest with a GLB model

The chest is built from Three.js shapes and procedural textures, so it needs no
asset licences. Animations do not refer to the mesh directly. They drive the
**rig** (`src/components/three/rig.ts`):

| Handle | Used for |
| --- | --- |
| `root` | the whole chest group (vanish and scale effects) |
| `lid` | rotated on X to open (`LID_OPEN_ANGLE`). Place its pivot on the hinge |
| `lock`, `shackle` | the lock drops and the shackle lifts |
| `compartmentLid` | the inner compartment lid |
| `innerLight`, `glow` | the light inside the chest |
| `letter` | the floating parchment (`FloatingLetter`) |

To use a model:

1. Put the file in `public/assets/models/chest.glb`. Use a CC0 or properly
   licensed model, and keep it under about 1–2 MB, compressed with Draco or
   Meshopt if needed.
2. Write a `GltfChest` component with the same props as `TreasureChest`
   (`style`, `rig`). Load the model with drei's `useGLTF('/assets/models/chest.glb')`,
   find the nodes (for example `scene.getObjectByName('Lid')`), and assign them
   to `rig.current.lid`, `rig.current.lock` and so on, in a `useLayoutEffect`.
3. In `ChestStage.tsx`, render `<GltfChest>` instead of `<TreasureChest>`.
   `ChestAnimationController`, the particles and the letter need no changes.
4. Add the model's host to the CSP in `vercel.json` if you don't serve it from
   the same origin.

---

## Free-tier notes

Limits change. Check the current Supabase and Vercel pricing pages.

- **Supabase Free:** a small database (about 500 MB), monthly limits on Edge
  Function calls and active users, and **projects pause after about a week
  without activity**. Text messages are small, and records older than about
  2 days are removed from `submission_log` automatically.
- **Built-in Supabase email** is limited to a few emails per hour. Use custom
  SMTP (many providers have free tiers) for real sign-ups.
- **Vercel Hobby** is for non-commercial use. The site is purely static, so it
  needs no serverless functions on Vercel.
- **Bundle:** the 3D code (about 240 KB gzipped) is loaded only on pages that
  show a chest. The Treasure Room grid uses SVG.
- The site uses no paid APIs. Turnstile is free.

---

## Security checklist before launch

- [ ] The service-role key appears only in Supabase secrets, never in Vercel or in any `VITE_*` variable
- [ ] `FINGERPRINT_SECRET` is set to a random value
- [ ] `ALLOWED_ORIGINS` is limited to your domain(s)
- [ ] Email confirmation is on and custom SMTP is set up
- [ ] Redirect URLs list only your domains (and localhost while developing)
- [ ] Turnstile is set up (recommended once traffic is real)
- [ ] At least one moderator is added, and someone reviews `/moderation` regularly
- [ ] The `[PLACEHOLDER]` fields in Privacy, Terms and Guidelines are filled in, and the pages are reviewed by someone qualified for your jurisdiction
- [ ] Supabase advisors (Dashboard → Advisors → Security) show no errors
- [ ] `.env*` files are not committed (`.gitignore` already excludes them)
- [ ] Database backups are planned (the free tier has no point-in-time recovery)

---

## What has and has not been verified

**Verified in development** (typecheck, lint, Vitest against real Postgres 16,
Playwright against the production build using real migrations through PostgREST):
all database logic and permissions, the Edge Function handler logic, every
UI flow in the end-to-end list above, the demo, WebGL fallback (`?webgl=0`),
reduced motion, English and Arabic at 320–1280 px.

**Not verified, because it needs real credentials or hosted services:**

- Supabase-hosted Auth: confirmation and reset emails, Google OAuth, and the
  real GoTrue token flow. The tests use a stand-in.
- Running the Edge Function on Supabase's Deno runtime. The handler is tested
  in Node, and `index.ts` is a thin Deno wrapper.
- Cloudflare Turnstile against the real API. The tests mock it.
- Vercel deployment, its headers and CSP in a live browser, and OG previews on
  social networks.
- Real GPUs and phones. 3D rendering was checked with SwiftShader (software
  WebGL) only.
