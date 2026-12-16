-- Raisons (gourmand) : liste définie par l'utilisateur, comme les setups et niveaux.
-- gourmand_raison (table trades) stocke l'id d'une raison.
create table if not exists public.raisons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nom text not null,
  created_at timestamptz not null default now(),
  unique (user_id, nom)
);
create index if not exists raisons_user_id_idx on public.raisons(user_id);
alter table public.raisons enable row level security;
create policy "own raisons" on public.raisons for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
