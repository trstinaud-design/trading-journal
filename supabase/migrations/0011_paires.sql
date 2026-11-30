-- Paires rapides de l'utilisateur : celles proposées comme boutons dans le formulaire de trade.
create table if not exists public.paires (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbole text not null,
  created_at timestamptz not null default now(),
  unique (user_id, symbole)
);
create index if not exists paires_user_idx on public.paires(user_id);

alter table public.paires enable row level security;
create policy "own paires" on public.paires
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
