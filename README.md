# ThreeKeys

**Three keys. One secret. Can you unlock it?**

ThreeKeys is a public wall of anonymous messages. Each message sits in an
animated 3D treasure chest addressed "To: [a name]". Anyone can open a chest
and read it, and **every visitor gets their own three golden keys** (three
guesses) to work out who wrote it. A correct guess shows the writer's name to
that visitor only. After three wrong guesses the name stays hidden from that
visitor for good.

There are **no accounts**: no sign-up, no email, no password, no moderators.
Everyone has the same access. The home page is the wall.

- Frontend: React 19, Vite, TypeScript, Tailwind CSS v4, React Router,
  Three.js / React Three Fiber / drei, GSAP and Lucide icons.
- Backend: Supabase (Postgres with Row Level Security, anonymous Auth sessions).
- Hosting: Vercel (static SPA). It works on the free tiers of both services.
- Languages: English and Arabic, with full right-to-left layout.

---

## How it works

| Route | What it does |
| --- | --- |
| `/` | The wall: every treasure, newest first, searchable by the "To" name |
| `/wall/new` | Write a treasure: who it's for, your name, the message, an optional clue, a chest design |
| `/wall/:id` | Open a treasure, read it, and use your three keys |
| `/privacy`, `/terms`, `/guidelines` | Legal templates (fill in the placeholders before launch) |

**How keys are remembered without accounts.** The first time someone writes,
opens, guesses or reports, the browser signs in with a Supabase **anonymous
session** (`signInAnonymously()`, see `src/services/session.ts`). That session's
random user ID owns their treasures and their keys. Nothing personal is asked
for or stored about it.

**Known limitation (by design, because there are no accounts):** someone who
opens a private window, uses another browser, or clears their site data gets a
new session and therefore three new keys. They also lose the ability to delete
treasures they wrote from the old session. If stopping that matters to you,
you need some form of account; ThreeKeys deliberately has none.

**Reports.** Anyone can report a treasure. When **three different sessions**
report it, it is deleted automatically, together with its hidden name and all
guesses (`report_public_treasure`). The writer cannot report their own
treasure, and repeat reports from the same session count once.

**Deleting.** The writer can delete their treasure from the same browser.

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
  pages/               WallPage (home), WallWritePage, WallTreasurePage, NotFound, legal/
  components/          TreasureExperience, GuessPanel, WallCard, ReportDialog, ChestStylePicker …
  components/three/    3D scene: TreasureChest, lid, lock, key, letter, particles, ChestStage (lazy-loaded)
  components/ui/       header, footer, buttons, fields, dialogs, toasts, logo, share buttons …
  services/            session.ts (anonymous session), wall.ts (database calls), errors.ts
  hooks/ lib/ locales/ styles/ types/
supabase/
  migrations/          run in filename order (see "Supabase setup")
  functions/           older private-message Edge Function; NOT used by the wall (see below)
  config.toml          local CLI config (anonymous sign-ins on)
tests/
  db/      tests against real Postgres for the wall, permissions, guessing and normalisation
  edge/    tests for the unused Edge Function
  unit/    text helpers, locale completeness
scripts/
  pg-test-cluster.mjs      starts a throwaway Postgres 16 with the migrations applied
  e2e/local-supabase.mjs   TEST-ONLY local stand-in for Supabase (PostgREST + mini auth)
  e2e/wall-e2e.cjs         end-to-end browser test (Playwright)
  generate-assets.cjs      regenerates og-image.jpg and apple-touch-icon.png
```

The first three migrations and the `send-treasure` Edge Function come from an
earlier version that had accounts and private inboxes. The wall does not call
them, but the later migrations build on their tables and helper functions, so
keep running all migrations in order.

---

## Local development

```bash
npm install
```

```bash
cp .env.example .env.local
```

Fill in `.env.local` (see "Environment variables"), then:

```bash
npm run dev
```

Open http://localhost:5173.

---

## Supabase setup

1. **Create a project** at supabase.com (free tier is fine).
2. **Run the migrations.** In the Dashboard open **SQL Editor**, and run each
   file from `supabase/migrations/` **in filename order**, one at a time:
   1. `20261219000001_schema.sql`
   2. `20261219000002_security.sql`
   3. `20261219000003_functions.sql`
   4. `20261220000001_public_wall.sql`
   5. `20261220000002_anonymous_wall.sql`

   Or, with the Supabase CLI linked to your project: `npx supabase db push`.
3. **Turn on anonymous sign-ins.** Dashboard → **Authentication → Sign In /
   Providers** → enable **Allow anonymous sign-ins** → Save. Without this the
   site shows "anonymous sign-ins are turned off in Supabase" when someone
   tries to write or guess.
4. **(Recommended)** Dashboard → Authentication → Rate Limits: keep a sensible
   limit on anonymous sign-ins per IP (the default is fine to start).
5. Copy the **Project URL** and the **anon / publishable key** from
   Project Settings → API into your environment variables.

Email settings, Site URL and redirect URLs no longer matter, because nobody
signs up or receives email.

---

## Environment variables

All of these are public (they end up in the browser bundle):

| Variable | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | `https://<project-ref>.supabase.co` (just the origin; a pasted `/rest/v1/` path is stripped automatically) |
| `VITE_SUPABASE_ANON_KEY` | the anon or publishable key |
| `VITE_SITE_URL` | where the site is hosted, e.g. `https://threekeys.vercel.app` (used in share links) |

