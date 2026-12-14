"use client";
import { useMemo, useState } from "react";
import { Wallet, CalendarRange } from "lucide-react";
import { KPICard } from "@/components/dashboard/kpi-card";
import { EquityCurve } from "@/components/dashboard/equity-curve";
import { VolatilityCurve } from "@/components/dashboard/volatility-curve";
import { DoWChart } from "@/components/dashboard/dow-chart";
import { CalendarHeatmap } from "@/components/dashboard/calendar-heatmap";
import { GroupedPerf } from "@/components/dashboard/grouped-perf";
import { PerfTable } from "@/components/dashboard/perf-table";
import { SessionPie } from "@/components/dashboard/session-pie";
import { StreaksCard } from "@/components/dashboard/streaks-card";
import { PeriodChart } from "@/components/dashboard/period-chart";
import { BestPairCard } from "@/components/dashboard/best-pair-card";
import { HourChart } from "@/components/dashboard/hour-chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EarlyExitCard } from "@/components/dashboard/early-exit-card";
import { computeKPIs, equityCurveR, byDayOfWeek, byHour, byCalendarDay, groupByKey, groupByArrayKey, computeStreaks, byPeriod, rollingVolatility, earlyExitStats } from "@/lib/analytics/metrics";
import { cn } from "@/lib/utils/cn";
import type { Trade, Setup, Niveau, Compte } from "@/types/database";

const EMOTION_LABEL: Record<string, string> = {
  calme: "Calme", confiant: "Confiant", impatient: "Impatient",
  fomo: "FOMO", revenge: "Revenge", stresse: "Stressé", surexcite: "Surexcité", "—": "Non renseigné",
};

type Props = {
  trades: Trade[];
  comptes: Compte[];
  setups: Pick<Setup, "id" | "nom">[];
  niveaux: Pick<Niveau, "id" | "nom">[];
};

const MONTHS_FR = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const MONTHS_SHORT = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];

