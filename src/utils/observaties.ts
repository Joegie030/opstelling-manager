import { GEVOEL_BIJ_KWART, KWART_OBSERVATIES, Wedstrijd } from '../types';

/** Zet een observatie aan of uit. Van "Hoe ging het?" kan er maar één aan staan. */
export function wisselObservatie(huidige: string[], id: string): string[] {
  if (huidige.includes(id)) return huidige.filter(o => o !== id);
  const isGevoel = GEVOEL_BIJ_KWART.some(g => g.id === id);
  return [...(isGevoel ? huidige.filter(o => !GEVOEL_BIJ_KWART.some(g => g.id === o)) : huidige), id];
}

/** In hoeveel kwarten elke observatie is aangetikt, vaakst eerst. */
export function telObservaties(wedstrijden: Wedstrijd[], soort: 'goed' | 'beter') {
  const kwarten = wedstrijden.flatMap(w => w.kwarten);
  return KWART_OBSERVATIES.filter(o => o.soort === soort)
    .map(o => ({ ...o, aantal: kwarten.filter(k => k.observaties?.includes(o.id)).length }))
    .filter(o => o.aantal > 0)
    .sort((a, b) => b.aantal - a.aantal);
}
