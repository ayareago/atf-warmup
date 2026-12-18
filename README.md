# Team 64 to-do app

A to-do list web app with user accounts, built by Team 64 for the ATF AI Challenge 2026 warm-up.

**Live:** https://team64-todo.vercel.app

**Test account:** to be added before submission (email and password, with one list of open and done items).

## What we built

You sign up with your name, email and password, or log in if you already have an account. Once in, you can:

- create lists, rename them, and delete them (deleting asks you to confirm first)
- add items, edit their text by clicking it, tick them done and untick them
- see done items struck through in a separate Completed group, and each list's count of open items
- filter a list by All, Open or Done
- delete an item, with 5 seconds to undo
- reset a forgotten password by email, change your password and name, and switch between light and dark mode

Your lists live on the server, so you see the same ones on any device. Nobody else can see or change them: every request is checked twice, once by the API against your login token and again by the database's row-level security. The app works on a phone and on a desktop browser.

## Stack and hosting

| Part | What we used |
| --- | --- |
| Front end | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| API | FastAPI (Python 3.12) with psycopg 3 |
| Database and login | Supabase: Postgres with row-level security, and Supabase Auth (passwords are hashed by Supabase, never stored by us) |
| Hosting | Vercel, one project running the front end and the API side by side (Vercel Services), functions in Dublin next to the database |
| Tests | pytest on a real Postgres, including cross-user checks; GitHub Actions runs lint, tests and a build on every push |

The browser never talks to the database. Pages call the API from the server with the user's login token; the API verifies the token with Supabase's public keys and runs each query as that user.

## Run it locally

You need Node.js 20 or newer, Python 3.12 or newer, and a Supabase project (the free plan is enough).

1. **Database.** In your Supabase project's SQL editor, run `supabase/migrations/20261218120000_create_lists_and_items.sql`. Under Authentication, Sign In / Providers, turn off "Confirm email".
2. **API.**
   ```bash
   cd api
   python -m venv .venv
   .venv/Scripts/activate        # on Mac or Linux: source .venv/bin/activate
   pip install -e ".[dev]"
   cp .env.example .env          # fill in DATABASE_URL and SUPABASE_URL
   uvicorn app.main:app --port 8000
   ```
   `DATABASE_URL` is the Transaction pooler string from Supabase (Connect button) with your database password in it.
3. **Front end**, in a second terminal:
   ```bash
   cd web
   npm install
   cp .env.example .env.local    # fill in the Supabase URL and publishable key; API_URL=http://localhost:8000
   npm run dev
   ```
   Open http://localhost:3000.
4. **Tests.** With `TEST_DATABASE_URL` pointing at an empty Postgres the tests may wipe, run `pytest` in `api/`. `npm run lint` and `npm run build` in `web/` check the front end.

## Known issues

- **Password reset emails** go through Supabase's built-in sender until we connect our own email service, and that sender only allows a few emails an hour.
- **Sign-in with Google** is built but switched off: the brief's stretch goal is password reset *or* Google, and we chose reset.
- **Vercel Services is in beta.** If it causes trouble, the API moves to Render and the front end forwards `/api` to it.
- **Supabase pauses free projects after a week without use.** A daily request to keep it awake is planned but not set up yet.

## For the team: start here

- **Deadline:** Tuesday 22 December 2026, 21:05 UTC (10:05pm Lagos).
- **What we're building and why:** `PRD.md`.
- **How we're building it:** `TECH_PRD.md`.
- **What judges will check, and what we must never do:** `GUARDRAILS.md`.
- **Why we chose each tool:** `DECISIONS.md`, with evidence in `research/`.
- **Rules for anyone writing code here (people or AI agents):** `AGENTS.md`.
- **Run it locally:** API tests: `cd api`, make a venv, `pip install -e ".[dev]"`, set `TEST_DATABASE_URL` to an empty Postgres, run `pytest`. Front end: `cd web`, `npm install`, copy `.env.example` to `.env.local` and fill it, `npm run dev`. No Supabase yet? Add `DEV_MOCK=1` to `.env.local` to see the app with sample data (dev server only).
- **Where things stand:** `BUILD_LOG.md` (newest first).

