import { Kwart, Wissel } from '../types';
import { plaatsSpeler } from './keeper';
import { getWisselMinuut } from './speeltijd';

/** Een aaneengesloten stuk van een kwart waarin een speler op één positie staat. */
export interface Periode {
  spelerId: string;
  positie: string;
  van: number;
  tot: number;
  isInvaller: boolean;
}

export interface GedaneWissel {
  wissel: Wissel;
  minuut: number;
  eruitId: string;
  ruil?: boolean;  // De inkomende speler stond al in het veld: alleen van plek gewisseld
}

/**
 * Speelt een kwart na: de beginopstelling met daarna alle wissels op volgorde van tijd.
 *
 * Een wissel zonder minuut telt als halverwege. Is de klok gebruikt, dan is zo'n wissel
 * alleen gepland en telt hij pas mee als hij echt is gedaan.
 * Staat de speler die inkomt al in het veld, dan ruilen de twee van plek.
 */
export function speelKwart(kwart: Kwart): {
  veld: Record<string, string>;
  periodes: Periode[];
  gedaan: GedaneWissel[];
  gepland: Wissel[];
} {
  const basis = new Set(Object.values(kwart.opstelling));
  const compleet = (kwart.wissels || []).filter(w => w.positie && w.wisselSpelerId);
  const isGepland = (w: Wissel) => w.minuut === undefined && !!kwart.klok;

  const opVolgorde = compleet
    .filter(w => !isGepland(w))
    .map(wissel => ({
      wissel,
      minuut: Math.min(Math.max(wissel.minuut ?? getWisselMinuut(kwart), 0), kwart.minuten)
    }))
    .sort((a, b) => a.minuut - b.minuut);

  let veld = { ...kwart.opstelling };
  const sinds: Record<string, number> = {};
  const periodes: Periode[] = [];
  const sluitAf = (positie: string, tot: number) => {
    const spelerId = veld[positie];
    const van = sinds[positie] ?? 0;
    if (spelerId && tot > van) {
      periodes.push({ spelerId, positie, van, tot, isInvaller: !basis.has(spelerId) });
    }
  };

  const gedaan = opVolgorde.map(({ wissel, minuut }) => {
    const { positie, wisselSpelerId } = wissel;
    const eruitId = veld[positie] || '';
    if (eruitId === wisselSpelerId) return { wissel, minuut, eruitId: '' };
    const ruil = Object.values(veld).includes(wisselSpelerId);

    const nieuw = plaatsSpeler(veld, positie, wisselSpelerId);
    Object.keys(nieuw).forEach(p => {
      if ((nieuw[p] || '') === (veld[p] || '')) return;
      sluitAf(p, minuut);
      sinds[p] = minuut;
    });
    veld = nieuw;
    return { wissel, minuut, eruitId, ruil };
  });
  Object.keys(veld).forEach(p => sluitAf(p, kwart.minuten));

  return { veld, periodes, gedaan, gepland: compleet.filter(isGepland) };
}

/** Gespeelde minuten per speler in dit kwart, tot aan een bepaalde minuut. */
export function getGespeeldeMinuten(kwart: Kwart, totMinuut = kwart.minuten): Record<string, number> {
  const minuten: Record<string, number> = {};
  speelKwart(kwart).periodes.forEach(p => {
    const duur = Math.min(p.tot, totMinuut) - p.van;
    if (duur > 0) minuten[p.spelerId] = (minuten[p.spelerId] || 0) + duur;
  });
  return minuten;
}

/** Elke combinatie van speler en positie in dit kwart, één keer. */
export function getGespeeldePosities(kwart: Kwart): { spelerId: string; positie: string }[] {
  const uniek = new Map(speelKwart(kwart).periodes.map(p => [`${p.spelerId}/${p.positie}`, p]));
  return [...uniek.values()].map(({ spelerId, positie }) => ({ spelerId, positie }));
}

/** Iedereen die in dit kwart op doel stond. */
export function getKeepers(kwart: Kwart): string[] {
  return getGespeeldePosities(kwart).filter(p => p.positie === 'Keeper').map(p => p.spelerId);
}

const zonderPlan = (wissels: Wissel[] | undefined, spelerId: string) =>
  (wissels || []).filter(w => w.minuut !== undefined || w.wisselSpelerId !== spelerId);

const nieuwId = (kwart: Kwart) => Math.max(...(kwart.wissels || []).map(w => w.id), 0) + 1;

/** Pas de beginopstelling aan. Een geplande invalbeurt van deze speler vervalt. */
export function zetInBeginopstelling(kwart: Kwart, positie: string, spelerId: string): Kwart {
  return {
    ...kwart,
    opstelling: plaatsSpeler(kwart.opstelling, positie, spelerId),
    wissels: zonderPlan(kwart.wissels, spelerId)
  };
}

/** Leg een wissel vast die nu gebeurt. Hij komt altijd na de wissels die er al zijn. */
export function wisselNu(kwart: Kwart, positie: string, spelerId: string, minuut: number): Kwart {
  const laatste = Math.max(...(kwart.wissels || []).map(w => w.minuut ?? 0), 0);
  return {
    ...kwart,
    wissels: [
      ...zonderPlan(kwart.wissels, spelerId),
      { id: nieuwId(kwart), positie, wisselSpelerId: spelerId, minuut: Math.max(minuut, laatste) }
    ]
  };
}

/** Een wissel halverwege het kwart. Is de klok gebruikt, dan krijgt hij meteen een vaste minuut. */
export function wisselHalverwege(kwart: Kwart, positie: string, spelerId: string): Kwart {
  const wissel: Wissel = { id: nieuwId(kwart), positie, wisselSpelerId: spelerId };
  if (kwart.klok) wissel.minuut = getWisselMinuut(kwart);
  return {
    ...kwart,
    wissels: [
      ...zonderPlan(kwart.wissels, spelerId).filter(w => w.minuut !== undefined || w.positie !== positie),
      wissel
    ]
  };
}
