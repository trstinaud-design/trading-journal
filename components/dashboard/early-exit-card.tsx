import { LogOut } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";

type Props = { rateTP: number; eviteSL: number; total: number };

/**
 * Carte « Sorties trop tôt » : combien de fois sortir a coûté le gain (TP raté)
 * vs sauvé d'une perte (SL évité), et un verdict sur ton instinct de sortie.
 */
export function EarlyExitCard({ rateTP, eviteSL, total }: Props) {
  const verdict = total === 0
    ? "Aucune sortie prématurée notée. Pense à cocher l'option quand ça arrive."
    : rateTP > eviteSL
      ? "Tu coupes tes gagnants trop tôt plus souvent que tu n'évites des pertes. Laisse courir vers ton TP."
      : eviteSL > rateTP
        ? "Ton instinct de sortie est bon : tu évites plus de pertes que tu ne rates de gains."
        : "Équilibré : autant de gains ratés que de pertes évitées.";

  return (
    <Card className="card-glass">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <LogOut className="h-4 w-4 text-muted-foreground" />
          Sorties trop tôt
        </CardTitle>
        <span className="text-xs text-muted-foreground">{total} au total</span>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3">
            <p className="text-2xl font-bold tabular-nums text-rose-400">{rateTP}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">TP raté <span className="text-rose-400/80">(gain perdu)</span></p>
          </div>
          <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
            <p className="text-2xl font-bold tabular-nums text-emerald-400">{eviteSL}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">SL évité <span className="text-emerald-400/80">(perte évitée)</span></p>
          </div>
        </div>
        <p className={cn("text-xs", rateTP > eviteSL ? "text-rose-300" : eviteSL > rateTP ? "text-emerald-300" : "text-muted-foreground")}>
          {verdict}
        </p>
      </CardContent>
    </Card>
  );
}
