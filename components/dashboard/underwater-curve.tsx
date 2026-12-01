"use client";
import { useMemo } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";

type Point = { date: string; cumR: number };
type UwPoint = Point & { peak: number; underwater: number };

function CustomTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: UwPoint }> }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const atHigh = d.underwater >= 0;
  return (
    <div className="rounded-lg border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg">
      <p className="mb-1.5 font-semibold text-foreground">{d.date}</p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Sous le pic</span>
          <span className={cn("font-bold tabular-nums", atHigh ? "text-emerald-400" : "text-rose-400")}>
            {atHigh ? "0 (au plus haut)" : `${d.underwater.toFixed(2)}R`}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-border/40 pt-1">
          <span className="text-muted-foreground">R cumulé</span>
          <span className={cn("font-medium tabular-nums", d.cumR >= 0 ? "text-emerald-400" : "text-rose-400")}>
            {d.cumR >= 0 ? "+" : ""}{d.cumR.toFixed(2)}R
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Pic atteint</span>
          <span className="font-medium tabular-nums text-sky-400">+{d.peak.toFixed(2)}R</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Courbe "underwater" (drawdown continu) : à chaque instant, l'écart entre ton
 * capital cumulé et ton plus haut historique (high water mark).
 * Reste à 0 quand tu bats un record, plonge en rouge pendant les creux.
 * C'est la visualisation de référence de la variance / du risque.
 */
export function UnderwaterCurve({ data }: { data: Point[] }) {
  const enriched = useMemo<UwPoint[]>(() => {
    let peak = -Infinity;
    return data.map((p) => {
      peak = Math.max(peak, p.cumR);
      return { ...p, peak, underwater: p.cumR - peak }; // ≤ 0
    });
  }, [data]);

  const maxDD = enriched.reduce((m, p) => Math.min(m, p.underwater), 0); // le plus négatif

  return (
    <Card className="card-glass">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Courbe underwater (drawdown)</CardTitle>
        <span className="text-xs text-muted-foreground">
          Pire creux : <span className="font-semibold text-rose-400">{maxDD.toFixed(2)}R</span>
        </span>
      </CardHeader>
      <CardContent className="h-72">
        {enriched.length === 0 ? (
          <p className="text-sm text-muted-foreground">Pas encore de données</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={enriched} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="uwFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(350, 90%, 60%)" stopOpacity={0.08} />
                  <stop offset="100%" stopColor="hsl(350, 90%, 60%)" stopOpacity={0.45} />
                </linearGradient>
              </defs>
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} minTickGap={40} />
              <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} domain={[Math.floor(maxDD - 0.5), 0]} allowDecimals={false} />
              <ReferenceLine y={0} stroke="hsl(205, 90%, 60%)" strokeDasharray="3 3" />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: "hsl(var(--accent))", strokeWidth: 1 }} />
              <Area
                type="monotone"
                dataKey="underwater"
                stroke="hsl(350, 90%, 62%)"
                strokeWidth={2}
                fill="url(#uwFill)"
                baseValue={0}
                dot={false}
                activeDot={{ r: 5, fill: "hsl(350, 90%, 62%)" }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
