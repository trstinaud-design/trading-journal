"use client";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils/cn";
import { TIMEFRAMES } from "@/components/ui/timeframe-picker";

/**
 * Un timeframe UNIQUE par élément sélectionné (niveau ou setup).
 * `ids` et `value` sont alignés par index : value[i] = timeframe de ids[i] ("" si non défini).
 * Garde l'alignement même quand on ajoute/retire un élément (remappage par id).
 */
export function PerItemTimeframes({
  ids,
  labels,
  value,
  onChange,
}: {
  ids: string[];
  labels: Record<string, string>;
  value: string[];
  onChange: (tfs: string[]) => void;
}) {
  const prevIds = useRef<string[]>(ids);

  // Remappe la liste des timeframes quand la liste des ids change (ajout/retrait).
  useEffect(() => {
    if (prevIds.current === ids) return;
    const map = new Map<string, string>();
    prevIds.current.forEach((id, i) => map.set(id, value[i] ?? ""));
    const next = ids.map((id) => map.get(id) ?? "");
    prevIds.current = ids;
    if (next.length !== value.length || next.some((v, i) => v !== value[i])) onChange(next);
  }, [ids, value, onChange]);

  if (!ids || ids.length === 0) return null;

  function setTf(i: number, tf: string) {
    const next = ids.map((_, idx) => value[idx] ?? "");
    next[i] = next[i] === tf ? "" : tf;
    onChange(next);
  }

  return (
    <div className="space-y-1.5 pt-1">
      {ids.map((id, i) => (
        <div key={id} className="rounded-lg border border-border bg-muted/30 px-2 py-1.5">
          <p className="mb-1 text-[11px] font-medium">
            {labels[id] ?? "?"} <span className="text-muted-foreground">· timeframe</span>
          </p>
          <div className="flex flex-wrap gap-1">
            {TIMEFRAMES.map((tf) => {
              const active = (value[i] ?? "") === tf.value;
              return (
                <button
                  key={tf.value}
                  type="button"
                  onClick={() => setTf(i, tf.value)}
                  className={cn(
                    "rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-all",
                    active
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border bg-muted/40 text-muted-foreground hover:bg-accent",
                  )}
                >
                  {tf.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
