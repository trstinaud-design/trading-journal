export type AccountType = "evaluation" | "prop_finance" | "reel" | "demo";
export type AccountStatus = "actif" | "crame";
export type Timeframe = "1m" | "3m" | "5m" | "15m" | "30m" | "1h" | "4h" | "daily" | "weekly" | "monthly";
export type Direction = "long" | "short";
export type Session = "asie" | "londres" | "ny" | "chevauchement_ldn_ny" | "hors_timing";
export type Emotion = "calme" | "confiant" | "impatient" | "fomo" | "revenge" | "stresse";
export type TradeStatus = "tp" | "sl" | "be" | "manuel";
export type ImageKind = "avant" | "pendant" | "apres";
// Sortie trop tôt : rate_tp = je suis sorti et le trade a touché le vrai TP (gain raté)
//                   evite_sl = je suis sorti et le trade est reparti sur le SL (perte évitée)
export type SortiePrematuree = "rate_tp" | "evite_sl";

// Gourmand : je vise plus de 1,5R.
//   tp        = le trade a atteint mon TP gourmand (gourmandise payante)
//   retour_sl = le trade est arrivé à 1,5R puis est revenu au SL (gourmandise perdante)
export type GourmandResultat = "tp" | "retour_sl";

// CRT (Candle Range Theory) — biais sur bougie HTF.
export type CrtTf = "1h" | "4h" | "daily";
export const CRT_TF_OPTIONS: { value: CrtTf; label: string }[] = [
  { value: "1h", label: "H1" },
  { value: "4h", label: "H4" },
  { value: "daily", label: "Daily" },
];

// Raisons (gourmand) : définies par l'utilisateur, comme les setups/niveaux.
export type Raison = {
  id: string;
  user_id: string;
  nom: string;
  created_at: string;
};

export type Compte = {
  id: string;
  user_id: string;
  nom: string;
  type: AccountType;
  capital_initial: number;
  devise: string;
  default_risk_pct: number;
  statut: AccountStatus;
  created_at: string;
};

export type Setup = {
  id: string;
  user_id: string;
  nom: string;
  description: string | null;
  timeframes: Timeframe[];
  archived: boolean;
  created_at: string;
};

export type Niveau = {
  id: string;
  user_id: string;
  nom: string;
  description: string | null;
  timeframes: Timeframe[];
  archived: boolean;
  created_at: string;
};

export type PartialExit = {
  price: number;
  pct: number;      // pourcentage clôturé (0-100)
  r_partial: number; // R gagné/perdu sur cette portion
};

export type Trade = {
  id: string;
  user_id: string;
  compte_id: string | null;
  date_entree: string;
  paire: string;
  direction: Direction;
  session: Session | null;
  emotion: Emotion | null;
  prix_entree: number | null;
  stop_loss: number | null;
  take_profit: number | null;
  statut: TradeStatus;
  risque_pct: number | null;
  taille_lots: number | null;
  resultat_r: number | null;
  resultat_usd: number | null;
  setup_id: string | null;        // 1er setup (compat) — source = setup_ids
  niveau_id: string | null;       // 1er niveau (compat) — source = niveau_ids
  setup_ids: string[];
  niveau_ids: string[];
  setup_timeframes: Timeframe[];
  niveau_timeframes: Timeframe[];
  respect_plan: boolean;
  sortie_prematuree: SortiePrematuree | null;
  gourmand: boolean;
  gourmand_resultat: GourmandResultat | null;
  gourmand_raison: string | null;
  crt: boolean;
  crt_tf: CrtTf | null;
  crt_tp_atteint: "oui" | "non" | null;
  commentaire: string | null;
  partial_exits: PartialExit[];
  created_at: string;
  updated_at: string;
};

export type TradeImage = {
  id: string;
  user_id: string;
  trade_id: string;
  kind: ImageKind;
  storage_path: string;
  created_at: string;
};

export type Paire = {
  id: string;
  user_id: string;
  symbole: string;
  created_at: string;
};

type CompteInsert = {
  id?: string;
  user_id: string;
  nom: string;
  type: AccountType;
  capital_initial?: number;
  devise?: string;
  default_risk_pct?: number;
  statut?: AccountStatus;
  created_at?: string;
};
type SetupInsert = {
  id?: string;
  user_id: string;
  nom: string;
  description?: string | null;
  timeframes?: Timeframe[];
  archived?: boolean;
  created_at?: string;
};
type NiveauInsert = SetupInsert;
type TradeInsert = {
  id?: string;
  user_id: string;
  compte_id?: string | null;
  date_entree: string;
  paire: string;
  direction: Direction;
  session?: Session | null;
  emotion?: Emotion | null;
  prix_entree?: number | null;
  stop_loss?: number | null;
  take_profit?: number | null;
  statut: TradeStatus;
  risque_pct?: number | null;
  taille_lots?: number | null;
  resultat_r?: number | null;
  resultat_usd?: number | null;
  setup_id?: string | null;
  niveau_id?: string | null;
  setup_ids?: string[];
  niveau_ids?: string[];
  setup_timeframes?: Timeframe[];
  niveau_timeframes?: Timeframe[];
  respect_plan?: boolean;
  sortie_prematuree?: SortiePrematuree | null;
  gourmand?: boolean;
  gourmand_resultat?: GourmandResultat | null;
  gourmand_raison?: string | null;
  crt?: boolean;
  crt_tf?: CrtTf | null;
  crt_tp_atteint?: "oui" | "non" | null;
  commentaire?: string | null;
  created_at?: string;
  updated_at?: string;
};
type TradeImageInsert = {
  id?: string;
  user_id: string;
  trade_id: string;
  kind: ImageKind;
  storage_path: string;
  created_at?: string;
};
type PaireInsert = {
  id?: string;
  user_id: string;
  symbole: string;
  created_at?: string;
};

export type Database = {
  __InternalSupabase: { PostgrestVersion: "12" };
  public: {
    Tables: {
      comptes:      { Row: Compte;     Insert: CompteInsert;     Update: Partial<CompteInsert>;     Relationships: [] };
      setups:       { Row: Setup;      Insert: SetupInsert;      Update: Partial<SetupInsert>;      Relationships: [] };
      niveaux:      { Row: Niveau;     Insert: NiveauInsert;     Update: Partial<NiveauInsert>;     Relationships: [] };
      trades:       { Row: Trade;      Insert: TradeInsert;      Update: Partial<TradeInsert>;      Relationships: [] };
      trade_images: { Row: TradeImage; Insert: TradeImageInsert; Update: Partial<TradeImageInsert>; Relationships: [] };
      paires:       { Row: Paire;      Insert: PaireInsert;      Update: Partial<PaireInsert>;      Relationships: [] };
    };
    Views: { [k: string]: never };
    Functions: { [k: string]: never };
    Enums: {
      account_type: AccountType;
      direction: Direction;
      session: Session;
      emotion: Emotion;
      trade_status: TradeStatus;
      image_kind: ImageKind;
    };
    CompositeTypes: { [k: string]: never };
  };
};
