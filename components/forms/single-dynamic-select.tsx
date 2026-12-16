"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Option = { id: string; nom: string };

/** Sélection UNIQUE + bouton "+" pour créer une entrée (définie par l'utilisateur). */
export function SingleDynamicSelect({
  table, options, value, onChange, onCreated, label, placeholder,
}: {
  table: string;
  options: Option[];
  value: string | null;
  onChange: (id: string | null) => void;
  onCreated: (opt: Option) => void;
  label: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [nom, setNom] = useState("");
  const [saving, setSaving] = useState(false);

  async function create() {
    if (!nom.trim()) return toast.error("Nom requis");
    setSaving(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return toast.error("Non connecté"); }
    const { data, error } = await supabase.from(table).insert({ user_id: user.id, nom: nom.trim() }).select("id, nom").single();
    setSaving(false);
    if (error) return toast.error(error.message);
    if (data) { onCreated(data); onChange(data.id); toast.success(`${label} créée`); setOpen(false); setNom(""); }
  }

  return (
    <div className="flex gap-2">
      <Select value={value ?? ""} onValueChange={(v) => onChange(v || null)}>
        <SelectTrigger className="h-9"><SelectValue placeholder={placeholder ?? "Choisir…"} /></SelectTrigger>
        <SelectContent>
          {options.length === 0
            ? <div className="px-2 py-1.5 text-xs text-muted-foreground">Aucune. Clique + pour en créer une.</div>
            : options.map((o) => <SelectItem key={o.id} value={o.id}>{o.nom}</SelectItem>)}
        </SelectContent>
      </Select>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild><Button type="button" variant="outline" size="icon" className="h-9 w-9 flex-shrink-0"><Plus className="h-4 w-4" /></Button></DialogTrigger>
        <DialogContent>
          <DialogHeader><DialogTitle>Nouvelle {label.toLowerCase()}</DialogTitle></DialogHeader>
          <div className="space-y-1">
            <Label>Nom</Label>
            <Input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex. prochaine liquidité éloignée" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
            <Button type="button" onClick={create} disabled={saving}>{saving ? "Création..." : "Créer"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
