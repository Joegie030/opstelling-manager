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
      bijStart?: boolean;  // Gewisseld tussen twee kwarten
    }
  | { soort: 'keeper'; spelerId: string };  // Nieuwe keeper bij de start van een kwart

/**
 * Wie er tussen twee kwarten in en uit gaat: het veld aan het eind van het vorige kwart
 * tegenover de beginopstelling van het nieuwe. Wie nieuw op een plek staat, komt in voor
 * wie daar stond (als die eruit gaat); de rest op volgorde. Alleen van plek ruilen telt niet.
 */
export function getKwartWissels(was: Record<string, string>, wordt: Record<string, string>): { erinId: string; eruitId: string }[] {
  const waren = new Set(Object.values(was).filter(Boolean));
  const worden = new Set(Object.values(wordt).filter(Boolean));
  const erin = Object.entries(wordt).filter(([, id]) => id && !waren.has(id));
  const eruit = new Set([...waren].filter(id => !worden.has(id)));

  const paren: { erinId: string; eruitId: string }[] = [];
  const zonderPlek: string[] = [];
  erin.forEach(([positie, erinId]) => {
    const vorige = was[positie];
    if (vorige && eruit.has(vorige)) {
      paren.push({ erinId, eruitId: vorige });
      eruit.delete(vorige);
    } else {
      zonderPlek.push(erinId);
    }
  });
  const overig = [...eruit];
  zonderPlek.forEach((erinId, i) => paren.push({ erinId, eruitId: overig[i] ?? '' }));
  return paren;
}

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
    if (i > 0) {
      momenten.push({ soort: 'kwart', nummer: kwart.nummer });
      const was = speelKwart(kwarten[i - 1]).veld;
      getKwartWissels(was, kwart.opstelling).forEach(w => momenten.push({ soort: 'wissel', ...w, bijStart: true }));
      const keeper = kwart.opstelling.Keeper;
      if (keeper && keeper !== was.Keeper) momenten.push({ soort: 'keeper', spelerId: keeper });
    }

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
