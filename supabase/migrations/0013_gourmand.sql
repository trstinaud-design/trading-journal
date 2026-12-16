-- Gourmand : le trader vise plus de 1,5R.
--   gourmand           = vrai quand on vise > 1,5R (auto si RR > 1,55)
--   gourmand_resultat  = 'tp' (TP gourmand atteint) | 'retour_sl' (arrivé à 1,5R puis revenu au SL)
--   gourmand_raison    = contexte qui a justifié de viser plus (liste prédéfinie)
alter table public.trades add column if not exists gourmand boolean not null default false;
alter table public.trades add column if not exists gourmand_resultat text
  check (gourmand_resultat in ('tp', 'retour_sl'));
alter table public.trades add column if not exists gourmand_raison text;
