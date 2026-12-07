# Backend setup (not done yet)

The app code is complete; no Supabase project exists yet. Until one is connected, the build is an
on-device demo (`src/main.tsx` falls back to `LocalStore` when the two `VITE_SUPABASE_*` values are absent).

## What a session needs

- A Supabase personal access token, saved on the cloud environment as a network secret for the host
  `api.supabase.com` (Authorization: Bearer). The owner enters it in the environment's settings; it is
  never pasted into chat or committed.
- Network access to `tile.openstreetmap.org`, `nominatim.openstreetmap.org` and, once the project
  exists, `<project-ref>.supabase.co`.

## Steps

1. `GET https://api.supabase.com/v1/organizations` and `/v1/projects`. Reuse a project named
   `matchpoint` if one exists.
2. Otherwise create it: `POST /v1/projects`, free plan, region `eu-central-1`, a random database
   password that is not written to any file. Wait until it is active.
3. Apply `supabase/migrations/0001_init.sql`, then `0002_storage_realtime.sql`, through
   `POST /v1/projects/{ref}/database/query`. Only `0001` has been run before (on local Postgres, see
   `supabase/tests/run.sh`); `0002` has never been run anywhere.
4. Auth settings (`PATCH /v1/projects/{ref}/config/auth`): site URL and allowed redirect URLs set to
   the GitHub Pages address; auto-confirm email on sign-up (the built-in mailer allows only a few
   mails an hour). Auto-confirm means addresses are not verified.
5. Read the project URL and anon key (`GET /v1/projects/{ref}/api-keys`). Both are public by design.
6. Commit `.env.production` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, and remove the
   `env:` block from the build step in `.github/workflows/deploy.yml` so empty repo variables do not
   override the file.

## Verify against the real project

Nothing in `src/features/AuthGate.tsx` or `src/data/supabaseStore.ts` has run against a real
Supabase project. Write `e2e/live.mjs` (Playwright, next to `e2e/run.mjs`) and check:

- two browser contexts sign up; the first opens a space and gets a code, the second joins through
  the invite link (`#/join/CODE`);
- a place added by one appears for the other without a reload;
- three photos uploaded by one load for the other;
- a third account sees no places and cannot join with the same code (`couple_full`);
- afterwards delete the test users, their couple and their files.

`npm test`, `npm run build && npm run e2e` and `supabase/tests/run.sh` must keep passing.

## After that

- The owner enables GitHub Pages (Settings, Pages, Source: GitHub Actions).
- Once the two partners have paired, import their places from the earlier Claude artifact prototype
  ("המקומות שלנו") into their couple.
