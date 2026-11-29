import { Card, CardContent } from "@/components/ui/card";
import { PairFlag } from "@/components/ui/pair-flag";
import { groupByKey } from "@/lib/analytics/metrics";
import { cn } from "@/lib/utils/cn";
import type { Trade } from "@/types/database";

// Meilleure (et pire) paire par R total cumulé — « combien j'ai fait sur cette paire ».
export function BestPairCard({ trades }: { trades: Trade[] }) {
  const rows = groupByKey(trades, "paire")
    .filter((r) => r.totalTrades > 0)
    .sort((a, b) => b.totalR - a.totalR);

  if (rows.length === 0) return null;
  const best = rows[0];
  const worst = rows[rows.length - 1];
  const showWorst = rows.length > 1 && worst.totalR < 0;

  return (
    <div className={cn("grid gap-4", showWorst ? "md:grid-cols-2" : "md:grid-cols-1")}>
      <Card className="card-glass border-[hsl(var(--win))]/25">
        <CardContent className="flex items-center justify-between gap-4 p-5">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">🏆 Meilleure paire</p>
            <div className="mt-2 flex items-center gap-2 text-lg">
              <PairFlag paire={best.key} className="text-base" />
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {best.totalTrades} trade{best.totalTrades > 1 ? "s" : ""} · WR {Math.round(best.winRate * 100)}%
            </p>
          </div>
          <div className="text-right">
            <p className="font-display text-3xl font-bold tabular-nums text-[hsl(var(--win))]">
              {best.totalR >= 0 ? "+" : ""}{best.totalR.toFixed(2)}R
            </p>
            <p className="text-sm tabular-nums text-muted-foreground">
              {best.totalUsd >= 0 ? "+" : ""}{best.totalUsd.toFixed(2)} $
            </p>
          </div>
        </CardContent>
      </Card>

      {showWorst && (
        <Card className="card-glass border-[hsl(var(--loss))]/25">
          <CardContent className="flex items-center justify-between gap-4 p-5">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">📉 Pire paire</p>
              <div className="mt-2 flex items-center gap-2 text-lg">
                <PairFlag paire={worst.key} className="text-base" />
              </div>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                {worst.totalTrades} trade{worst.totalTrades > 1 ? "s" : ""} · WR {Math.round(worst.winRate * 100)}%
              </p>
            </div>
            <div className="text-right">
              <p className="font-display text-3xl font-bold tabular-nums text-[hsl(var(--loss))]">
                {worst.totalR.toFixed(2)}R
              </p>
              <p className="text-sm tabular-nums text-muted-foreground">
                {worst.totalUsd.toFixed(2)} $
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
