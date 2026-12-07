import { Wedstrijd } from '../types';

export interface Uitslag {
  eigen: number;
  tegen: number;
  tekst: string;  // Thuisploeg voorop, bijv. "2 – 1"
}

/** De coach heeft het laatste kwart afgesloten met "Einde wedstrijd", of de wedstrijd afgerond. */
export function isAfgesloten(wedstrijd: Wedstrijd): boolean {
  const kwarten = wedstrijd.kwarten || [];
  return !!wedstrijd.afgerond || !!kwarten[kwarten.length - 1]?.klok?.beeindigd;
}

/** Datum als jjjj-mm-dd in de tijd van de telefoon zelf. */
export function naarDatum(moment: Date): string {
  const tweeCijfers = (n: number) => String(n).padStart(2, '0');
  return `${moment.getFullYear()}-${tweeCijfers(moment.getMonth() + 1)}-${tweeCijfers(moment.getDate())}`;
}

/** Gespeeld als de wedstrijd is afgesloten, en anders vanaf de dag erna. */
export function isGespeeld(wedstrijd: Wedstrijd, nu = new Date()): boolean {
  return isAfgesloten(wedstrijd) || wedstrijd.datum < naarDatum(nu);
}

/**
 * De stand van een wedstrijd, of null als die niet bekend is.
 * Zonder doelpunten is het pas 0 – 0 als het laatste kwart is afgesloten;
 * anders is er nog niet gespeeld of zijn de doelpunten niet bijgehouden.
 */
export function getUitslag(wedstrijd: Wedstrijd): Uitslag | null {
  const doelpunten = (wedstrijd.kwarten || []).flatMap(k => k.doelpunten || []);
  if (doelpunten.length === 0 && !isAfgesloten(wedstrijd)) return null;

  const eigen = doelpunten.filter(d => d.type === 'eigen').length;
  const tegen = doelpunten.length - eigen;
  return { eigen, tegen, tekst: wedstrijd.thuisUit === 'uit' ? `${tegen} – ${eigen}` : `${eigen} – ${tegen}` };
}
