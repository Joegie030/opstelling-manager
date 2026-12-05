import { Doelpunt, Wedstrijd } from '../types';
import { getWedstrijdminuut } from './klok';
import { isGespeeld } from './uitslag';
import { speelKwart } from './wissels';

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
    }
  | {
      soort: 'wissel';
      minuut?: number;  // Minuut in de hele wedstrijd; alleen als de wissel met de klok is gedaan
      erinId: string;
      eruitId: string;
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

    // Doelpunten en wissels op volgorde van tijd (in minuten sinds de start van het kwart).
    // Een doelpunt zonder minuut houdt de tijd van het doelpunt ervoor, zodat de volgorde van invoer blijft.
    let vorige = 0;
    const doelpunten = (kwart.doelpunten || []).map(doelpunt => {
      vorige = doelpunt.minuut ? doelpunt.minuut - 0.5 : vorige;
      return { tijd: vorige, doelpunt };
    });
    const wissels = speelKwart(kwart).gedaan
      .filter(w => w.eruitId && !w.ruil)
      .map(w => ({ tijd: w.minuut, w }));
    const opVolgorde = [...doelpunten, ...wissels].sort((a, b) => a.tijd - b.tijd);

    opVolgorde.forEach(item => {
      if ('w' in item) {
        const { wissel, eruitId } = item.w;
        momenten.push({
          soort: 'wissel',
          minuut: wissel.minuut !== undefined ? getWedstrijdminuut(wedstrijd, i, wissel.minuut + 1) : undefined,
          erinId: wissel.wisselSpelerId,
          eruitId
        });
        return;
      }
      const d = item.doelpunt;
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
