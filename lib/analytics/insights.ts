import type { Trade } from "@/types/database";
import { computeKPIs, byDayOfWeek, byHour, groupByArrayKey, type KPIs } from "./metrics";

const TF_LABEL: Record<string, string> = {
  "1m": "1m", "3m": "3m", "5m": "5m", "15m": "15m", "30m": "30m",
  "1h": "1H", "4h": "4H", daily: "D", weekly: "W", monthly: "M",
};

export type ComboRow = {
  key: string;         // libellé lisible (ex: "Order Block + FVG · Londres")
  parts: string[];     // parties individuelles pour affichage badge
  n: number;
  winRate: number;     // 0-1
  totalR: number;
  profitFactor: number;
  expectancyR: number;
};

/**
 * Retourne les meilleures/pires combinaisons de colonnes.
 * @param trades  trades avec resultat_r renseigné
 * @param columns liste des colonnes à combiner (ex: ["setup_id", "niveau_id", "session"])
 * @param labels  map id → nom pour setup_id / niveau_id
 * @param minTrades minimum de trades pour qu'une combo soit significative
 */
export function combineBy(
  trades: Trade[],
  columns: (keyof Trade)[],
  labels: Record<string, Record<string, string>>,
  minTrades = 3,
): ComboRow[] {
  const map = new Map<string, Trade[]>();

  for (const t of trades) {
    // Ignore les trades sans les valeurs pour toutes les colonnes demandées
    if (columns.some((c) => t[c] === null || t[c] === undefined)) continue;
    const parts = columns.map((c) => {
      const raw = String(t[c]);
      // Traduction id → nom si dispo
      return labels[c as string]?.[raw] ?? raw;
    });
    const key = parts.join(" · ");
    (map.get(key) ?? map.set(key, []).get(key)!).push(t);
  }

  return [...map.entries()]
    .map(([key, ts]) => {
      const k = computeKPIs(ts);
      return {
        key,
        parts: key.split(" · "),
        n: k.totalTrades,
        winRate: k.winRate,
        totalR: Number(k.totalR.toFixed(2)),
        profitFactor: k.profitFactor === Infinity ? 999 : Number(k.profitFactor.toFixed(2)),
        expectancyR: Number(k.expectancyR.toFixed(2)),
      };
    })
    .filter((r) => r.n >= minTrades)
    .sort((a, b) => b.totalR - a.totalR);
}

/**
 * Performance par (setup ou niveau) × timeframe : quel TF rend un setup le plus efficace.
 * Explose chaque trade sur ses setups/niveaux × ses timeframes enregistrés.
 */
export function combineWithTimeframes(
  trades: Trade[],
  which: "setup" | "niveau",
  labels: Record<string, string>,
  minTrades = 2,
): ComboRow[] {
  const idsCol = which === "setup" ? "setup_ids" : "niveau_ids";
  const tfCol = which === "setup" ? "setup_timeframes" : "niveau_timeframes";
  const singleCol = which === "setup" ? "setup_id" : "niveau_id";

  const map = new Map<string, Trade[]>();
  for (const t of trades) {
    const arr = (t[idsCol] as unknown as string[] | null) ?? [];
    const ids = arr.length ? arr : ((t[singleCol] as string | null) ? [t[singleCol] as string] : []);
    const tfs = (t[tfCol] as unknown as string[] | null) ?? [];
    if (ids.length === 0 || tfs.length === 0) continue;
    // Aligné par index : chaque setup/niveau avec SON propre timeframe.
    for (let i = 0; i < ids.length; i++) {
      const tf = tfs[i];
      if (!tf) continue;
      const key = `${labels[ids[i]] ?? ids[i]} · ${TF_LABEL[tf] ?? tf}`;
      (map.get(key) ?? map.set(key, []).get(key)!).push(t);
    }
  }

  return [...map.entries()]
    .map(([key, ts]) => {
      const k = computeKPIs(ts);
      return {
        key,
        parts: key.split(" · "),
        n: k.totalTrades,
        winRate: k.winRate,
        totalR: Number(k.totalR.toFixed(2)),
        profitFactor: k.profitFactor === Infinity ? 999 : Number(k.profitFactor.toFixed(2)),
        expectancyR: Number(k.expectancyR.toFixed(2)),
      };
    })
    .filter((r) => r.n >= minTrades)
    .sort((a, b) => b.totalR - a.totalR);
}

