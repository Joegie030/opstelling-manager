import { ALLE_THEMAS, Doelpunt, GEVOEL_BIJ_KWART, Speler, Wedstrijd } from '../types';
import { formatDag } from './formatters';
import { getUitslag, isGespeeld } from './uitslag';
import { telEvaluatie } from './observaties';
import { speelKwart } from './wissels';
import { getWedstrijdminuut } from './klok';
import { getVerloop, VerloopMoment } from './verloop';

export type DeelOnderdeel = 'verloop' | 'wissels' | 'doelpunten' | 'kwarten' | 'terugblik' | 'themas' | 'speeltijd' | 'opmerkingen';

export const DEEL_ONDERDELEN: { id: DeelOnderdeel; label: string; standaard: boolean }[] = [
  { id: 'verloop', label: 'Wedstrijdverloop', standaard: true },
  { id: 'wissels', label: 'Wissels in het verloop', standaard: true },
  { id: 'doelpunten', label: 'Doelpuntenmakers', standaard: false },
  { id: 'kwarten', label: 'Stand en gevoel per kwart', standaard: false },
  { id: 'terugblik', label: 'Terugblik (goed / kan beter)', standaard: true },
  { id: 'themas', label: "Thema's", standaard: false },
  { id: 'speeltijd', label: 'Speeltijd per speler', standaard: false },
  { id: 'opmerkingen', label: 'Opmerkingen', standaard: false }
];

const naamVan = (spelers: Speler[], id?: number) => spelers.find(s => s.id === id)?.naam ?? 'Onbekend';

const assistTekst = (spelers: Speler[], doelpunt: Doelpunt) =>
  doelpunt.assistId ? ` (assist ${naamVan(spelers, doelpunt.assistId)})` : '';

/** Kort bericht voor WhatsApp direct na een doelpunt, met de stand op dat moment. */
export function maakDoelpuntTekst(wedstrijd: Wedstrijd, teamNaam: string, spelers: Speler[], doelpunt: Doelpunt): string {
  const tegenstander = wedstrijd.tegenstander || 'Tegenstander';
  const [thuis, uit] = wedstrijd.thuisUit === 'uit' ? [tegenstander, teamNaam] : [teamNaam, tegenstander];
  const moment = getVerloop(wedstrijd).find(m => m.soort === 'doelpunt' && m.doelpunt.id === doelpunt.id);
  const stand = moment?.soort === 'doelpunt' ? moment.stand : getUitslag(wedstrijd)?.tekst.replace(' – ', '-') ?? '';
  const minuut = moment?.soort === 'doelpunt' && moment.minuut ? `${moment.minuut}' ` : '';
  const wie =
    doelpunt.type === 'eigen'
      ? `⚽ ${minuut}${doelpunt.spelerId ? naamVan(spelers, doelpunt.spelerId) : teamNaam}${assistTekst(spelers, doelpunt)}`
      : `🥅 ${minuut}${tegenstander}`;
  return [`${doelpunt.type === 'eigen' ? '🎉 *GOAL!*' : 'Tegendoelpunt'}`, `${thuis} – ${uit}: *${stand}*`, wie].join('\n');
}

/** Kwart-stand met de thuisploeg voorop, net als de uitslag. */
const stand = (wedstrijd: Wedstrijd, eigen: number, tegen: number) =>
  wedstrijd.thuisUit === 'uit' ? `${tegen}-${eigen}` : `${eigen}-${tegen}`;

/**
 * De wedstrijdsamenvatting als platte tekst voor WhatsApp.
 * *Sterretjes* maken tekst vet in WhatsApp. Aantekeningen per kwart blijven
 * buiten de tekst: die zijn voor de coach zelf.
 */
