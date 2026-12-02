-- NCMHCE Prep: run this once in Supabase > SQL Editor.

-- 1. Progress: one row per (user, key). Everything the app remembers lives here.
create table if not exists public.progress (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  key text not null,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.progress enable row level security;

drop policy if exists "own progress select" on public.progress;
drop policy if exists "own progress insert" on public.progress;
drop policy if exists "own progress update" on public.progress;
drop policy if exists "own progress delete" on public.progress;
create policy "own progress select" on public.progress for select to authenticated using (auth.uid() = user_id);
create policy "own progress insert" on public.progress for insert to authenticated with check (auth.uid() = user_id);
create policy "own progress update" on public.progress for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own progress delete" on public.progress for delete to authenticated using (auth.uid() = user_id);

-- 2. Private bucket that caches generated podcast audio.
insert into storage.buckets (id, name, public)
values ('tts', 'tts', false)
on conflict (id) do nothing;

drop policy if exists "tts read" on storage.objects;
drop policy if exists "tts write" on storage.objects;
drop policy if exists "tts update" on storage.objects;
create policy "tts read" on storage.objects for select to authenticated using (bucket_id = 'tts');
create policy "tts write" on storage.objects for insert to authenticated with check (bucket_id = 'tts');
create policy "tts update" on storage.objects for update to authenticated using (bucket_id = 'tts');