// ============================================================================
// PLAYBOOK PAR PAIRE
// ============================================================================

export type PairRow = { label: string; n: number; winRate: number; totalR: number; profitFactor: number };
export type PairPlaybook = {
  pair: string; n: number; winRate: number; totalR: number; profitFactor: number;
  bestHours: { label: string; netR: number; winRate: number; n: number }[];
  worstHours: { label: string; netR: number; winRate: number; n: number }[];
  bestSetups: PairRow[]; worstSetups: PairRow[];
  bestNiveaux: PairRow[]; worstNiveaux: PairRow[];
};

/** Analyse par paire : meilleures/pires heures, setups et niveaux pour chaque paire tradée. */
export function perPairPlaybook(
  trades: Trade[],
  setupLabels: Record<string, string>,
  niveauLabels: Record<string, string>,
  minPairTrades = 8,
): PairPlaybook[] {
  const byPair = new Map<string, Trade[]>();
  for (const t of trades) (byPair.get(t.paire) ?? byPair.set(t.paire, []).get(t.paire)!).push(t);

  const mapRows = (rows: ReturnType<typeof groupByArrayKey>, labels: Record<string, string>): PairRow[] =>
    rows
      .filter((r) => r.totalTrades >= 2)
      .map((r) => ({
        label: labels[r.key] ?? r.key,
        n: r.totalTrades,
        winRate: Math.round(r.winRate * 100),
        totalR: Number(r.totalR.toFixed(2)),
        profitFactor: r.profitFactor === Infinity ? 999 : Number(r.profitFactor.toFixed(2)),
      }))
      .sort((a, b) => b.totalR - a.totalR);

  return [...byPair.entries()]
    .filter(([, ts]) => ts.length >= minPairTrades)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([pair, list]) => {
      const k = computeKPIs(list);
      const hours = byHour(list).filter((h) => h.n >= 2).sort((a, b) => b.netR - a.netR);
      const setups = mapRows(groupByArrayKey(list, "setup_ids"), setupLabels);
      const niveaux = mapRows(groupByArrayKey(list, "niveau_ids"), niveauLabels);
      return {
        pair,
        n: list.length,
        winRate: Math.round(k.winRate * 100),
        totalR: Number(k.totalR.toFixed(2)),
        profitFactor: k.profitFactor === Infinity ? 999 : Number(k.profitFactor.toFixed(2)),
        bestHours: hours.filter((h) => h.netR > 0).slice(0, 4),
        worstHours: hours.filter((h) => h.netR < 0).slice(-3).reverse(),
        bestSetups: setups.filter((r) => r.totalR > 0).slice(0, 4),
        worstSetups: setups.filter((r) => r.totalR < 0).slice(0, 3),
        bestNiveaux: niveaux.filter((r) => r.totalR > 0).slice(0, 4),
        worstNiveaux: niveaux.filter((r) => r.totalR < 0).slice(0, 3),
      };
    });
}

export type CrtTfStat = { tf: string; n: number; atteint: number; rate: number };
export type CrtStats = { total: number; atteint: number; rate: number; byTf: CrtTfStat[] };
const CRT_TF_LBL: Record<string, string> = { "1h": "H1", "4h": "H4", daily: "Daily" };

/** Fiabilité du CRT : % des CRT qui atteignent leur TP final, global et par timeframe. */
export function crtStats(trades: Trade[]): CrtStats {
  const c = trades.filter((t) => t.crt && (t.crt_tp_atteint === "oui" || t.crt_tp_atteint === "non"));
  const atteint = c.filter((t) => t.crt_tp_atteint === "oui").length;
  const total = c.length;
  const map = new Map<string, Trade[]>();
  for (const t of c) { const k = t.crt_tf ?? "—"; (map.get(k) ?? map.set(k, []).get(k)!).push(t); }
  const byTf = [...map.entries()].map(([tf, ts]) => {
    const a = ts.filter((t) => t.crt_tp_atteint === "oui").length;
    return { tf: CRT_TF_LBL[tf] ?? tf, n: ts.length, atteint: a, rate: Math.round((ts.length ? a / ts.length : 0) * 100) };
  }).sort((a, b) => b.rate - a.rate || b.n - a.n);
  return { total, atteint, rate: total ? Math.round((atteint / total) * 100) : 0, byTf };
}

