"use client";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Row = { label: string; vol: number; n: number };
type Props = { data: Row[]; overall: number; window: number };

function CustomTooltip({ active, payload, overall }: { active?: boolean; payload?: Array<{ payload: Row }>; overall: number }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const calme = d.vol <= overall;
  return (
    <div className="rounded-lg border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg">
      <p className="mb-1.5 font-semibold text-foreground">{d.label}</p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Volatilité</span>
          <span className="font-bold tabular-nums text-amber-400">±{d.vol.toFixed(2)}R</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Fenêtre</span>
          <span className="font-medium tabular-nums">{d.n} trades</span>
        </div>
        <div className="border-t border-border/40 pt-1 text-[11px]">
          {calme ? <span className="text-emerald-400">Plus régulier que ta moyenne</span> : <span className="text-rose-400">Plus chaotique que ta moyenne</span>}
        </div>
      </div>
    </div>
  );
}

/**
 * Courbe de volatilité glissante (variance). Monte = trading chaotique,
 * descend = trading régulier. Ligne pointillée = ta volatilité moyenne.
 */
export function VolatilityCurve({ data, overall, window }: Props) {
  return (
    <Card className="card-glass">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle className="text-base">Volatilité glissante (variance)</CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">Écart-type sur {window} trades · monte = chaotique, descend = régulier</p>
        </div>
        <span className="text-xs text-muted-foreground">
          Moyenne : <span className="font-semibold text-amber-400">±{overall.toFixed(2)}R</span>
        </span>
      </CardHeader>
      <CardContent className="h-64">
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground">Pas encore assez de trades pour mesurer la volatilité (minimum ~5).</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="volFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(43, 95%, 55%)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="hsl(43, 95%, 55%)" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} minTickGap={40} />
              <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} domain={[0, "auto"]} allowDecimals />
              <ReferenceLine y={overall} stroke="hsl(43, 95%, 60%)" strokeDasharray="4 4" strokeOpacity={0.6} />
              <Tooltip content={<CustomTooltip overall={overall} />} cursor={{ stroke: "hsl(var(--accent))", strokeWidth: 1 }} />
              <Area type="monotone" dataKey="vol" stroke="hsl(43, 95%, 58%)" strokeWidth={2.5} fill="url(#volFill)" dot={false} activeDot={{ r: 5, fill: "hsl(43, 95%, 58%)" }} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
