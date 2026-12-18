# ATF warm-up: to-do list web app

Team 64's warm-up exercise for the ATF AI Challenge 2026 (Stage 4 of 6). We build and deploy a to-do list app with user accounts, then submit a live HTTPS link, a repo, a README and a test account.

## Start here

- **Live app:** https://atf-warmup.vercel.app (API health check: https://atf-warmup.vercel.app/api/health).
- **Deadline:** Tuesday 22 December 2026, 21:05 UTC (10:05pm Lagos).
- **What we're building and why:** `PRD.md`.
- **How we're building it:** `TECH_PRD.md`.
- **What judges will check, and what we must never do:** `GUARDRAILS.md`.
- **Why we chose each tool:** `DECISIONS.md`, with evidence in `research/`.
- **Rules for anyone writing code here (people or AI agents):** `AGENTS.md`.
- **Run it locally:** API tests: `cd api`, make a venv, `pip install -e ".[dev]"`, set `TEST_DATABASE_URL` to an empty Postgres, run `pytest`. Front end: `cd web`, `npm install`, copy `.env.example` to `.env.local` and fill it, `npm run dev`. No Supabase yet? Add `DEV_MOCK=1` to `.env.local` to see the app with sample data (dev server only).
- **Where things stand:** `BUILD_LOG.md` (newest first).

