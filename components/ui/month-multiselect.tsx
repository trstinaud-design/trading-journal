"use client";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown, CalendarRange } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const MONTHS_FR = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const MONTHS_SHORT = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];

/** Menu déroulant permettant de cocher plusieurs mois. value = ["0".."11"], vide = tous. */
export function MonthMultiSelect({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const label = value.length === 0
    ? "Tous les mois"
    : value.length <= 3
      ? [...value].map(Number).sort((a, b) => a - b).map((i) => MONTHS_SHORT[i]).join(", ")
      : `${value.length} mois sélectionnés`;
  const toggle = (i: string) => onChange(value.includes(i) ? value.filter((x) => x !== i) : [...value, i]);

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className="flex h-10 min-w-[11rem] items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring">
        <span className="flex items-center gap-2 truncate"><CalendarRange className="h-4 w-4 flex-shrink-0 opacity-60" />{label}</span>
        <ChevronDown className="h-4 w-4 flex-shrink-0 opacity-50" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4} className="z-50 max-h-96 min-w-[12rem] overflow-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
          <DropdownMenu.Item
            onSelect={(e) => { e.preventDefault(); onChange([]); }}
            className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent hover:bg-accent"
          >
            <span className="flex h-4 w-4 items-center justify-center">{value.length === 0 && <Check className="h-4 w-4" />}</span>
            Tous les mois
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          {MONTHS_FR.map((m, i) => {
            const on = value.includes(String(i));
            return (
              <DropdownMenu.CheckboxItem
                key={i}
                checked={on}
                onCheckedChange={() => toggle(String(i))}
                onSelect={(e) => e.preventDefault()}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent hover:bg-accent",
                  on && "text-primary",
                )}
              >
                <span className="flex h-4 w-4 items-center justify-center">{on && <Check className="h-4 w-4" />}</span>
                {m}
              </DropdownMenu.CheckboxItem>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
