-- MuscleUp cloud storage. Run once in Supabase → SQL Editor.
--
-- One table holds every synced item (workout, exercise or routine) of every user.
-- The content is encrypted in the browser (AES-256-GCM, key derived from the user's
-- password), so the database only ever holds ciphertext. Row Level Security makes
-- sure each signed-in user can only read and write their own rows.

create table if not exists public.items (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text        not null check (kind in ('workout', 'exercise', 'routine', 'goal')),
  id         text        not null check (char_length(id) between 1 and 200),
  ciphertext text        not null check (char_length(ciphertext) <= 500000),
  deleted    boolean     not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);

create index if not exists items_user_updated on public.items (user_id, updated_at);

-- The server decides updated_at (used by devices to fetch "what changed since").
create or replace function public.items_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists items_touch on public.items;
create trigger items_touch before insert or update on public.items
for each row execute function public.items_touch();

alter table public.items enable row level security;

drop policy if exists "own rows: select" on public.items;
drop policy if exists "own rows: insert" on public.items;
drop policy if exists "own rows: update" on public.items;
drop policy if exists "own rows: delete" on public.items;

create policy "own rows: select" on public.items for select to authenticated using (user_id = (select auth.uid()));
create policy "own rows: insert" on public.items for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own rows: update" on public.items for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows: delete" on public.items for delete to authenticated using (user_id = (select auth.uid()));

-- Not logged in = no access at all.
revoke all on public.items from anon;
grant select, insert, update, delete on public.items to authenticated;

-- Upgrade for databases created before goals existed (run once in the SQL editor):
--   alter table items drop constraint items_kind_check;
--   alter table items add constraint items_kind_check check (kind in ('workout', 'exercise', 'routine', 'goal'));
