import { Wedstrijd } from '../types';
import { formatDag } from '../utils/formatters';
import { getUitslag, isGespeeld } from '../utils/uitslag';
import ThuisUitLabel from './ThuisUitLabel';

const STIJLEN = {
  gewonnen: { tekst: 'Gewonnen', rand: 'border-green-500', vlak: 'bg-green-600', letters: 'text-green-700' },
  verloren: { tekst: 'Verloren', rand: 'border-red-500', vlak: 'bg-red-600', letters: 'text-red-700' },
  gelijk: { tekst: 'Gelijkspel', rand: 'border-gray-400', vlak: 'bg-gray-600', letters: 'text-gray-700' },
  afgelast: { tekst: 'Afgelast', rand: 'border-gray-300', vlak: 'bg-gray-400', letters: 'text-red-700' }
};

export default function WedstrijdResultaat({ wedstrijd, teamNaam }: { wedstrijd: Wedstrijd; teamNaam: string }) {
  const isThuis = wedstrijd.thuisUit !== 'uit';
  const uitslag = getUitslag(wedstrijd);
  const stijl =
    wedstrijd.isAfgelast ? STIJLEN.afgelast : STIJLEN[!uitslag || uitslag.eigen === uitslag.tegen ? 'gelijk' : uitslag.eigen > uitslag.tegen ? 'gewonnen' : 'verloren'];

  const eigenTeam = <span className="font-bold text-blue-600 break-words min-w-0">{teamNaam}</span>;
  const tegenstander = (
    <span className="font-bold text-gray-700 break-words min-w-0">{wedstrijd.tegenstander || '(Tegenstander)'}</span>
  );

  return (
    <div className={`bg-white border-l-4 rounded p-3 ${stijl.rand}`}>
      <div className="flex items-center justify-between text-xs font-semibold text-gray-600">
        <span>{formatDag(wedstrijd.datum) || wedstrijd.datum}{wedstrijd.tijd && ` · ${wedstrijd.tijd}`}</span>
        <ThuisUitLabel isThuis={isThuis} />
      </div>
      <div className="my-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center text-sm sm:text-base">
        {isThuis ? eigenTeam : tegenstander}
        <span className={`px-3 py-1 rounded-lg text-white text-2xl font-bold whitespace-nowrap ${stijl.vlak}`}>
          {wedstrijd.isAfgelast ? '–' : uitslag?.tekst ?? '–'}
        </span>
        {isThuis ? tegenstander : eigenTeam}
      </div>
      <p className={`text-center text-sm font-bold ${stijl.letters}`}>
        {wedstrijd.isAfgelast ? '🚫 Afgelast · telt niet mee' : !uitslag ? 'Nog geen uitslag' : isGespeeld(wedstrijd) ? stijl.tekst : 'Tussenstand'}
      </p>
    </div>
  );
}
