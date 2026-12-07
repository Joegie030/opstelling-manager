import { Speler, Wedstrijd } from '../types';
import { getVerloop } from '../utils/verloop';

type Regel =
  | { soort: 'markering'; tekst: string }
  | { soort: 'doelpunt'; links: boolean; naam: string; assist?: string; minuut?: number; stand: string }
  | { soort: 'wissel'; links: boolean; erin: string; eruit: string; minuut?: number }
  | { soort: 'keeper'; links: boolean; naam: string };

const MARKERINGEN = { start: 'Start wedstrijd', einde: 'Einde wedstrijd' };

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
  const momenten = getVerloop(wedstrijd);

  if (momenten.length === 0) {
    return <p className="text-sm text-gray-500 text-center">De wedstrijd is nog niet begonnen.</p>;
  }

  const naamVan = (id: string) => spelers.find(s => s.id.toString() === id)?.naam ?? '?';

  const regels: Regel[] = momenten.map(m =>
    m.soort === 'keeper'
      ? { soort: 'keeper', links: isThuis, naam: naamVan(m.spelerId) }
      : m.soort === 'wissel'
      ? { soort: 'wissel', links: isThuis, erin: naamVan(m.erinId), eruit: m.eruitId ? naamVan(m.eruitId) : '', minuut: m.minuut }
      : m.soort === 'doelpunt'
      ? {
          soort: 'doelpunt',
          links: m.thuis,
          // Bij een tegendoelpunt zegt de kant genoeg: alleen de bal
          naam: m.doelpunt.type === 'tegenstander' ? '' : spelers.find(s => s.id === m.doelpunt.spelerId)?.naam ?? teamNaam,
          assist: m.doelpunt.assistId ? spelers.find(s => s.id === m.doelpunt.assistId)?.naam : undefined,
          minuut: m.minuut,
          stand: m.stand
        }
      : { soort: 'markering', tekst: m.soort === 'kwart' ? `Kwart ${m.nummer}` : MARKERINGEN[m.soort] }
  );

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
            ) : r.soort === 'keeper' ? (
              <li key={idx} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs">
                {r.links ? <span className="min-w-0 break-words text-right text-gray-600">Keeper: {r.naam}</span> : <span />}
                <span className="relative bg-white px-0.5" aria-label="Keeper">🧤</span>
                {r.links ? <span /> : <span className="min-w-0 break-words text-left text-gray-600">Keeper: {r.naam}</span>}
              </li>
            ) : r.soort === 'wissel' ? (
              <li key={idx} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs">
                {r.links ? <WisselTekst {...r} uitlijning="text-right" /> : <span />}
                <span className="relative bg-white px-0.5" aria-label="Wissel">🔄</span>
                {r.links ? <span /> : <WisselTekst {...r} uitlijning="text-left" />}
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

function GoalTekst({ naam, assist, minuut, uitlijning }: { naam: string; assist?: string; minuut?: number; uitlijning: string }) {
  return (
    <span className={`min-w-0 break-words ${uitlijning}`}>
      ⚽{naam && <span className="font-semibold"> {naam}</span>}
      {minuut ? <span className="text-gray-500"> {minuut}'</span> : null}
      {assist && <span className="block text-xs text-gray-500">assist {assist}</span>}
    </span>
  );
}

function WisselTekst({ erin, eruit, minuut, uitlijning }: { erin: string; eruit: string; minuut?: number; uitlijning: string }) {
  return (
    <span className={`min-w-0 break-words text-gray-600 ${uitlijning}`}>
      <span className="text-green-600">▲</span> {erin}{eruit && <> <span className="text-red-600">▼</span> {eruit}</>}
      {minuut ? <span className="text-gray-500"> {minuut}'</span> : null}
    </span>
  );
}
