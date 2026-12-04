import { FormatieId, formaties, Kwart, VeldType, Wedstrijd } from '../types';

const ALLE_FORMATIES = Object.keys(formaties) as FormatieId[];

/** Oude wedstrijden kunnen nog '6x6' als formatie hebben. */
export function normaliseerFormatie(formatie: string): FormatieId {
  return formatie in formaties ? (formatie as FormatieId) : '6x6-vliegtuig';
}

export function getVeldType(formatie: FormatieId): VeldType {
  return formatie.startsWith('8x8') ? '8x8' : '6x6';
}

export function getFormatiesVoorVeld(veld: VeldType): FormatieId[] {
  return ALLE_FORMATIES.filter(f => getVeldType(f) === veld);
}

/** Formaties in volgorde van keuze: eerst die van het standaardveld van het team. */
export function verdeelFormaties(standaardVeld: VeldType | null): { eerst: FormatieId[]; overig: FormatieId[] } {
  if (!standaardVeld) return { eerst: ALLE_FORMATIES, overig: [] };
  return {
    eerst: getFormatiesVoorVeld(standaardVeld),
    overig: ALLE_FORMATIES.filter(f => getVeldType(f) !== standaardVeld)
  };
}

/** De formatie van een kwart: de eigen keuze van dat kwart, of anders die van de wedstrijd. */
export function getKwartFormatie(wedstrijd: Wedstrijd, kwart: Kwart): FormatieId {
  return normaliseerFormatie(kwart.variantFormatie || wedstrijd.formatie);
}

// Waar spelers heen gaan bij een andere formatie. Posities die niet genoemd worden, blijven gelijk.
// Elke positie heeft precies één bestemming, dus terugwisselen herstelt de opstelling.
const OMZETTINGEN: { van: FormatieId; naar: FormatieId; posities: Record<string, string> }[] = [
  {
    van: '6x6-vliegtuig',
    naar: '6x6-dobbelsteen',
    posities: {
      'Achter': 'Links achter',
      'Midden': 'Rechts achter',
      'Links': 'Links voor',
      'Rechts': 'Rechts voor',
      'Voor': 'Midden'
    }
  },
  {
    van: '8x8',
    naar: '8x8-3-3-1',
    posities: {
      'Links voor': 'Spits',
      'Rechts voor': 'Centraal achter'
    }
  }
];

function getOmzetting(van: FormatieId, naar: FormatieId): Record<string, string> | null {
  const heen = OMZETTINGEN.find(o => o.van === van && o.naar === naar);
  if (heen) return heen.posities;
  const terug = OMZETTINGEN.find(o => o.van === naar && o.naar === van);
  if (terug) return Object.fromEntries(Object.entries(terug.posities).map(([a, b]) => [b, a]));
  return null;
}

/** Wijzig de formatie van één kwart. Spelers en wissels schuiven mee naar hun nieuwe positie. */
export function wijzigKwartFormatie(wedstrijd: Wedstrijd, kwart: Kwart, naar: FormatieId): Kwart {
  const omzetting = getOmzetting(getKwartFormatie(wedstrijd, kwart), naar);
  if (!omzetting) return kwart;

  const nieuwePositie = (positie: string) => omzetting[positie] || positie;
  const opstelling = Object.fromEntries(formaties[naar].map(positie => [positie, '']));
  Object.entries(kwart.opstelling).forEach(([positie, spelerId]) => {
    if (spelerId && nieuwePositie(positie) in opstelling) opstelling[nieuwePositie(positie)] = spelerId;
  });

  return {
    ...kwart,
    variantFormatie: naar,
    opstelling,
    wissels: (kwart.wissels || []).map(w => ({ ...w, positie: nieuwePositie(w.positie) }))
  };
}
