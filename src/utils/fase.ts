import { Wedstrijd } from '../types';
import { isAfgesloten } from './uitslag';
import { beeindigKwart } from './klok';

export type WedstrijdFase = 'voorbereiding' | 'live' | 'rust' | 'afgelopen';

/** Het kwart dat bezig is of hierna komt. */
export function getActiefKwart(wedstrijd: Wedstrijd): number {
  const kwarten = wedstrijd.kwarten || [];
  const laatste = kwarten.map(k => !!k.klok).lastIndexOf(true);
  const volgende = kwarten[laatste]?.klok?.beeindigd ? laatste + 1 : laatste;
  return Math.min(Math.max(volgende, 0), kwarten.length - 1);
}

/**
 * De fase van de wedstrijd, afgeleid uit de klok:
 * nog geen klok → voorbereiding, een kwart loopt → live,
 * kwart afgesloten en het volgende nog niet gestart → rust, laatste kwart afgesloten → afgelopen.
 */
export function getWedstrijdFase(wedstrijd: Wedstrijd): WedstrijdFase {
  if (isAfgesloten(wedstrijd)) return 'afgelopen';
  const kwarten = wedstrijd.kwarten || [];
  if (!kwarten.some(k => k.klok)) return 'voorbereiding';
  const actief = kwarten[getActiefKwart(wedstrijd)];
  return actief.klok && !actief.klok.beeindigd ? 'live' : 'rust';
}

/** Sluit de wedstrijd af, ook halverwege of zonder klok. Een lopend kwart wordt beëindigd. */
export function rondWedstrijdAf(wedstrijd: Wedstrijd, nu: number): Wedstrijd {
  const index = getActiefKwart(wedstrijd);
  const kwart = wedstrijd.kwarten[index];
  const metKlok = kwart?.klok && !kwart.klok.beeindigd ? beeindigKwart(wedstrijd, index, nu) : wedstrijd;
  return { ...metKlok, afgerond: true };
}

/** Zet false in plaats van het veld weg te halen: Firestore slaat op met merge, dan blijft een weggehaald veld staan. */
export function heropenWedstrijd(wedstrijd: Wedstrijd): Wedstrijd {
  return { ...wedstrijd, afgerond: false };
}
