-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.

alter table public.album add column if not exists background text;

-- Removing the previous background needs to find it and delete it.
create policy "Anyone can see backgrounds" on storage.objects for select
  using (bucket_id = 'photos' and name like 'backgrounds/%');
create policy "Anyone can delete backgrounds" on storage.objects for delete
  using (bucket_id = 'photos' and name like 'backgrounds/%');
