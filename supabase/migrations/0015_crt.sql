-- CRT (Candle Range Theory) — biais sur bougie HTF.
--   crt            = vrai si le trade repose sur un biais CRT
--   crt_tf         = timeframe du CRT ('1h' | '4h' | 'daily')
--   crt_tp_atteint = le CRT a-t-il atteint son TP final (liquidité opposée) ? 'oui' | 'non'
alter table public.trades add column if not exists crt boolean not null default false;
alter table public.trades add column if not exists crt_tf text
  check (crt_tf in ('1h', '4h', 'daily'));
alter table public.trades add column if not exists crt_tp_atteint text
  check (crt_tp_atteint in ('oui', 'non'));
