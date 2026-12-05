import { Doelpunt, Wedstrijd } from '../types';
import { getWedstrijdminuut } from './klok';
import { isGespeeld } from './uitslag';

export type VerloopMoment =
  | { soort: 'start' }
  | { soort: 'kwart'; nummer: number }
  | { soort: 'einde' }
  | {
      soort: 'doelpunt';
      doelpunt: Doelpunt;
      minuut?: number;  // Minuut in de hele wedstrijd
      thuis: boolean;   // Gescoord door de thuisploeg
      stand: string;    // Stand na dit doelpunt, thuisploeg voorop
    };

/**
 * De momenten van de wedstrijd op volgorde, van aftrap tot einde.
 * Alleen kwarten die begonnen zijn (klok gestart of doelpunt genoteerd) tellen mee,
 * of alle kwarten als de wedstrijd gespeeld is. Leeg als er nog niets is gebeurd.
 */
export function getVerloop(wedstrijd: Wedstrijd): VerloopMoment[] {
  const isThuis = wedstrijd.thuisUit !== 'uit';
  const kwarten = wedstrijd.kwarten || [];
  const gespeeld = isGespeeld(wedstrijd);
  const laatsteKwart = gespeeld
    ? kwarten.length - 1
    : kwarten.reduce((laatste, k, i) => (k.klok || k.doelpunten?.length ? i : laatste), -1);
  if (laatsteKwart < 0) return [];

  const momenten: VerloopMoment[] = [{ soort: 'start' }];
  let eigen = 0;
  let tegen = 0;
  kwarten.slice(0, laatsteKwart + 1).forEach((kwart, i) => {
    if (i > 0) momenten.push({ soort: 'kwart', nummer: kwart.nummer });
    (kwart.doelpunten || []).forEach(d => {
      if (d.type === 'eigen') eigen++;
      else tegen++;
      momenten.push({
        soort: 'doelpunt',
        doelpunt: d,
        minuut: d.minuut ? getWedstrijdminuut(wedstrijd, i, d.minuut) : undefined,
        thuis: (d.type === 'eigen') === isThuis,
        stand: isThuis ? `${eigen}-${tegen}` : `${tegen}-${eigen}`
      });
    });
  });
  if (gespeeld) momenten.push({ soort: 'einde' });
  return momenten;
}
