"use client";
import { useMemo, useState } from "react";
import { startOfWeek, endOfWeek, addWeeks, format } from "date-fns";
import { fr } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Wallet, CalendarDays } from "lucide-react";
import { KPICard } from "@/components/dashboard/kpi-card";
import { EquityCurve } from "@/components/dashboard/equity-curve";
import { DoWChart } from "@/components/dashboard/dow-chart";
import { PerfTable } from "@/components/dashboard/perf-table";
import { SessionPie } from "@/components/dashboard/session-pie";
import { GroupedPerf } from "@/components/dashboard/grouped-perf";
import { BestPairCard } from "@/components/dashboard/best-pair-card";
import { HourChart } from "@/components/dashboard/hour-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EarlyExitCard } from "@/components/dashboard/early-exit-card";
import { computeKPIs, equityCurveR, byDayOfWeek, byHour, groupByKey, groupByArrayKey, earlyExitStats } from "@/lib/analytics/metrics";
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

export function WeeklyReport({ trades, comptes, setups, niveaux }: Props) {
  const [offset, setOffset] = useState(0); // 0 = cette semaine
  const [account, setAccount] = useState("all");

  const setupLabels = useMemo(() => Object.fromEntries(setups.map((s) => [s.id, s.nom])), [setups]);
  const niveauLabels = useMemo(() => Object.fromEntries(niveaux.map((n) => [n.id, n.nom])), [niveaux]);

  const { start, end } = useMemo(() => {
    const ref = addWeeks(new Date(), offset);
    return { start: startOfWeek(ref, { weekStartsOn: 1 }), end: endOfWeek(ref, { weekStartsOn: 1 }) };
  }, [offset]);

  const list = useMemo(() => {
    const s = start.getTime(), e = end.getTime();
    return trades.filter((t) => {
      if (account !== "all" && t.compte_id !== account) return false;
      const d = new Date(t.date_entree).getTime();
      return d >= s && d <= e;
    });
  }, [trades, account, start, end]);

  const k = useMemo(() => computeKPIs(list), [list]);
  const equity = useMemo(() => equityCurveR(list), [list]);
  const dow = useMemo(() => byDayOfWeek(list), [list]);
  const hours = useMemo(() => byHour(list), [list]);
  const bySetup = useMemo(() => groupByArrayKey(list, "setup_ids").filter((r) => r.totalTrades > 0), [list]);
  const byNiveau = useMemo(() => groupByArrayKey(list, "niveau_ids").filter((r) => r.totalTrades > 0), [list]);
  const byEmotion = useMemo(() => groupByKey(list, "emotion").filter((r) => r.totalTrades > 0), [list]);
  const earlyExit = useMemo(() => earlyExitStats(list), [list]);

  const selectedCompte = comptes.find((c) => c.id === account);
  const capital = account === "all" ? comptes.reduce((s, c) => s + c.capital_initial, 0) : selectedCompte?.capital_initial ?? 0;
  const pnlPct = capital > 0 ? (k.totalUsd / capital) * 100 : 0;
  const pf = k.profitFactor === Infinity ? "∞" : k.profitFactor.toFixed(2);

  const best = list.reduce<Trade | null>((a, t) => (t.resultat_r ?? -Infinity) > (a?.resultat_r ?? -Infinity) ? t : a, null);
  const worst = list.reduce<Trade | null>((a, t) => (t.resultat_r ?? Infinity) < (a?.resultat_r ?? Infinity) ? t : a, null);
  const joursTrades = new Set(list.map((t) => t.date_entree.slice(0, 10))).size;
  const disciplinePct = list.length ? Math.round((list.filter((t) => t.respect_plan).length / list.length) * 100) : 0;

  // Bilan court (règles simples)
  const verdict = (() => {
    if (list.length === 0) return "Aucun trade cette semaine. Repos, ou patience : attends tes setups.";
    const parts: string[] = [];
    if (k.totalR >= 2) parts.push(`Belle semaine : +${k.totalR.toFixed(2)}R.`);
    else if (k.totalR > 0) parts.push(`Semaine légèrement positive (+${k.totalR.toFixed(2)}R).`);
    else if (k.totalR === 0) parts.push("Semaine à l'équilibre.");
    else parts.push(`Semaine négative (${k.totalR.toFixed(2)}R) — relis tes pertes.`);
    if (disciplinePct >= 90) parts.push("Discipline au rendez-vous.");
    else if (disciplinePct < 70) parts.push(`Discipline en baisse (${disciplinePct}% dans le plan) : c'est là qu'est la fuite.`);
    if (bySetup[0] && bySetup[0].totalR > 0) parts.push(`Ton meilleur setup : ${setupLabels[bySetup[0].key] ?? bySetup[0].key}.`);
    return parts.join(" ");
  })();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Rapport hebdo</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5" />
            Semaine du {format(start, "d", { locale: fr })} au {format(end, "d MMM yyyy", { locale: fr })}
            {account !== "all" && selectedCompte && <> · {selectedCompte.nom}</>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" onClick={() => setOffset((o) => o - 1)} title="Semaine précédente"><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="outline" size="sm" onClick={() => setOffset(0)} disabled={offset === 0}>Cette semaine</Button>
            <Button variant="outline" size="icon" onClick={() => setOffset((o) => Math.min(0, o + 1))} disabled={offset >= 0} title="Semaine suivante"><ChevronRight className="h-4 w-4" /></Button>
          </div>
          <Wallet className="h-4 w-4 text-muted-foreground" />
          <Select value={account} onValueChange={setAccount}>
            <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">🌐 Tous les comptes</SelectItem>
              {comptes.map((c) => <SelectItem key={c.id} value={c.id}>{c.nom} · {c.type}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Bilan de la semaine */}
      <Card className="card-glass">
        <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
            <div>
              <p className="text-xs text-muted-foreground">Trades · jours</p>
              <p className="font-display text-2xl font-bold tabular-nums">{list.length} <span className="text-base text-muted-foreground">· {joursTrades}j</span></p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Net semaine</p>
              <p className={cn("font-display text-2xl font-bold tabular-nums", k.totalR >= 0 ? "text-[hsl(var(--win))]" : "text-[hsl(var(--loss))]")}>{k.totalR >= 0 ? "+" : ""}{k.totalR.toFixed(2)}R</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Meilleur trade</p>
              <p className="font-display text-2xl font-bold tabular-nums text-[hsl(var(--win))]">{best && best.resultat_r !== null ? `+${best.resultat_r.toFixed(2)}R` : "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Pire trade</p>
              <p className="font-display text-2xl font-bold tabular-nums text-[hsl(var(--loss))]">{worst && worst.resultat_r !== null ? `${worst.resultat_r.toFixed(2)}R` : "—"}</p>
            </div>
          </div>
          <p className="max-w-md text-sm text-muted-foreground">{verdict}</p>
        </CardContent>
      </Card>

      {/* KPIs (comme le dashboard) */}
      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
        <KPICard index={0} label="Win Rate" value={`${Math.round(k.winRate * 100)}%`} hint={`${k.wins}W / ${k.losses}L / ${k.breakEven}BE`} tone={k.winRate >= 0.5 ? "win" : "loss"} emblem="winrate" trend={k.winRate >= 0.5 ? "up" : "down"} />
        <KPICard index={1} label="Profit Factor" value={pf} tone={k.profitFactor >= 1.5 ? "win" : k.profitFactor >= 1 ? "default" : "loss"} emblem="pf" trend={k.profitFactor >= 1 ? "up" : "down"} />
        <KPICard index={2} label="P&L %" value={`${pnlPct >= 0 ? "+" : ""}${pnlPct.toFixed(2)}%`} hint={capital > 0 ? `sur ${capital.toLocaleString()}$` : "—"} tone={pnlPct >= 0 ? "win" : "loss"} emblem="pnl" trend={pnlPct >= 0 ? "up" : "down"} />
        <KPICard index={3} label="Total Net" value={`${k.totalR >= 0 ? "+" : ""}${k.totalR.toFixed(2)} R`} hint={`${k.totalUsd >= 0 ? "+" : ""}${k.totalUsd.toFixed(2)} $`} tone={k.totalR >= 0 ? "win" : "loss"} emblem="net" trend={k.totalR >= 0 ? "up" : "down"} />
        <KPICard index={4} label="Espérance" value={`${k.expectancyR >= 0 ? "+" : ""}${k.expectancyR.toFixed(2)} R`} hint={`Disc. ${disciplinePct}%`} tone={k.expectancyR >= 0 ? "win" : "loss"} emblem="expectancy" trend={k.expectancyR >= 0 ? "up" : "down"} />
        <KPICard index={5} label="Max Drawdown" value={`${k.maxDrawdownR.toFixed(2)} R`} tone="loss" emblem="drawdown" />
      </div>

      {list.length === 0 ? (
        <Card className="card-glass"><CardContent className="p-10 text-center text-sm text-muted-foreground">Aucun trade sur cette semaine. Utilise les flèches pour voir une autre semaine.</CardContent></Card>
      ) : (
        <>
          <BestPairCard trades={list} />
          <div className="grid gap-4 lg:grid-cols-2">
            <EquityCurve data={equity} />
            <DoWChart data={dow} />
          </div>
          <HourChart data={hours} />
          <div className="grid gap-4 lg:grid-cols-2">
            <PerfTable title="Performance par Setup" rows={bySetup} labels={setupLabels} columnLabel="Setup" />
            <PerfTable title="Performance par Niveau" rows={byNiveau} labels={niveauLabels} columnLabel="Niveau" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <SessionPie trades={list} />
            <GroupedPerf title="Émotion vs Performance" rows={byEmotion} labels={EMOTION_LABEL} />
          </div>
          <EarlyExitCard rateTP={earlyExit.rateTP} eviteSL={earlyExit.eviteSL} total={earlyExit.total} />
        </>
      )}
    </div>
  );
}
