-- Sortie trop tôt : enregistre quand l'utilisateur est sorti avant la fin du trade.
--   'rate_tp'  = sorti, mais le trade a ensuite touché le vrai TP  (gain raté)
--   'evite_sl' = sorti, mais le trade est ensuite reparti sur le SL (perte évitée)
--   NULL       = sortie normale / non concerné
alter table public.trades
  add column if not exists sortie_prematuree text
  check (sortie_prematuree in ('rate_tp', 'evite_sl'));