Never put the service-role key in any `VITE_*` variable, in Vercel, or in git.

---

## Deploying to Vercel

1. Import the GitHub repository in Vercel. The framework preset is **Vite**
   (build `npm run build`, output `dist`). `vercel.json` already sets SPA
   rewrites and security headers.
2. Add the three environment variables above (with `VITE_SITE_URL` set to your
   Vercel URL).
3. Deploy.

---

## Testing

### Automated checks

```bash
npm run typecheck
```

```bash
npm run lint
```

```bash
npm test
```

`npm test` starts a throwaway local Postgres 16 (it needs the `postgresql`
server binaries installed), applies every migration, and runs the database
tests as the real `anon` / `authenticated` roles. The wall tests cover:

- names never returned to anyone except the writer or a visitor who guessed right
- three keys per session, counted under a row lock (parallel guesses can't cheat)
- the hidden-name tables and the reports table closed to clients
- rate limits (per writer and wall-wide), duplicate detection, input limits
- automatic removal on the third distinct report, including five simultaneous reports

Stop the test database afterwards with `node scripts/pg-test-cluster.mjs stop`.

### End-to-end browser test (no Supabase account needed)

```bash
node scripts/pg-test-cluster.mjs start
```

```bash
POSTGREST_BIN=/path/to/postgrest npm run e2e:local-api
```

This prints an `ANON_KEY`. In another terminal, build against it and serve the build:

```bash
VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_ANON_KEY=<key> VITE_SITE_URL=http://localhost:4174 npx vite build --outDir dist-e2e
```

```bash
npx vite preview --outDir dist-e2e --port 4174
```

```bash
ANON_KEY=<key> npm run e2e -- http://localhost:4174
```

`wall-e2e.cjs` uses separate browser contexts as separate people. It writes a
treasure with no sign-up, checks the wall and search show no sender names,
guesses wrong, reloads (the used key stays used), guesses right, checks the
name is never saved in browser storage, checks a new person still has three
keys, has three people report it until it is removed, has the writer delete
another treasure, and checks for sideways scrolling at 320–1280 px in English
and Arabic.

---

## Security model

- **No unrestricted inserts.** Clients have no table privileges on the wall
  tables. Writing, guessing, reporting and deleting go through
  security-definer functions that check `auth.uid()` (the anonymous session),
  validate input, and enforce rate limits (5 per 10 minutes and 30 per day per
  session, 60 per minute across the whole wall) and duplicate detection.
- **Hidden names.** `public_treasure_secrets` has RLS on, no policies, and no
  grants. `get_public_treasure` returns the name only to the writer's session
  or a session that solved it. `guess_public_treasure` returns it only on a
  correct guess.
- **Keys are counted in the database** with `SELECT … FOR UPDATE`, so
  simultaneous guesses are handled one at a time.
- **Security-definer functions** use `set search_path = ''`. `EXECUTE` is
  revoked from `public` and granted to specific roles only.
- **Little data.** No email, IP address or profile is stored for anyone. A
  treasure stores the "To" name, the message, the clue, the chest design, the
  sender name typed (needed for the game) and the anonymous session ID.
- **No names in the browser.** Revealed names are kept in React state only,
  never in localStorage or sessionStorage.
- **Text is cleaned** of control, zero-width and bidi-override characters on
  the server. React escapes all output, and there is no `dangerouslySetInnerHTML`.
- **Honest anonymity.** The privacy page explains that anonymity is towards
  other users. Platform administrators and infrastructure providers can
  technically access stored data.

---

## Replacing the procedural chest with a GLB model

The chest is built from Three.js shapes, so it needs no asset licences.
Animations drive the **rig** (`src/components/three/rig.ts`: `root`, `lid`,
`lock`, `shackle`, `compartmentLid`, `innerLight`, `glow`, `letter`) rather
than the mesh. To use a model, put a CC0 or licensed `chest.glb` (under about
2 MB) in `public/assets/models/`, write a `GltfChest` component that loads it
with drei's `useGLTF` and assigns its nodes to the rig, and render it in
`ChestStage.tsx` instead of `<TreasureChest>`.

---

## Free-tier notes

Limits change; check the current Supabase and Vercel pricing pages.

- **Supabase Free:** about 500 MB database and a monthly active-user limit
  (anonymous sessions count as users). **Projects pause after about a week
  without activity.**
- **Vercel Hobby** is for non-commercial use. The site is static.
- The 3D code (about 240 KB gzipped) loads only on pages that show a chest.

---

## Before launch

- [ ] All five migrations run, in order
- [ ] Anonymous sign-ins enabled, with a rate limit per IP
- [ ] The service-role key appears nowhere in Vercel, `VITE_*` variables or git
- [ ] The `[PLACEHOLDER]` fields in Privacy, Terms and Guidelines are filled in and reviewed by someone qualified
- [ ] Supabase advisors (Dashboard → Advisors → Security) show no errors

---

## What has and has not been verified

**Verified in development** (typecheck, lint, Vitest against real Postgres 16,
and Playwright against the production build using the real migrations through
PostgREST and a stand-in auth server): all wall database logic and
permissions, every flow in the end-to-end list above, the error shown when
anonymous sign-ins are off, English and Arabic at 320–1280 px.

**Not verified, because it needs the hosted services:** Supabase's real
anonymous sign-in endpoint (the tests use a stand-in that mimics it), Vercel
deployment and its headers, and real phones/GPUs (3D was checked with
software WebGL only).
