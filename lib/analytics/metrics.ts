import type { Trade } from "@/types/database";

/**
 * Fuseau d'affichage = Madagascar (UTC+3, pas d'heure d'été).
 * Les dates sont stockées en UTC ; côté serveur (Vercel = UTC) un `new Date().getHours()`
 * renvoie l'heure UTC → décalage (ex : 10h saisi → affiché 7h). On force donc l'heure
 * de Madagascar via Intl, identique côté client ET serveur, pour retrouver l'heure saisie.
 */
const DISPLAY_TZ = "Indian/Antananarivo";
const _hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: DISPLAY_TZ, hour: "2-digit", hourCycle: "h23" });
const _wdFmt = new Intl.DateTimeFormat("en-US", { timeZone: DISPLAY_TZ, weekday: "short" });
const _WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Heure (0-23) de l'instant, en heure de Madagascar. */
function localHour(iso: string): number {
  return Number(_hourFmt.format(new Date(iso)));
}
/** Jour de semaine (0=Dim … 6=Sam) de l'instant, en heure de Madagascar. */
function localDay(iso: string): number {
  return _WD[_wdFmt.format(new Date(iso))] ?? 0;
}
const _dateFmt = new Intl.DateTimeFormat("en-CA", { timeZone: DISPLAY_TZ, year: "numeric", month: "2-digit", day: "2-digit" });
/** Date calendaire "YYYY-MM-DD" de l'instant, en heure de Madagascar. */
function localDateKey(iso: string): string {
  return _dateFmt.format(new Date(iso)); // en-CA → "2026-11-21"
}

export type KPIs = {
  totalTrades: number;
  wins: number;
  losses: number;
  breakEven: number;
  winRate: number;          // 0-1
  profitFactor: number;     // gains / |losses|
  totalR: number;
  totalUsd: number;
  avgWinR: number;
  avgLossR: number;         // valeur absolue
  expectancyR: number;      // WinRate*avgWin - LossRate*avgLoss
  maxDrawdownR: number;
};

/** Ne compte pas les trades sans résultat_r renseigné. */
export function computeKPIs(trades: Trade[]): KPIs {
  const scored = trades.filter((t) => t.resultat_r !== null);
  const total = scored.length;

  const wins = scored.filter((t) => (t.resultat_r ?? 0) > 0);
  const losses = scored.filter((t) => (t.resultat_r ?? 0) < 0);
  const be = scored.filter((t) => (t.resultat_r ?? 0) === 0);

  const totalR = scored.reduce((s, t) => s + (t.resultat_r ?? 0), 0);
  const totalUsd = trades.reduce((s, t) => s + (t.resultat_usd ?? 0), 0);

  const gainsR = wins.reduce((s, t) => s + (t.resultat_r ?? 0), 0);
  const lossesR = Math.abs(losses.reduce((s, t) => s + (t.resultat_r ?? 0), 0));
  const profitFactor = lossesR > 0 ? gainsR / lossesR : gainsR > 0 ? Infinity : 0;

  const avgWinR = wins.length ? gainsR / wins.length : 0;
  const avgLossR = losses.length ? lossesR / losses.length : 0;
  const winRate = total ? wins.length / total : 0;
  const lossRate = total ? losses.length / total : 0;
  const expectancyR = winRate * avgWinR - lossRate * avgLossR;

  // Max Drawdown en R sur la courbe d'equity chronologique
  const chrono = [...scored].sort((a, b) => a.date_entree.localeCompare(b.date_entree));
  let peak = 0, cum = 0, maxDD = 0;
  for (const t of chrono) {
    cum += t.resultat_r ?? 0;
    if (cum > peak) peak = cum;
    const dd = peak - cum;
    if (dd > maxDD) maxDD = dd;
  }

  return {
    totalTrades: total,
    wins: wins.length,
    losses: losses.length,
    breakEven: be.length,
    winRate,
    profitFactor,
    totalR,
    totalUsd,
    avgWinR,
    avgLossR,
    expectancyR,
    maxDrawdownR: maxDD,
  };
}

/** Courbe cumulée en R (points chronologiques). */
export function equityCurveR(trades: Trade[]) {
  const chrono = [...trades]
    .filter((t) => t.resultat_r !== null)
    .sort((a, b) => a.date_entree.localeCompare(b.date_entree));
  let cum = 0;
  return chrono.map((t) => {
    cum += t.resultat_r ?? 0;
    return { date: t.date_entree.slice(0, 10), cumR: Number(cum.toFixed(3)) };
  });
}

