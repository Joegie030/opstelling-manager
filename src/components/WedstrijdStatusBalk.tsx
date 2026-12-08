import { Ban, Calendar, CheckCircle2, Flag, Pencil, Play, RotateCcw } from 'lucide-react';
import { Wedstrijd } from '../types';
import { getActiefKwart, getWedstrijdStatus } from '../utils/fase';
import { getUitslag } from '../utils/uitslag';

interface Props {
  wedstrijd: Wedstrijd;
  onStart: () => void;
  onNaarLive: () => void;
  onRondAf: () => void;
  onAfgelast: (afgelast: boolean) => void;
}

/** Bovenaan de wedstrijd: in één oogopslag of hij gepland, bezig of gespeeld is, en wat je nu kunt doen. */
export default function WedstrijdStatusBalk({ wedstrijd, onStart, onNaarLive, onRondAf, onAfgelast }: Props) {
  const status = getWedstrijdStatus(wedstrijd);
  const uitslag = getUitslag(wedstrijd);
  const kwartNummer = wedstrijd.kwarten[getActiefKwart(wedstrijd)]?.nummer ?? 1;

  const afgelastKnop = (
    <button
      onClick={() => {
        if (window.confirm('Wedstrijd afgelast? Hij telt dan niet mee in de statistieken. Je kunt dit later terugdraaien.')) onAfgelast(true);
      }}
      className="w-full px-4 py-2 text-sm text-gray-600 font-semibold rounded-xl hover:bg-white/70 flex items-center justify-center gap-2"
    >
      <Ban className="w-4 h-4" />Wedstrijd afgelast
    </button>
  );

  if (status === 'afgelast') {
    return (
      <div role="status" className="rounded-xl border border-gray-300 bg-gray-100 p-3 space-y-2">
        <p className="flex items-center gap-2 text-sm font-bold text-gray-800">
          <Ban className="w-4 h-4 text-red-600" aria-hidden />Afgelast
        </p>
        <p className="text-sm text-gray-600">Deze wedstrijd gaat niet door en telt niet mee in de statistieken.</p>
        <button
          onClick={() => onAfgelast(false)}
          className="w-full px-4 py-2.5 bg-white border border-gray-300 text-gray-800 rounded-xl hover:bg-gray-50 font-semibold flex items-center justify-center gap-2"
        >
          <RotateCcw className="w-4 h-4" />Gaat toch door
        </button>
      </div>
    );
  }

  if (status === 'gepland') {
    return (
      <div role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-3 space-y-2">
        <p className="flex items-center gap-2 text-sm font-bold text-blue-800">
          <Calendar className="w-4 h-4" aria-hidden />Gepland · nog niet gespeeld
        </p>
        <button
          onClick={onStart}
          className="w-full px-4 py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 font-bold text-base flex items-center justify-center gap-2 shadow-sm"
        >
          <Play className="w-5 h-5" />Start wedstrijd
        </button>
        {afgelastKnop}
      </div>
    );
  }

  if (status === 'live' || status === 'rust') {
    return (
      <div role="status" className="rounded-xl border border-green-300 bg-green-50 p-3 space-y-2">
        <p className="flex items-center gap-2 text-sm font-bold text-green-800">
          <span aria-hidden>●</span>
          {status === 'live' ? `Live · kwart ${kwartNummer}` : `Rust · na kwart ${kwartNummer - 1}`}
          {uitslag && <span className="ml-auto">Stand {uitslag.tekst}</span>}
        </p>
        <button
          onClick={onNaarLive}
          className="w-full px-4 py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 font-bold text-base flex items-center justify-center gap-2 shadow-sm"
        >
          Naar live
        </button>
      </div>
    );
  }

  if (status === 'niet-afgerond') {
    return (
      <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2">
        <p className="flex items-center gap-2 text-sm font-bold text-amber-900">
          <Flag className="w-4 h-4" aria-hidden />Gespeeld · nog niet afgerond
        </p>
        <p className="text-sm text-amber-900">
          Vul de opstelling en doelpunten aan zoals het echt ging en rond dan af.
          {uitslag ? ` De stand is nu ${uitslag.tekst}.` : ' Er zijn nog geen doelpunten ingevuld.'}
        </p>
        <button
          onClick={onRondAf}
          className="w-full px-4 py-2.5 bg-white border border-amber-400 text-amber-900 rounded-xl hover:bg-amber-100 font-semibold flex items-center justify-center gap-2"
        >
          <Flag className="w-4 h-4" />Wedstrijd afronden
        </button>
        {afgelastKnop}
      </div>
    );
  }

  return (
    <div role="status" className="rounded-xl border border-gray-300 bg-gray-50 p-3 space-y-1">
      <p className="flex items-center gap-2 text-sm font-bold text-gray-800">
        <CheckCircle2 className="w-4 h-4 text-green-600" aria-hidden />Afgerond
        {uitslag && <span className="ml-auto">Eindstand {uitslag.tekst}</span>}
      </p>
      <p className="flex items-start gap-2 text-sm text-gray-600">
        <Pencil className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden />
        Je kunt nog wijzigen; eindstand en statistieken passen zich mee aan.
      </p>
    </div>
  );
}