export function DashboardView({ trades, comptes, setups, niveaux }: Props) {
  // Multi-sélection de comptes : tableau vide = tous les comptes
  const [accts, setAccts] = useState<string[]>([]);
  const [year, setYear] = useState<string>("all");   // "all" | "2026"...
  const [months, setMonths] = useState<string[]>([]); // [] = tous les mois, sinon "0".."11"
  const [day, setDay] = useState<string>("all");      // "all" | "YYYY-MM-DD"
  const allAccounts = accts.length === 0;
  const allMonths = months.length === 0;
  function toggleAcct(id: string) {
    setAccts((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
    setDay("all");
  }
  function toggleMonth(m: string) {
    setMonths((prev) => prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]);
    setDay("all");
  }
  // Changer l'année réinitialise le jour (sinon sélection obsolète)
  function changeYear(v: string) { setYear(v); setDay("all"); }

  // Clé de date locale (Madagascar = fuseau du navigateur) : "YYYY-MM-DD"
  const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const fmtDay = (key: string) => new Date(key + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });

  const setupLabels = useMemo(() => Object.fromEntries(setups.map((s) => [s.id, s.nom])), [setups]);
  const niveauLabels = useMemo(() => Object.fromEntries(niveaux.map((n) => [n.id, n.nom])), [niveaux]);

  // Années présentes dans les trades (desc)
  const years = useMemo(
    () => [...new Set(trades.map((t) => new Date(t.date_entree).getFullYear()))].sort((a, b) => b - a),
    [trades],
  );

  // Filtre par compte(s) + année + mois (avant le filtre jour)
  const baseList = useMemo(() => trades.filter((t) => {
    if (accts.length > 0 && !accts.includes(t.compte_id ?? "")) return false;
    const d = new Date(t.date_entree);
    if (year !== "all" && d.getFullYear() !== Number(year)) return false;
    if (months.length > 0 && !months.includes(String(d.getMonth()))) return false;
    return true;
  }), [trades, accts, year, months]);

  // Jours tradés disponibles (selon compte/année/mois), plus récent en premier
  const availableDays = useMemo(
    () => [...new Set(baseList.map((t) => dateKey(new Date(t.date_entree))))].sort((a, b) => b.localeCompare(a)),
    [baseList],
  );

  // Filtre jour éventuel
  const list = useMemo(
    () => day === "all" ? baseList : baseList.filter((t) => dateKey(new Date(t.date_entree)) === day),
    [baseList, day],
  );

  const monthsText = [...months].map(Number).sort((a, b) => a - b).map((m) => MONTHS_FR[m]).join(", ");
  const periodLabel = allMonths
    ? (year === "all" ? "Depuis le début" : `Année ${year}`)
    : `${monthsText}${year !== "all" ? " " + year : " (toutes années)"}`;
  const fullPeriodLabel = day === "all" ? periodLabel : fmtDay(day);

  const k = useMemo(() => computeKPIs(list), [list]);
  const equity = useMemo(() => equityCurveR(list), [list]);
  const dow = useMemo(() => byDayOfWeek(list), [list]);
  const hours = useMemo(() => byHour(list), [list]);
  const cal = useMemo(() => byCalendarDay(list), [list]);
  const vol = useMemo(() => rollingVolatility(list), [list]);
  const earlyExit = useMemo(() => earlyExitStats(list), [list]);
  const streaks = useMemo(() => computeStreaks(list), [list]);
  const periodData = useMemo(() => ({
    week: byPeriod(list, "week"),
    month: byPeriod(list, "month"),
    quarter: byPeriod(list, "quarter"),
  }), [list]);
  const bySetup = useMemo(() => groupByArrayKey(list, "setup_ids").filter((r) => r.totalTrades > 0), [list]);
  const byNiveau = useMemo(() => groupByArrayKey(list, "niveau_ids").filter((r) => r.totalTrades > 0), [list]);
  const byEmotion = useMemo(() => groupByKey(list, "emotion").filter((r) => r.totalTrades > 0), [list]);

  const kRespect = useMemo(() => computeKPIs(list.filter((t) => t.respect_plan)), [list]);
  const kHorsPlan = useMemo(() => computeKPIs(list.filter((t) => !t.respect_plan)), [list]);

  const pf = k.profitFactor === Infinity ? "∞" : k.profitFactor.toFixed(2);

  // Capital = somme des comptes sélectionnés (ou tous)
  const comptesActifs = allAccounts ? comptes : comptes.filter((c) => accts.includes(c.id));
  const capitalInitial = comptesActifs.reduce((s, c) => s + c.capital_initial, 0);
  const comptesLabel = allAccounts
    ? "Tous les comptes"
    : comptesActifs.map((c) => c.nom).join(", ");
  // P&L % = gain net en $ rapporté au capital initial (comme mitradacademy)
  const pnlPct = capitalInitial > 0 ? (k.totalUsd / capitalInitial) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="bg-gradient-to-r from-foreground to-foreground/60 bg-clip-text text-3xl font-bold">Dashboard</h1>
          <p className="mt-1 truncate text-sm text-muted-foreground">
            {list.length} trade{list.length > 1 ? "s" : ""} · {fullPeriodLabel} · {comptesLabel}
          </p>
        </div>

        {/* Sélecteurs : Année · Jour */}
        <div className="flex flex-wrap items-center gap-2">
          <Select value={year} onValueChange={changeYear}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">📅 Toutes années</SelectItem>
              {years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={day} onValueChange={setDay}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">🗓️ Tous les jours</SelectItem>
              {availableDays.map((d) => <SelectItem key={d} value={d}>{fmtDay(d)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Multi-sélection de mois (cumulables) */}
      <div className="flex flex-wrap items-center gap-1.5">
        <CalendarRange className="h-4 w-4 text-muted-foreground" />
        <button
          type="button"
          onClick={() => { setMonths([]); setDay("all"); }}
          className={cn(
            "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
            allMonths ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:bg-accent",
          )}
        >Tous les mois</button>
        {MONTHS_SHORT.map((m, i) => {
          const on = months.includes(String(i));
          return (
            <button
              key={i}
              type="button"
              onClick={() => toggleMonth(String(i))}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                on ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:bg-accent",
              )}
            >{m}</button>
          );
        })}
      </div>

      {/* Multi-sélection de comptes (cumulables) */}
      <div className="flex flex-wrap items-center gap-2">
        <Wallet className="h-4 w-4 text-muted-foreground" />
        <button
          type="button"
          onClick={() => { setAccts([]); setDay("all"); }}
          className={cn(
            "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
            allAccounts ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:bg-accent",
          )}
        >🌐 Tous</button>
        {comptes.map((c) => {
          const on = accts.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => toggleAcct(c.id)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                on ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:bg-accent",
              )}
            >
              {c.nom}{c.statut === "crame" ? " 🔒" : ""}
            </button>
          );
        })}
        {!allAccounts && (
          <span className="text-xs text-muted-foreground">({comptesActifs.length} sélectionné{comptesActifs.length > 1 ? "s" : ""} · capital {capitalInitial.toLocaleString()}$)</span>
        )}
      </div>

      {/* A. KPIs Globaux */}
      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
        <KPICard index={0} label="Win Rate" value={`${Math.round(k.winRate * 100)}%`} hint={`${k.wins}W / ${k.losses}L / ${k.breakEven}BE`} tone={k.winRate >= 0.5 ? "win" : "loss"} emblem="winrate" trend={k.winRate >= 0.5 ? "up" : "down"} />
        <KPICard index={1} label="Profit Factor" value={pf} tone={k.profitFactor >= 1.5 ? "win" : k.profitFactor >= 1 ? "default" : "loss"} emblem="pf" trend={k.profitFactor >= 1 ? "up" : "down"} />
        <KPICard index={2} label="P&L %" value={`${pnlPct >= 0 ? "+" : ""}${pnlPct.toFixed(2)}%`} hint={capitalInitial > 0 ? `sur ${capitalInitial.toLocaleString()}$` : "capital non défini"} tone={pnlPct >= 0 ? "win" : "loss"} emblem="pnl" trend={pnlPct >= 0 ? "up" : "down"} />
        <KPICard index={3} label="Total Net" value={`${k.totalR >= 0 ? "+" : ""}${k.totalR.toFixed(2)} R`} hint={`${k.totalUsd >= 0 ? "+" : ""}${k.totalUsd.toFixed(2)} $`} tone={k.totalR >= 0 ? "win" : "loss"} emblem="net" trend={k.totalR >= 0 ? "up" : "down"} />
        <KPICard index={4} label="Espérance" value={`${k.expectancyR >= 0 ? "+" : ""}${k.expectancyR.toFixed(2)} R`} hint={`Avg W ${k.avgWinR.toFixed(2)} / Avg L ${k.avgLossR.toFixed(2)}`} tone={k.expectancyR >= 0 ? "win" : "loss"} emblem="expectancy" trend={k.expectancyR >= 0 ? "up" : "down"} />
        <KPICard index={5} label="Max Drawdown" value={`${k.maxDrawdownR.toFixed(2)} R`} tone="loss" emblem="drawdown" />
      </div>

      <StreaksCard streaks={streaks} />

      {/* Meilleure / pire paire */}
      <BestPairCard trades={list} />

      <div className="grid gap-4 lg:grid-cols-2">
        <EquityCurve data={equity} />
        <CalendarHeatmap data={cal} />
      </div>

      <VolatilityCurve data={vol.data} overall={vol.overall} window={vol.window} />

      <div className="grid gap-4 lg:grid-cols-2">
        <HourChart data={hours} />
        <DoWChart data={dow} />
      </div>

      <PeriodChart data={periodData} />

      <div className="grid gap-4 lg:grid-cols-2">
        <PerfTable title="Performance par Setup" rows={bySetup} labels={setupLabels} columnLabel="Setup" />
        <PerfTable title="Performance par Niveau" rows={byNiveau} labels={niveauLabels} columnLabel="Niveau" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SessionPie trades={list} />
        <GroupedPerf title="Émotion vs Performance" rows={byEmotion} labels={EMOTION_LABEL} />
      </div>

      <EarlyExitCard rateTP={earlyExit.rateTP} eviteSL={earlyExit.eviteSL} total={earlyExit.total} />

      <div className="grid gap-4 md:grid-cols-2">
        <div className={cn("card-glass rounded-xl border border-emerald-500/20 p-5")}>
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500/15 text-xs font-bold text-emerald-400">✓</span>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Respect du plan</p>
          </div>
          <p className="mt-3 text-3xl font-bold tabular-nums text-emerald-400">{kRespect.totalR >= 0 ? "+" : ""}{kRespect.totalR.toFixed(2)} R</p>
          <p className="mt-1 text-xs text-muted-foreground">{kRespect.totalTrades} trades • WR {Math.round(kRespect.winRate * 100)}% • PF {kRespect.profitFactor === Infinity ? "∞" : kRespect.profitFactor.toFixed(2)}</p>
        </div>
        <div className="card-glass rounded-xl border border-rose-500/20 p-5">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-rose-500/15 text-xs font-bold text-rose-400">✗</span>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Hors plan</p>
          </div>
          <p className="mt-3 text-3xl font-bold tabular-nums text-rose-400">{kHorsPlan.totalR >= 0 ? "+" : ""}{kHorsPlan.totalR.toFixed(2)} R</p>
          <p className="mt-1 text-xs text-muted-foreground">{kHorsPlan.totalTrades} trades • WR {Math.round(kHorsPlan.winRate * 100)}% • PF {kHorsPlan.profitFactor === Infinity ? "∞" : kHorsPlan.profitFactor.toFixed(2)}</p>
        </div>
      </div>
    </div>
  );
}
