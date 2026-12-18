import { Lightbulb, AlertTriangle, CheckCircle2, Info, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { combineBy, combineWithTimeframes, generateAdvice, perPairPlaybook, pairNarrative, gourmandStats, crtStats, type Advice, type PairPlaybook, type GourmandStats, type CrtStats } from "@/lib/analytics/insights";
import { cn } from "@/lib/utils/cn";
import type { Trade, Setup, Niveau } from "@/types/database";

const SESSION_LABEL: Record<string, string> = {
  asie: "Asie", londres: "Londres", ny: "New York",
  chevauchement_ldn_ny: "Chevauch. LDN/NY", hors_timing: "Hors timing",
};
const EMOTION_LABEL: Record<string, string> = {
  calme: "Calme", confiant: "Confiant", impatient: "Impatient",
  fomo: "FOMO", revenge: "Revenge", stresse: "Stressé",
};

const TONE_STYLES: Record<Advice["tone"], { bg: string; icon: React.ElementType; iconColor: string; border: string }> = {
  positive: { bg: "bg-emerald-500/10", icon: CheckCircle2, iconColor: "text-emerald-400", border: "border-emerald-500/30" },
  warning:  { bg: "bg-rose-500/10",    icon: AlertTriangle,iconColor: "text-rose-400",    border: "border-rose-500/30" },
  info:     { bg: "bg-sky-500/10",     icon: Info,         iconColor: "text-sky-400",     border: "border-sky-500/30" },
  tip:      { bg: "bg-amber-500/10",   icon: Lightbulb,    iconColor: "text-amber-400",   border: "border-amber-500/30" },
};

export default async function InsightsPage() {
  const supabase = await createClient();
  const [{ data: trades }, { data: setups }, { data: niveaux }, { data: raisons }] = await Promise.all([
    supabase.from("trades").select("*").order("date_entree"),
    supabase.from("setups").select("id, nom"),
    supabase.from("niveaux").select("id, nom"),
    supabase.from("raisons").select("id, nom"),
  ]);

  const list = (trades as Trade[]) ?? [];
  const setupLabels = Object.fromEntries((setups as Pick<Setup, "id" | "nom">[] ?? []).map((s) => [s.id, s.nom]));
  const niveauLabels = Object.fromEntries((niveaux as Pick<Niveau, "id" | "nom">[] ?? []).map((n) => [n.id, n.nom]));
  const raisonLabels = Object.fromEntries(((raisons as { id: string; nom: string }[]) ?? []).map((r) => [r.id, r.nom]));
  const allLabels: Record<string, Record<string, string>> = {
    setup_id: setupLabels,
    niveau_id: niveauLabels,
    session: SESSION_LABEL,
    emotion: EMOTION_LABEL,
  };

  const advice = generateAdvice(list, { setup: setupLabels, niveau: niveauLabels });
  const pairPlays = perPairPlaybook(list, setupLabels, niveauLabels);
  const gourmand = gourmandStats(list, raisonLabels);
  const crt = crtStats(list);

  const bySetupNiveau = combineBy(list, ["setup_id", "niveau_id"], allLabels, 3);
  const bySetupNiveauSession = combineBy(list, ["setup_id", "niveau_id", "session"], allLabels, 2);
  const byPairSession = combineBy(list, ["paire", "session"], allLabels, 3);
  const bySetupPair = combineBy(list, ["setup_id", "paire"], allLabels, 3);
  const bySetupTf = combineWithTimeframes(list, "setup", setupLabels, 2);
  const byNiveauTf = combineWithTimeframes(list, "niveau", niveauLabels, 2);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-primary" />
          <h1 className="bg-gradient-to-r from-foreground to-foreground/60 bg-clip-text text-3xl font-bold">Insights</h1>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Analyses avancées et conseils basés sur tes {list.length} trade{list.length > 1 ? "s" : ""}.
        </p>
      </div>

      {/* ============ CONSEILS ============ */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">💡 Conseils personnalisés</h2>
        {advice.length === 0 ? (
          <Card className="card-glass">
            <CardContent className="p-6 text-center text-sm text-muted-foreground">
              Pas encore assez de données pour te donner des conseils fiables. Reviens après quelques trades.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {advice.map((a, i) => {
              const s = TONE_STYLES[a.tone];
              const Icon = s.icon;
              return (
                <div key={i} className={cn("rounded-xl border p-4", s.bg, s.border)}>
                  <div className="flex items-start gap-3">
                    <Icon className={cn("mt-0.5 h-5 w-5 flex-shrink-0", s.iconColor)} />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold">{a.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{a.text}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ============ PLAYBOOK PAR PAIRE ============ */}
      {pairPlays.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">🧭 Ton playbook par paire</h2>
            <p className="text-xs text-muted-foreground">Pour chaque paire : les heures, setups et niveaux à favoriser (vert) et à éviter (rouge). Basé sur tout ton historique.</p>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {pairPlays.map((p) => <PairCard key={p.pair} p={p} />)}
          </div>
        </section>
      )}

      {/* ============ CRT ============ */}
      {crt.total >= 2 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">📐 CRT — fiabilité du biais</h2>
            <p className="text-xs text-muted-foreground">Quand un CRT apparaît, à quelle fréquence atteint-il son TP final (liquidité opposée), par timeframe — même si tu ne l'as pas visé.</p>
          </div>
          <CrtCard c={crt} />
        </section>
      )}

      {/* ============ GOURMANDISE ============ */}
      {gourmand.total >= 2 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">🍯 Gourmandise — viser plus de 1,5R</h2>
            <p className="text-xs text-muted-foreground">Quand tu vises plus de 1,5R : est-ce que ça paie (TP atteint) ou est-ce que ça te coûte (retour au SL après 1,5R) ? Et dans quel contexte viser plus en vaut la peine.</p>
          </div>
          <GourmandCard g={gourmand} />
        </section>
      )}

      {/* ============ MEILLEURES COMBINAISONS ============ */}
      <div className="grid gap-4 lg:grid-cols-2">
        <ComboCard title="🏆 Meilleures combinaisons Setup + Niveau" rows={bySetupNiveau} />
        <ComboCard title="🎯 Combos Setup + Niveau + Session" rows={bySetupNiveauSession} />
        <ComboCard title="💱 Meilleures combinaisons Paire + Session" rows={byPairSession} />
        <ComboCard title="🧠 Meilleures combinaisons Setup + Paire" rows={bySetupPair} />
      </div>

      {/* ============ TIMEFRAME LE PLUS EFFICACE ============ */}
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">⏱️ Quel timeframe est le plus efficace</h2>
          <p className="text-xs text-muted-foreground">Chaque setup / niveau décliné par timeframe (ex : FVG · H1 vs FVG · 15m). Basé sur les timeframes saisis par trade.</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <ComboCard title="Setup × Timeframe" rows={bySetupTf} />
          <ComboCard title="Niveau × Timeframe" rows={byNiveauTf} />
        </div>
      </section>

      {/* ============ COMBOS À ÉVITER ============ */}
      {bySetupNiveau.some((r) => r.totalR < 0) && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">⚠️ Combos à éviter</h2>
          <Card className="card-glass border-rose-500/30">
            <CardContent className="p-4">
              <ul className="space-y-2">
                {bySetupNiveau.filter((r) => r.totalR < -1).slice(0, 5).map((r) => (
                  <li key={r.key} className="flex items-center justify-between border-b border-border/50 pb-2 last:border-0">
                    <span className="text-sm">{r.key}</span>
                    <span className="text-sm font-mono text-rose-400">{r.totalR.toFixed(2)} R · {r.n} trades · WR {Math.round(r.winRate * 100)}%</span>
                  </li>
                ))}
                {bySetupNiveau.filter((r) => r.totalR < -1).length === 0 && (
                  <li className="text-sm text-muted-foreground">Aucun combo significativement perdant. 👍</li>
                )}
              </ul>
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}

function CrtCard({ c }: { c: CrtStats }) {
  return (
    <Card className="card-glass">
      <CardContent className="space-y-3 p-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="font-display text-4xl font-bold tabular-nums text-sky-400">{c.rate}%</p>
            <p className="mt-0.5 text-xs text-muted-foreground">des CRT atteignent leur TP final <span className="tabular-nums">({c.atteint}/{c.total})</span></p>
          </div>
        </div>
        {c.byTf.length > 0 && (
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Par timeframe</p>
            <ul className="space-y-1">
              {c.byTf.map((t) => (
                <li key={t.tf} className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium">{t.tf}</span>
                  <span className={cn("flex-shrink-0 font-mono tabular-nums", t.rate >= 50 ? "text-sky-400" : "text-rose-400")}>
                    {t.rate}% TP final · {t.atteint}/{t.n}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">
          {c.total < 5 ? "Continue à logger tes CRT pour un taux fiable." : "Les timeframes à fort % sont ceux où le biais CRT est le plus sûr pour viser le TP final."}
        </p>
      </CardContent>
    </Card>
  );
}

function GourmandCard({ g }: { g: GourmandStats }) {
  const paye = g.tpRate >= 50;
  return (
    <Card className="card-glass">
      <CardContent className="space-y-3 p-5">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
            <p className="text-2xl font-bold tabular-nums text-emerald-400">{g.tp}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">TP atteint <span className="text-emerald-400/80">({g.tpRate}%)</span></p>
          </div>
          <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3">
            <p className="text-2xl font-bold tabular-nums text-rose-400">{g.retourSl}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Retour SL/BE après 1,5R</p>
          </div>
        </div>
        <p className={cn("text-sm", paye ? "text-emerald-300" : "text-rose-300")}>
          {g.total < 5
            ? `Sur ${g.total} trade${g.total > 1 ? "s" : ""} gourmand${g.total > 1 ? "s" : ""} : ${g.tp} payant${g.tp > 1 ? "s" : ""} / ${g.retourSl} perdu${g.retourSl > 1 ? "s" : ""}. Continue à logger pour un verdict fiable.`
            : paye
              ? `Ta gourmandise paie (${g.tpRate}% de TP atteints). Viser plus de 1,5R est globalement justifié chez toi.`
              : `Ta gourmandise te coûte : seulement ${g.tpRate}% de TP atteints. Dans le doute, prends tes 1,5R.`}
        </p>
        {g.byReason.length > 0 && (
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Par contexte — où viser plus paie le mieux</p>
            <ul className="space-y-1">
              {g.byReason.map((r) => (
                <li key={r.reason} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate">{r.reason}</span>
                  <span className={cn("flex-shrink-0 font-mono tabular-nums", r.tpRate >= 50 ? "text-emerald-400" : "text-rose-400")}>
                    {r.tpRate}% TP · {r.tp}/{r.n}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PairCard({ p }: { p: PairPlaybook }) {
  const n = pairNarrative(p);
  const bestHour = p.bestHours[0];
  return (
    <Card className="card-glass">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">{p.pair}</CardTitle>
          <span className="text-xs font-mono tabular-nums text-muted-foreground">
            <span className={p.totalR >= 0 ? "text-emerald-400" : "text-rose-400"}>{p.totalR >= 0 ? "+" : ""}{p.totalR}R</span> · WR {p.winRate}% · PF {p.profitFactor === 999 ? "∞" : p.profitFactor}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-2.5">
        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-400">✅ À favoriser</p>
          <p className="mt-1 text-sm">{n.favorise}</p>
        </div>
        <div className="rounded-lg border border-rose-500/25 bg-rose-500/5 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-400">❌ À éviter</p>
          <p className="mt-1 text-sm">{n.eviter}</p>
        </div>
        {bestHour && bestHour.winRate >= 60 && (
          <p className="text-xs text-muted-foreground">
            💡 Ton meilleur créneau sur {p.pair} : <span className="font-semibold text-foreground">{bestHour.label}</span> ({bestHour.winRate}% de réussite, {bestHour.netR >= 0 ? "+" : ""}{bestHour.netR}R sur {bestHour.n} trades).
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function ComboCard({ title, rows }: { title: string; rows: ReturnType<typeof combineBy> }) {
  const top = rows.filter((r) => r.totalR > 0).slice(0, 5);
  return (
    <Card className="card-glass">
      <CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader>
      <CardContent>
        {top.length === 0 ? (
          <p className="text-sm text-muted-foreground">Pas assez de données pour cette combinaison.</p>
        ) : (
          <ol className="space-y-2">
            {top.map((r, i) => (
              <li key={r.key} className="flex items-start gap-3 rounded-lg border border-border/50 p-2.5 transition-colors hover:bg-accent/30">
                <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap gap-1">
                    {r.parts.map((p, j) => (
                      <span key={j} className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase">{p}</span>
                    ))}
                  </div>
                  <div className="mt-1 flex items-baseline gap-3 text-xs text-muted-foreground">
                    <span className="text-sm font-bold text-emerald-400">+{r.totalR} R</span>
                    <span>{r.n} trades</span>
                    <span>WR {Math.round(r.winRate * 100)}%</span>
                    <span>PF {r.profitFactor === 999 ? "∞" : r.profitFactor}</span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
