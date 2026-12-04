import { EVALUATIE_PUNTEN, GEVOEL_BIJ_KWART, Wedstrijd } from '../types';

// Binnen een groep kan er maar één aan staan
const GROEPEN = [GEVOEL_BIJ_KWART.map(g => g.id), ...EVALUATIE_PUNTEN.map(p => [p.goed, p.beter])];

/** Zet een observatie aan of uit; de andere keuzes uit dezelfde groep gaan uit. */
export function wisselObservatie(huidige: string[], id: string): string[] {
  const groep = GROEPEN.find(g => g.includes(id)) ?? [id];
  const overige = huidige.filter(o => !groep.includes(o));
  return huidige.includes(id) ? overige : [...overige, id];
}

/** Per beoordeeld punt in hoeveel kwarten het goed ging of beter kon; wat het vaakst beter kan staat bovenaan. */
export function telEvaluatie(wedstrijden: Wedstrijd[]) {
  const kwarten = wedstrijden.flatMap(w => w.kwarten);
  const tel = (id: string) => kwarten.filter(k => k.observaties?.includes(id)).length;
  return EVALUATIE_PUNTEN.map(p => ({ label: p.label, goed: tel(p.goed), beter: tel(p.beter) }))
    .filter(p => p.goed + p.beter > 0)
    .sort((a, b) => b.beter - a.beter || a.goed - b.goed);
}
