import { createClient } from "@/lib/supabase/server";
import { ComptesClient } from "./comptes-client";
import type { Paire } from "@/types/database";

export default async function ComptesPage() {
  const supabase = await createClient();
  const [{ data: comptes }, { data: paires }] = await Promise.all([
    supabase.from("comptes").select("*").order("created_at"),
    supabase.from("paires").select("*").order("symbole"),
  ]);
  return <ComptesClient comptes={comptes ?? []} paires={(paires as Paire[]) ?? []} />;
}
