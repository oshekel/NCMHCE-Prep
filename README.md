# NCMHCE Prep

A private study companion for the NCMHCE: two-host podcast lessons with "got it / confusing" marks, AI re-explanations and follow-up episodes, spaced-repetition flashcards, quizzes, NCMHCE-style case studies, timed practice exams (current and 2027 formats), and a progress dashboard by exam domain.

Stack: Next.js 16, Tailwind 4, Supabase (email login + one `progress` table), Vercel.

## One-time setup

1. **Supabase** (project `bjeptoolrsjqiswbevmt`)
   - SQL Editor: paste and run `supabase/schema.sql`.
   - Authentication > URL Configuration: set Site URL to the Vercel URL.
   - After both accounts are created, turn off "Allow new users to sign up" (Authentication > Sign In / Providers).
2. **Vercel**: import this repo, then add environment variables (see `.env.example`):
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase > Project Settings > API)
   - `ALLOWED_EMAILS` (comma-separated)
   - Optional `ANTHROPIC_API_KEY` (AI explanations, follow-up episodes, extra cards)
   - Optional `OPENAI_API_KEY` (natural podcast voices; otherwise the device voice is used)

## Content

Book-derived study content lives in `content/` and is served only to signed-in users through `/api/content`. It is never placed in `public/`. Keep this repository private.

- `content/units/*.json`: one study unit each (podcast script, notes, flashcards, quiz).
- `content/cases/*.json`: original NCMHCE-style case studies.
- `npm run content` rebuilds and validates `content/index.json` (also runs on every build).

## Local preview

`NEXT_PUBLIC_DEMO=1 npm run dev` runs without Supabase (progress stays in the browser). Demo mode is ignored in production builds.
