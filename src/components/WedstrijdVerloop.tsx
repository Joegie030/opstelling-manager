import { Doelpunt, Speler, Wedstrijd } from '../types';
import { isGespeeld } from '../utils/uitslag';
import { getWedstrijdminuut } from '../utils/klok';

type Regel =
  | { soort: 'markering'; tekst: string }
  | { soort: 'doelpunt'; links: boolean; naam: string; minuut?: number; stand: string };

/**
 * Het verloop van de wedstrijd als tijdlijn, zoals op tv: de start onderaan,
 * het laatste moment bovenaan. De thuisploeg staat links, de uitploeg rechts.
 */
export default function WedstrijdVerloop({
  wedstrijd,
  teamNaam,
  spelers
}: {
  wedstrijd: Wedstrijd;
  teamNaam: string;
  spelers: Speler[];
}) {
  const isThuis = wedstrijd.thuisUit !== 'uit';
  const kwarten = wedstrijd.kwarten || [];
  const gespeeld = isGespeeld(wedstrijd);

  // Alleen kwarten tonen die begonnen zijn (klok gestart of doelpunt genoteerd), of alles als de wedstrijd voorbij is
  const laatsteKwart = gespeeld
    ? kwarten.length - 1
    : kwarten.reduce((laatste, k, i) => (k.klok || k.doelpunten?.length ? i : laatste), -1);

  if (laatsteKwart < 0) {
    return <p className="text-sm text-gray-500 text-center">De wedstrijd is nog niet begonnen.</p>;
  }

  const omschrijf = (d: Doelpunt) =>
    d.type === 'tegenstander'
      ? ''
      : spelers.find(s => s.id === d.spelerId)?.naam ?? teamNaam;

  const regels: Regel[] = [{ soort: 'markering', tekst: 'Start wedstrijd' }];
  let eigen = 0;
  let tegen = 0;
  kwarten.slice(0, laatsteKwart + 1).forEach((kwart, i) => {
    if (i > 0) regels.push({ soort: 'markering', tekst: `Kwart ${kwart.nummer}` });
    (kwart.doelpunten || []).forEach(d => {
      if (d.type === 'eigen') eigen++;
      else tegen++;
      regels.push({
        soort: 'doelpunt',
        links: (d.type === 'eigen') === isThuis,
        naam: omschrijf(d),
        minuut: d.minuut ? getWedstrijdminuut(wedstrijd, i, d.minuut) : undefined,
        stand: isThuis ? `${eigen}-${tegen}` : `${tegen}-${eigen}`
      });
    });
  });
  if (gespeeld) regels.push({ soort: 'markering', tekst: 'Einde wedstrijd' });

  return (
    <div className="bg-white rounded p-3">
      <div className="grid grid-cols-2 text-xs font-bold text-gray-600 mb-2">
        <span className="truncate">{isThuis ? teamNaam : wedstrijd.tegenstander || 'Tegenstander'}</span>
        <span className="truncate text-right">{isThuis ? wedstrijd.tegenstander || 'Tegenstander' : teamNaam}</span>
      </div>
      <div className="relative">
        {/* Middenlijn */}
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-gray-300 -translate-x-1/2" aria-hidden />
        <ol className="relative flex flex-col-reverse gap-2">
          {regels.map((r, idx) =>
            r.soort === 'markering' ? (
              <li key={idx} className="flex justify-center">
                <span className="bg-gray-700 text-white text-xs font-semibold rounded-full px-3 py-0.5 whitespace-nowrap">
                  {r.tekst}
                </span>
              </li>
            ) : (
              <li key={idx} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
                {r.links ? <GoalTekst {...r} uitlijning="text-right" /> : <span />}
                <span className="relative bg-white border border-gray-300 rounded px-1.5 text-xs font-bold text-gray-800 whitespace-nowrap">
                  {r.stand}
                </span>
                {r.links ? <span /> : <GoalTekst {...r} uitlijning="text-left" />}
              </li>
            )
          )}
        </ol>
      </div>
    </div>
  );
}

function GoalTekst({ naam, minuut, uitlijning }: { naam: string; minuut?: number; uitlijning: string }) {
  return (
    <span className={`min-w-0 break-words ${uitlijning}`}>
      ⚽{naam && <span className="font-semibold"> {naam}</span>}
      {minuut ? <span className="text-gray-500"> {minuut}'</span> : null}
    </span>
  );
}