export type GourmandReasonStat = { reason: string; n: number; tp: number; tpRate: number };
export type GourmandStats = { total: number; tp: number; retourSl: number; tpRate: number; byReason: GourmandReasonStat[] };

/** Analyse de la gourmandise : quand viser plus de 1,5R paie (TP) ou coûte (retour SL), par contexte. */
export function gourmandStats(trades: Trade[], reasonLabels: Record<string, string>): GourmandStats {
  const g = trades.filter((t) => t.gourmand && (t.gourmand_resultat === "tp" || t.gourmand_resultat === "retour_sl"));
  const tp = g.filter((t) => t.gourmand_resultat === "tp").length;
  const retourSl = g.filter((t) => t.gourmand_resultat === "retour_sl").length;
  const total = g.length;
  const map = new Map<string, Trade[]>();
  for (const t of g) { const k = t.gourmand_raison ?? "—"; (map.get(k) ?? map.set(k, []).get(k)!).push(t); }
  const byReason = [...map.entries()].map(([reason, ts]) => {
    const tpN = ts.filter((t) => t.gourmand_resultat === "tp").length;
    return { reason: reasonLabels[reason] ?? reason, n: ts.length, tp: tpN, tpRate: Math.round((ts.length ? tpN / ts.length : 0) * 100) };
  }).sort((a, b) => b.tpRate - a.tpRate || b.n - a.n);
  return { total, tp, retourSl, tpRate: total ? Math.round((tp / total) * 100) : 0, byReason };
}

function joinFr(arr: string[]): string {
  if (arr.length === 0) return "";
  if (arr.length === 1) return arr[0];
  return arr.slice(0, -1).join(", ") + " et " + arr[arr.length - 1];
}

/** Transforme les stats d'une paire en phrases claires « à favoriser / à éviter ». */
export function pairNarrative(p: PairPlaybook): { favorise: string; eviter: string } {
  const favH = p.bestHours.slice(0, 3).map((h) => h.label);
  const favS = p.bestSetups.slice(0, 2).map((r) => r.label);
  const favN = p.bestNiveaux.slice(0, 3).map((r) => r.label);
  const fp: string[] = [];
  if (favH.length) fp.push(`aux heures ${favH.join(" / ")}`);
  if (favS.length) fp.push(`avec le setup ${joinFr(favS)}`);
  if (favN.length) fp.push(`sur un niveau ${joinFr(favN)}`);
  const favorise = fp.length ? `Trade ${fp.join(", ")}.` : "Pas encore assez de données.";

  const avH = p.worstHours.map((h) => h.label);
  const avS = p.worstSetups.map((r) => r.label);
  const avN = p.worstNiveaux.map((r) => r.label);
  const ap: string[] = [];
  if (avH.length) ap.push(`les heures ${avH.join(" / ")}`);
  if (avS.length) ap.push(`le setup ${joinFr(avS)}`);
  if (avN.length) ap.push(`le niveau ${joinFr(avN)}`);
  const eviter = ap.length ? `Évite ${joinFr(ap)}.` : "Rien de nettement perdant ici.";
  return { favorise, eviter };
}

// ============================================================================
// GÉNÉRATION DE CONSEILS
// ============================================================================

export type Advice = {
  tone: "positive" | "warning" | "info" | "tip";
  title: string;
  text: string;
};

const SESSION_LABEL: Record<string, string> = {
  asie: "session Asie", londres: "session Londres", ny: "session New York",
  chevauchement_ldn_ny: "chevauchement Londres/NY", hors_timing: "trades hors timing",
};
const EMOTION_LABEL: Record<string, string> = {
  calme: "calme", confiant: "confiant", impatient: "impatient",
  fomo: "FOMO", revenge: "revenge trading", stresse: "stressé",
};

