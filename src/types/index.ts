export type VeldType = '6x6' | '8x8';
export type LeeftijdId = 'O8' | 'O9' | 'O10' | 'O11' | 'O12';
export type FormatieId = '6x6-vliegtuig' | '6x6-dobbelsteen' | '8x8' | '8x8-3-3-1';

export interface Speler {
  id: number;
  naam: string;
  type?: 'vast' | 'gast';
  team?: string;
}

export interface Wissel {
  id: number;
  positie: string;
  wisselSpelerId: string;
  minuut?: number;  // Moment van de wissel. Zonder minuut: halverwege, of alleen gepland als de klok is gebruikt
}

// ✅ GECORRIGEERDE Doelpunt
export interface Doelpunt {
  id: number;
  type: 'eigen' | 'tegenstander';  // Wie scoorde
  spelerId?: number;                // Speler die scoorde (optioneel)
}

export interface Klok {
  gestartOp: number | null;  // Tijdstip (ms) van de laatste start; null bij pauze
  verstrekenMs: number;      // Speeltijd van vóór de laatste start
  beeindigd?: boolean;       // De coach heeft het kwart afgesloten
}

export interface Kwart {
  nummer: number;
  opstelling: Record<string, string>;
  wissels: Wissel[];
  minuten: number;
  doelpunten?: Doelpunt[];
  themaBeoordelingen?: Record<string, 'goed' | 'beter' | null>;
  observaties?: string[];  // Id's uit KWART_OBSERVATIES en GEVOEL_BIJ_KWART
  aantekeningen?: string;
  regelCheckWarnings?: string[];  // Validator feedback (keeper-wissel, dubbele bank, etc)
  klok?: Klok;  // Aanwezig zodra het kwart met de klok is gestart
  variantFormatie?: FormatieId;  // Eigen formatie van dit kwart; anders geldt die van de wedstrijd
}

export interface Wedstrijd {
  id: number;
  datum: string;
  tijd?: string;  // Aanvang, uu:mm
  tegenstander: string;
  thuisUit: 'thuis' | 'uit';
  type?: 'competitie' | 'oefenwedstrijd';
  formatie: FormatieId;
  kwarten: Kwart[];
  afwezigeSpelers?: number[];
  notities?: string;
  themas?: string[];
  isAfgelast?: boolean;
  createdAt?: string;      // Firebase timestamp
  updatedAt?: string;      // Firebase timestamp
}

export interface Statistieken {
  doelpuntenMakers: Record<number, number>;      // { spelerId: aantal }
  speelminuten: Record<number, number>;          // { spelerId: minuten }
  keeperBeurten: Record<number, number>;         // { spelerId: aantal }
  teamStats: {
    won: number;
    lost: number;
    draw: number;
    doelsaldo: number;
  };
}

export const formaties: Record<FormatieId, string[]> = {
  '6x6-vliegtuig': ['Keeper', 'Achter', 'Links', 'Midden', 'Rechts', 'Voor'],
  '6x6-dobbelsteen': ['Keeper', 'Links achter', 'Rechts achter', 'Midden', 'Links voor', 'Rechts voor'],
  '8x8': ['Keeper', 'Links achter', 'Rechts achter', 'Links midden', 'Midden', 'Rechts midden', 'Links voor', 'Rechts voor'],
  '8x8-3-3-1': ['Keeper', 'Links achter', 'Centraal achter', 'Rechts achter', 'Links midden', 'Midden', 'Rechts midden', 'Spits']
};

export const WEDSTRIJD_THEMAS = {
  aanvallend: [
    { id: 'aanvallen', label: 'Aanvallen opbouwen', emoji: '🎯' },
    { id: 'afmaken', label: 'Kansen afmaken', emoji: '⚽' },
    { id: 'vrijlopen', label: 'Vrijlopen zonder bal', emoji: '🏃' },
    { id: 'touwtjes', label: 'Touwtjes maken', emoji: '🔗' }
  ],
  verdedigend: [
    { id: 'verdedigen', label: 'Verdedigen', emoji: '🛡️' },
    { id: 'drukzetten', label: 'Druk zetten', emoji: '⚡' },
    { id: 'compact', label: 'Compact blijven', emoji: '🧱' }
  ],
  algemeen: [
    { id: 'omschakelen', label: 'Snel omschakelen', emoji: '🔄' },
    { id: 'balbezit', label: 'Balbezit houden', emoji: '🎾' },
    { id: 'communicatie', label: 'Communicatie', emoji: '💬' },
    { id: 'positiespel', label: 'Positiespel', emoji: '📍' },
    { id: 'inzet', label: 'Inzet/Fighting spirit', emoji: '💪' }
  ]
};

export const ALLE_THEMAS = [
  ...WEDSTRIJD_THEMAS.aanvallend,
  ...WEDSTRIJD_THEMAS.verdedigend,
  ...WEDSTRIJD_THEMAS.algemeen
];

// Bewaard tussen de observaties van het kwart; hooguit één tegelijk
export const GEVOEL_BIJ_KWART = [
  { id: 'sterkkwart', label: 'Sterk', emoji: '😀' },
  { id: 'redelijkkwart', label: 'Redelijk', emoji: '😐' },
  { id: 'zwaarkwart', label: 'Zwaar', emoji: '🙁' }
];

// De id's staan in opgeslagen wedstrijden: labels mag je wijzigen, id's niet
export const KWART_OBSERVATIES: { id: string; label: string; soort: 'goed' | 'beter' }[] = [
  { id: 'goedeinzet', label: 'Goede inzet', soort: 'goed' },
  { id: 'goedsamenspel', label: 'Goed samengespeeld', soort: 'goed' },
  { id: 'goedvrijgelopen', label: 'Goed vrijgelopen', soort: 'goed' },
  { id: 'goedopgebouwd', label: 'Goed opgebouwd van achteruit', soort: 'goed' },
  { id: 'veelkansen', label: 'Veel kansen', soort: 'goed' },
  { id: 'goedverdedigd', label: 'Goed verdedigd', soort: 'goed' },
  { id: 'snelomgeschakeld', label: 'Snel omgeschakeld', soort: 'goed' },
  { id: 'goedgecoacht', label: 'Goed gecoacht onderling', soort: 'goed' },
  { id: 'inzetbeter', label: 'Inzet / concentratie', soort: 'beter' },
  { id: 'teveelalleen', label: 'Te veel alleen gespeeld', soort: 'beter' },
  { id: 'kluitje', label: 'Te veel op een kluitje', soort: 'beter' },
  { id: 'balverliesachterin', label: 'Snel balverlies achterin', soort: 'beter' },
  { id: 'weinigkansen', label: 'Weinig kansen', soort: 'beter' },
  { id: 'teveelruimte', label: 'Te veel ruimte weggegeven', soort: 'beter' },
  { id: 'traagomgeschakeld', label: 'Traag omgeschakeld', soort: 'beter' },
  { id: 'testil', label: 'Te stil in het veld', soort: 'beter' }
];

// ============================================
// COACH INVITES (v3.1)
// ============================================

export interface CoachInvite {
  inviteId: string;
  teamId: string;
  email: string;
  invitedBy: string;
  createdAt: string;
  expiresAt: string;          // 7 days from createdAt
  status: 'pending' | 'accepted' | 'rejected';
  teamNaam: string;           // For display in accept flow
  clubNaam: string;           // For display in accept flow
}
