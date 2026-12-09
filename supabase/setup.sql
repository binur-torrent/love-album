-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.

create table if not exists public.album (
  id int primary key check (id = 1),
  pages jsonb not null,
  updated_by text,
  updated_at timestamptz not null default now()
);

alter table public.album enable row level security;

create policy "Anyone can read the album" on public.album for select using (true);
create policy "Anyone can create the album" on public.album for insert with check (id = 1);
create policy "Anyone can edit the album" on public.album for update using (id = 1) with check (id = 1);

alter publication supabase_realtime add table public.album;

insert into storage.buckets (id, name, public) values ('photos', 'photos', true)
  on conflict (id) do nothing;

create policy "Anyone can upload photos" on storage.objects for insert
  with check (bucket_id = 'photos');