/**
 * Génère des conseils basés sur des règles simples appliquées aux stats.
 * Volontairement conservateur : n'affirme rien avec < 5 trades.
 */
export function generateAdvice(
  trades: Trade[],
  labels: { setup: Record<string, string>; niveau: Record<string, string> },
): Advice[] {
  const advice: Advice[] = [];
  const k = computeKPIs(trades);

  // Pas assez de données
  if (k.totalTrades < 5) {
    advice.push({
      tone: "info",
      title: "Encore trop peu de trades",
      text: `Tu n'as que ${k.totalTrades} trade${k.totalTrades > 1 ? "s" : ""}. Les analyses statistiques deviennent fiables à partir de 20-30 trades. Continue à logger.`,
    });
    return advice;
  }

  // 1. État général
  if (k.profitFactor >= 1.5 && k.expectancyR > 0.3) {
    advice.push({
      tone: "positive",
      title: `Tu es rentable — PF ${k.profitFactor.toFixed(2)}`,
      text: `Espérance de +${k.expectancyR.toFixed(2)}R par trade. Continue sur cette lancée, ne change pas ta méthode.`,
    });
  } else if (k.profitFactor < 1) {
    advice.push({
      tone: "warning",
      title: "Tu es en perte cumulée",
      text: `Profit Factor ${k.profitFactor.toFixed(2)} < 1. Repasse en démo, isole ce qui marche via cette page, coupe le reste.`,
    });
  }

  // 2. Meilleur jour
  const days = byDayOfWeek(trades).filter((d) => d.n >= 3);
  if (days.length > 0) {
    const bestDay = [...days].sort((a, b) => b.netR - a.netR)[0];
    const worstDay = [...days].sort((a, b) => a.netR - b.netR)[0];
    if (bestDay && bestDay.netR > 0) {
      advice.push({
        tone: "positive",
        title: `${bestDay.jour} est ton meilleur jour`,
        text: `+${bestDay.netR}R sur ${bestDay.n} trades (WR ${bestDay.winRate}%). Priorise ce jour.`,
      });
    }
    if (worstDay && worstDay.netR < -1 && worstDay.jour !== bestDay?.jour) {
      advice.push({
        tone: "warning",
        title: `${worstDay.jour} est ton pire jour`,
        text: `${worstDay.netR}R sur ${worstDay.n} trades (WR ${worstDay.winRate}%). Envisage de skip ce jour ou de réduire la taille.`,
      });
    }
  }

  // 2b. Meilleure / pire heure
  const hrs = byHour(trades).filter((h) => h.n >= 3);
  if (hrs.length > 0) {
    const bestH = [...hrs].sort((a, b) => b.netR - a.netR)[0];
    const worstH = [...hrs].sort((a, b) => a.netR - b.netR)[0];
    if (bestH && bestH.netR > 0) {
      advice.push({
        tone: "positive",
        title: `Favorise ${bestH.label}`,
        text: `+${bestH.netR}R sur ${bestH.n} trades (WR ${bestH.winRate}%). C'est ton heure la plus rentable — concentre tes entrées autour de ${bestH.label}.`,
      });
    }
    if (worstH && worstH.netR < -1 && worstH.label !== bestH?.label) {
      advice.push({
        tone: "warning",
        title: `Évite ${worstH.label}`,
        text: `${worstH.netR}R sur ${worstH.n} trades (WR ${worstH.winRate}%). Cette heure te coûte — évite d'entrer à ce moment.`,
      });
    }
  }

  // 3. Impact du respect du plan
  const respect = trades.filter((t) => t.respect_plan);
  const horsPlan = trades.filter((t) => !t.respect_plan);
  if (respect.length >= 5 && horsPlan.length >= 3) {
    const kR = computeKPIs(respect);
    const kH = computeKPIs(horsPlan);
    const diff = kR.totalR - kH.totalR;
    if (diff > 2) {
      advice.push({
        tone: "tip",
        title: "La discipline te rapporte",
        text: `Tes trades dans le plan (+${kR.totalR.toFixed(2)}R) surperforment tes trades hors-plan (${kH.totalR.toFixed(2)}R) de ${diff.toFixed(2)}R. Le sur-trading te coûte cher.`,
      });
    }
  }

  // 4. Impact de l'émotion
  const byEmo = new Map<string, Trade[]>();
  for (const t of trades) {
    if (!t.emotion) continue;
    (byEmo.get(t.emotion) ?? byEmo.set(t.emotion, []).get(t.emotion)!).push(t);
  }
  const emoRows = [...byEmo.entries()]
    .filter(([, ts]) => ts.length >= 3)
    .map(([emo, ts]) => ({ emo, ...computeKPIs(ts) }))
    .sort((a, b) => a.expectancyR - b.expectancyR);

  const worstEmo = emoRows[0];
  if (worstEmo && worstEmo.expectancyR < -0.3 && ["fomo", "revenge", "stresse", "impatient"].includes(worstEmo.emo)) {
    advice.push({
      tone: "warning",
      title: `Ton pire état mental : ${EMOTION_LABEL[worstEmo.emo]}`,
      text: `Espérance de ${worstEmo.expectancyR.toFixed(2)}R quand tu es ${EMOTION_LABEL[worstEmo.emo]}. Quand tu ressens ça → prends une pause, ne prends pas de trade.`,
    });
  }

  // 5. Pire session
  const bySession = new Map<string, Trade[]>();
  for (const t of trades) {
    if (!t.session) continue;
    (bySession.get(t.session) ?? bySession.set(t.session, []).get(t.session)!).push(t);
  }
  const sessRows = [...bySession.entries()]
    .filter(([, ts]) => ts.length >= 4)
    .map(([s, ts]) => ({ s, ...computeKPIs(ts) }))
    .sort((a, b) => a.totalR - b.totalR);

  if (sessRows[0] && sessRows[0].totalR < -1) {
    advice.push({
      tone: "warning",
      title: `Évite la ${SESSION_LABEL[sessRows[0].s]}`,
      text: `${sessRows[0].totalR.toFixed(2)}R cumulés sur ${sessRows[0].totalTrades} trades. Cette session ne te réussit pas.`,
    });
  }
  if (sessRows[sessRows.length - 1] && sessRows[sessRows.length - 1].totalR > 2) {
    const best = sessRows[sessRows.length - 1];
    advice.push({
      tone: "positive",
      title: `Ton créneau en or : ${SESSION_LABEL[best.s]}`,
      text: `+${best.totalR.toFixed(2)}R sur ${best.totalTrades} trades (WR ${Math.round(best.winRate * 100)}%). Concentre-toi sur ce moment.`,
    });
  }

  // 6. Streak
  const chrono = [...trades]
    .filter((t) => t.resultat_r !== null && t.resultat_r !== 0)
    .sort((a, b) => a.date_entree.localeCompare(b.date_entree));
  let cur = 0;
  let curType: "w" | "l" | null = null;
  for (const t of chrono) {
    const type = (t.resultat_r ?? 0) > 0 ? "w" : "l";
    if (type === curType) cur += 1;
    else { curType = type; cur = 1; }
  }
  if (curType === "l" && cur >= 3) {
    advice.push({
      tone: "warning",
      title: `${cur} pertes consécutives`,
      text: "Séquence rouge en cours. Réduis la taille (ou pause 24h) jusqu'à retrouver un vert. Le tilt tue les comptes.",
    });
  }

  // 7. Meilleure combinaison setup+niveau
  const combos = combineBy(trades, ["setup_id", "niveau_id"], { setup_id: labels.setup, niveau_id: labels.niveau }, 3);
  if (combos.length > 0 && combos[0].totalR > 2 && combos[0].winRate > 0.55) {
    advice.push({
      tone: "tip",
      title: `Ton meilleur combo : ${combos[0].key}`,
      text: `+${combos[0].totalR}R sur ${combos[0].n} trades (WR ${Math.round(combos[0].winRate * 100)}%, PF ${combos[0].profitFactor}). Cherche activement cette configuration.`,
    });
  }

  return advice;
}