/** Groupe par jour de semaine — Lundi à Vendredi uniquement (marchés fermés le weekend). */
const WEEKDAYS_FR = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"];
export function byDayOfWeek(trades: Trade[]) {
  const buckets: Record<number, Trade[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
  for (const t of trades) {
    const d = localDay(t.date_entree);
    if (d >= 1 && d <= 5) buckets[d].push(t);
  }
  return WEEKDAYS_FR.map((label, i) => {
    const kpis = computeKPIs(buckets[i + 1]);
    return {
      jour: label,
      netR: Number(kpis.totalR.toFixed(2)),
      winRate: Math.round(kpis.winRate * 100),
      n: buckets[i + 1].length,
    };
  });
}

/** Performance par heure d'entrée (heure locale). Ne garde que les heures tradées. */
export function byHour(trades: Trade[]) {
  const buckets: Record<number, Trade[]> = {};
  for (let h = 0; h < 24; h++) buckets[h] = [];
  for (const t of trades) buckets[localHour(t.date_entree)].push(t);
  return Array.from({ length: 24 }, (_, h) => h)
    .filter((h) => buckets[h].length > 0)
    .map((h) => {
      const k = computeKPIs(buckets[h]);
      return {
        label: `${String(h).padStart(2, "0")}h`,
        netR: Number(k.totalR.toFixed(2)),
        winRate: Math.round(k.winRate * 100),
        n: buckets[h].length,
      };
    });
}

/** Agrège par jour calendaire pour heatmap : { date: "YYYY-MM-DD", netR, netUsd, n } */
export function byCalendarDay(trades: Trade[]) {
  const map = new Map<string, { netR: number; netUsd: number; n: number }>();
  for (const t of trades) {
    const key = localDateKey(t.date_entree);
    const cur = map.get(key) ?? { netR: 0, netUsd: 0, n: 0 };
    cur.netR += t.resultat_r ?? 0;
    cur.netUsd += t.resultat_usd ?? 0;
    cur.n += 1;
    map.set(key, cur);
  }
  return [...map.entries()].map(([date, v]) => ({ date, ...v }));
}

/** Agrège par clef (setup_id, niveau_id, session, emotion...) → KPIs */
export function groupByKey<K extends keyof Trade>(trades: Trade[], key: K) {
  const map = new Map<string, Trade[]>();
  for (const t of trades) {
    const k = String(t[key] ?? "—");
    (map.get(k) ?? map.set(k, []).get(k)!).push(t);
  }
  return [...map.entries()].map(([k, ts]) => ({ key: k, ...computeKPIs(ts) }));
}

/** Agrège par clef TABLEAU (setup_ids, niveau_ids) : un trade compte dans chaque valeur. */
export function groupByArrayKey<K extends keyof Trade>(trades: Trade[], key: K) {
  const map = new Map<string, Trade[]>();
  for (const t of trades) {
    const arr = (t[key] as unknown as string[] | null) ?? [];
    const ids = arr.length ? arr : ["—"];
    for (const id of ids) {
      (map.get(id) ?? map.set(id, []).get(id)!).push(t);
    }
  }
  return [...map.entries()].map(([k, ts]) => ({ key: k, ...computeKPIs(ts) }));
}

/** Séries consécutives de gains/pertes (chronologique). */
export function computeStreaks(trades: Trade[]) {
  const chrono = [...trades]
    .filter((t) => t.resultat_r !== null && t.resultat_r !== 0)
    .sort((a, b) => a.date_entree.localeCompare(b.date_entree));

  let bestWin = 0, bestLoss = 0;
  let curWin = 0, curLoss = 0;

  for (const t of chrono) {
    if ((t.resultat_r ?? 0) > 0) {
      curWin += 1;
      curLoss = 0;
      if (curWin > bestWin) bestWin = curWin;
    } else {
      curLoss += 1;
      curWin = 0;
      if (curLoss > bestLoss) bestLoss = curLoss;
    }
  }

  const last = chrono[chrono.length - 1];
  const currentType: "win" | "loss" | "none" = !last ? "none" : (last.resultat_r ?? 0) > 0 ? "win" : "loss";
  const currentLength = currentType === "win" ? curWin : currentType === "loss" ? curLoss : 0;

  return { bestWin, bestLoss, currentType, currentLength };
}

export type Granularity = "week" | "month" | "quarter";

const MONTHS_FR = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

/**
 * Agrège les trades par période.
 * - "month" : regroupe par MOIS CALENDAIRE toutes années confondues (tous les Août ensemble),
 *   affiché par nom de mois (Janvier → Décembre).
 * - "quarter" : par trimestre calendaire toutes années confondues (T1..T4).
 * - "week" : par semaine ISO (année-Snn).
 */
export function byPeriod(trades: Trade[], granularity: Granularity) {
  // sortKey permet l'ordre chronologique/calendaire ; label est l'affichage.
  const map = new Map<string, { sortKey: string; label: string; trades: Trade[] }>();

  for (const t of trades) {
    const d = new Date(t.date_entree);
    let sortKey: string;
    let label: string;

    if (granularity === "month") {
      const m = d.getMonth(); // 0-11
      sortKey = String(m).padStart(2, "0");
      label = MONTHS_FR[m];
    } else if (granularity === "quarter") {
      const q = Math.floor(d.getMonth() / 3) + 1;
      sortKey = `Q${q}`;
      label = `T${q}`;
    } else {
      const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
      const dayNum = tmp.getUTCDay() || 7;
      tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
      const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
      const week = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
      sortKey = `${tmp.getUTCFullYear()}-S${String(week).padStart(2, "0")}`;
      label = `S${String(week).padStart(2, "0")} ${tmp.getUTCFullYear()}`;
    }

    const bucket = map.get(sortKey) ?? { sortKey, label, trades: [] };
    bucket.trades.push(t);
    map.set(sortKey, bucket);
  }

  return [...map.values()]
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map(({ label, trades: ts }) => {
      const kpis = computeKPIs(ts);
      return {
        label,
        netR: Number(kpis.totalR.toFixed(2)),
        netUsd: Number(kpis.totalUsd.toFixed(2)),
        winRate: Math.round(kpis.winRate * 100),
        n: ts.length,
      };
    });
}

/**
 * Volatilité glissante : écart-type (en R) des résultats sur une fenêtre
 * glissante des `window` derniers trades, calculé à chaque trade chronologique.
 * MONTE quand tes résultats partent dans tous les sens (trading chaotique),
 * DESCEND quand ils se régularisent (trading maîtrisé).
 * Renvoie aussi `overall` = écart-type global (ligne de référence).
 */
export function rollingVolatility(trades: Trade[], window = 20, minPoints = 5) {
  const chrono = [...trades]
    .filter((t) => t.resultat_r !== null)
    .sort((a, b) => a.date_entree.localeCompare(b.date_entree));

  const std = (xs: number[]) => {
    if (xs.length < 2) return 0;
    const mean = xs.reduce((s, v) => s + v, 0) / xs.length;
    const variance = xs.reduce((s, v) => s + (v - mean) ** 2, 0) / xs.length;
    return Math.sqrt(variance);
  };

  const points = chrono.map((t, i) => {
    const slice = chrono.slice(Math.max(0, i - window + 1), i + 1);
    return { slice, t };
  });

  const data = points
    .filter((p) => p.slice.length >= minPoints)
    .map((p) => ({
      label: p.t.date_entree.slice(0, 10),
      vol: Number(std(p.slice.map((x) => x.resultat_r as number)).toFixed(3)),
      n: p.slice.length,
    }));

  const overall = Number(std(chrono.map((t) => t.resultat_r as number)).toFixed(3));
  return { data, overall, window };
}

/**
 * Stats des sorties prématurées (sortie trop tôt).
 * rateTP = fois où sortir a coûté le gain (le trade a touché le vrai TP).
 * eviteSL = fois où sortir a sauvé d'une perte (le trade est reparti au SL).
 */
export function earlyExitStats(trades: Trade[]) {
  let rateTP = 0, eviteSL = 0;
  for (const t of trades) {
    if (t.sortie_prematuree === "rate_tp") rateTP += 1;
    else if (t.sortie_prematuree === "evite_sl") eviteSL += 1;
  }
  return { rateTP, eviteSL, total: rateTP + eviteSL };
}
