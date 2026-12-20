# Team 64 to-do app

A to-do list web app with user accounts, built by Team 64 for the ATF AI Challenge 2026 warm-up.

**Live:** https://team64-todo.vercel.app

**Test account:** sent to the judges with our submission, not kept in this repo. It has three lists with open and done items.

## What we built

You sign up with your name, email and password, or with Google. Once in, you can:

- create lists, rename them, and delete them (deleting asks you to confirm first)
- add items, edit their text by clicking it, tick them done and untick them
- give an item a due date, and drag open items into a new order
- see done items struck through in a separate Completed group, and each list's count of open items
- filter a list by All, Open or Done
- delete an item, with 5 seconds to undo, or clear all completed items at once
- share a list: type someone's email and the invite waits in their app (no email is sent) until they accept or decline
- reset a forgotten password by email, change your password and name, and switch between light and dark mode

Your lists live on the server, so you see the same ones on any device, and an open page picks up changes within a few seconds. Nobody else can see or change your lists unless you invite them: every request is checked twice, once by the API against your login token and again by the database's row-level security. The app works on a phone and on a desktop browser.

In a shared list the owner and the people they invite can all add, edit, tick, date, reorder and delete items. Only the owner can rename or delete the list, invite people or remove them; anyone else can leave. Only the owner sees the email addresses of the people in a list. Limits stop abuse: 20 people a list, 30 invites a day, and 3 invites to the same address a week.

## Stack and hosting

| Part | What we used |
| --- | --- |
| Front end | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| API | FastAPI (Python 3.12) with psycopg 3 |
| Database and login | Supabase: Postgres with row-level security, and Supabase Auth (passwords are hashed by Supabase, never stored by us) |
| Hosting | Vercel, one project running the front end and the API side by side (Vercel Services), functions in Dublin next to the database. A daily Vercel schedule calls `/api/health`, which queries the database, so the free Supabase project never pauses for inactivity |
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

- **Password reset emails** go through Supabase's built-in sender, which only delivers to our own team's addresses (a few an hour). Judges won't receive them, so sign in with Google or the test account instead.
- **Changes from other people arrive within about 5 seconds**, not instantly. An open page asks the server for fresh data every 5 seconds and when you come back to the tab; it pauses while you're typing or dragging.
- **Invites don't arrive by email.** The person sees them on their home screen next time they open the app. They need an account with the same email address.
- **Vercel Services is in beta.** If it causes trouble, the API moves to Render and the front end forwards `/api` to it.