export function maakDeelTekst(
  wedstrijd: Wedstrijd,
  teamNaam: string,
  spelers: Speler[],
  onderdelen: DeelOnderdeel[]
): string {
  const aan = (o: DeelOnderdeel) => onderdelen.includes(o);
  const regels: string[] = [];
  const blok = (titel: string, inhoud: string[]) => {
    if (inhoud.length > 0) regels.push('', `*${titel}*`, ...inhoud);
  };

  // Kop: wie tegen wie en de uitslag
  const tegenstander = wedstrijd.tegenstander || 'Tegenstander';
  const [thuis, uit] = wedstrijd.thuisUit === 'uit' ? [tegenstander, teamNaam] : [teamNaam, tegenstander];
  const uitslag = getUitslag(wedstrijd);
  // Uitslag op een eigen regel: teamnamen bevatten vaak zelf cijfers (bijv. "JO11-3")
  regels.push(`⚽ *${thuis} – ${uit}*`);

  const datum = formatDag(wedstrijd.datum) || wedstrijd.datum;
  const resultaat = !uitslag
    ? 'Nog geen uitslag'
    : !isGespeeld(wedstrijd)
      ? 'Tussenstand'
      : uitslag.eigen > uitslag.tegen
        ? 'Gewonnen 🎉'
        : uitslag.eigen < uitslag.tegen
          ? 'Verloren'
          : 'Gelijkspel';
  regels.push(uitslag ? `🏆 *${uitslag.tekst.replace(' – ', '-')}* · ${resultaat}` : `⏳ ${resultaat}`);
  regels.push(`📅 ${datum}${wedstrijd.tijd ? ` · ${wedstrijd.tijd}` : ''}`);
  // Afgelast: alleen dat melden, verder valt er niets te delen
  if (wedstrijd.isAfgelast) return [regels[0], '🚫 *Afgelast*', regels[regels.length - 1]].join('\n');

  if (aan('verloop')) {
    const tegenstanderNaam = wedstrijd.tegenstander || 'Tegenstander';
    const momenten = getVerloop(wedstrijd).filter(m => m.soort !== 'wissel' || aan('wissels'));
    // Zonder doelpunten of wissels valt er niets te vertellen
    const regelVoor = (m: VerloopMoment): string => {
      switch (m.soort) {
        case 'start':
          return '▶️ Aftrap';
        case 'kwart':
          return `⏱️ _Kwart ${m.nummer}_`;
        case 'einde':
          return `🏁 Eindstand ${uitslag?.tekst.replace(' – ', '-') ?? ''}`;
        case 'wissel':
          return `🔄 ${m.minuut ? `${m.minuut}' ` : ''}${wisselTekst(m)}`;
        case 'keeper':
          return `🧤 Keeper: ${naamVan(spelers, Number(m.spelerId))}`;
        case 'doelpunt': {
          const minuut = m.minuut ? `${m.minuut}' ` : '';
          return m.doelpunt.type === 'eigen'
            ? `⚽ ${minuut}*${m.stand}* ${naamVan(spelers, m.doelpunt.spelerId)}${assistTekst(spelers, m.doelpunt)}`
            : `🥅 ${minuut}*${m.stand}* ${tegenstanderNaam}`;
        }
      }
    };
    const wisselTekst = (m: { erinId: string; eruitId: string }) =>
      m.eruitId
        ? `${naamVan(spelers, Number(m.erinId))} voor ${naamVan(spelers, Number(m.eruitId))}`
        : `${naamVan(spelers, Number(m.erinId))} erin`;

    // Zonder doelpunten of wissels valt er niets te vertellen
    if (momenten.some(m => m.soort === 'doelpunt' || m.soort === 'wissel')) {
      const verloop: string[] = [];
      momenten.forEach((m, idx) => {
        const vorige = momenten[idx - 1];
        // Wissels op hetzelfde moment samen op één regel
        if (m.soort === 'wissel' && vorige?.soort === 'wissel' && vorige.minuut === m.minuut && !!vorige.bijStart === !!m.bijStart) {
          verloop[verloop.length - 1] += `, ${wisselTekst(m)}`;
        } else {
          verloop.push(regelVoor(m));
        }
      });
      blok('Verloop', verloop);
    }
  }

  if (aan('doelpunten')) {
    const tellers = new Map<string, number>();
    wedstrijd.kwarten.flatMap(k => k.doelpunten || [])
      .filter(d => d.type === 'eigen')
      .forEach(d => {
        const naam = d.spelerId ? naamVan(spelers, d.spelerId) : 'Onbekend';
        tellers.set(naam, (tellers.get(naam) ?? 0) + 1);
      });
    blok(
      'Doelpunten',
      [...tellers.entries()].sort((a, b) => b[1] - a[1]).map(([naam, n]) => `⚽ ${naam}${n > 1 ? ` (${n}x)` : ''}`)
    );
  }

  if (aan('kwarten')) {
    blok(
      'Per kwart',
      wedstrijd.kwarten.map((kwart, idx) => {
        const doelpunten = kwart.doelpunten || [];
        const eigen = doelpunten.filter(d => d.type === 'eigen');
        const gevoel = GEVOEL_BIJ_KWART.find(g => kwart.observaties?.includes(g.id));
        const makers = eigen.map(d => naamVan(spelers, d.spelerId) + (d.minuut ? ` ${getWedstrijdminuut(wedstrijd, idx, d.minuut)}'` : ''));
        return [
          `Kwart ${kwart.nummer}: ${stand(wedstrijd, eigen.length, doelpunten.length - eigen.length)}`,
          gevoel && `${gevoel.emoji} ${gevoel.label}`,
          makers.length > 0 && `(${makers.join(', ')})`
        ].filter(Boolean).join(' ');
      })
    );
  }

  if (aan('terugblik')) {
    const punten = telEvaluatie([wedstrijd]);
    const goed = punten.filter(p => p.goed > p.beter).map(p => p.label);
    const beter = punten.filter(p => p.beter > p.goed).map(p => p.label);
    blok('Terugblik', [
      ...(goed.length > 0 ? [`👍 Ging goed: ${goed.join(', ')}`] : []),
      ...(beter.length > 0 ? [`🔧 Kan beter: ${beter.join(', ')}`] : [])
    ]);
  }

  if (aan('themas')) {
    blok(
      "Thema's",
      (wedstrijd.themas || []).flatMap(themaId => {
        const thema = ALLE_THEMAS.find(t => t.id === themaId);
        const beoordelingen = wedstrijd.kwarten.map(k => k.themaBeoordelingen?.[themaId]).filter(Boolean);
        if (!thema || beoordelingen.length === 0) return [];
        const goed = beoordelingen.filter(b => b === 'goed').length;
        return [`${thema.emoji} ${thema.label}: ${goed}/${beoordelingen.length} kwarten goed`];
      })
    );
  }

  if (aan('speeltijd')) {
    const minuten = new Map<number, number>();
    wedstrijd.kwarten.forEach(kwart =>
      speelKwart(kwart).periodes.forEach(({ spelerId, van, tot }) =>
        minuten.set(Number(spelerId), (minuten.get(Number(spelerId)) ?? 0) + tot - van)
      )
    );
    blok(
      'Speeltijd',
      [...minuten.entries()]
        .filter(([id, min]) => min > 0 && spelers.some(s => s.id === id))
        .sort((a, b) => b[1] - a[1])
        .map(([id, min]) => `${naamVan(spelers, id)}: ${Math.round(min)} min`)
    );
  }

  if (aan('opmerkingen') && wedstrijd.notities?.trim()) {
    blok('Opmerkingen', [wedstrijd.notities.trim()]);
  }

  return regels.join('\n');
}
