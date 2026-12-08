import { useState } from 'react';
import { Ban, CheckCircle2, Flag, MoreVertical, Play, RotateCcw } from 'lucide-react';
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

/** Bovenaan de wedstrijd, op één regel: de status en wat je nu kunt doen. */
export default function WedstrijdStatusBalk({ wedstrijd, onStart, onNaarLive, onRondAf, onAfgelast }: Props) {
  const status = getWedstrijdStatus(wedstrijd);
  const uitslag = getUitslag(wedstrijd);
  const kwartNummer = wedstrijd.kwarten[getActiefKwart(wedstrijd)]?.nummer ?? 1;

  // Afgelasten komt zelden voor: verstopt achter een ⋮-menu naast de hoofdknop
  const afgelastKnop = <MeerMenu onAfgelast={() => {
    if (window.confirm('Wedstrijd afgelast? Hij telt dan niet mee in de statistieken. Je kunt dit later terugdraaien.')) onAfgelast(true);
  }} />;

  if (status === 'gepland') {
    return (
      <div className="flex gap-2">
        <button
          onClick={onStart}
          className="flex-1 px-4 py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 font-bold text-base flex items-center justify-center gap-2 shadow-sm"
        >
          <Play className="w-5 h-5" />Start wedstrijd
        </button>
        {afgelastKnop}
      </div>
    );
  }

  if (status === 'live' || status === 'rust') {
    return (
      <button
        onClick={onNaarLive}
        className="w-full px-4 py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 font-bold text-base flex items-center justify-center gap-2 shadow-sm"
      >
        <span aria-hidden>●</span>
        {status === 'live' ? `Live · kwart ${kwartNummer}` : `Rust · na kwart ${kwartNummer - 1}`}
        {uitslag && ` · ${uitslag.tekst}`} – naar live
      </button>
    );
  }

  if (status === 'niet-afgerond') {
    return (
      <div className="flex gap-2">
        <button
          onClick={onRondAf}
          className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 text-sm font-semibold flex items-center justify-center gap-1.5"
        >
          <Flag className="w-4 h-4 flex-shrink-0" />
          <span className="truncate">Niet afgerond{uitslag ? ` · ${uitslag.tekst}` : ''} – rond af</span>
        </button>
        {afgelastKnop}
      </div>
    );
  }

  if (status === 'afgelast') {
    return (
      <div role="status" className="flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-300 bg-gray-100 text-sm">
        <Ban className="w-4 h-4 text-red-600 flex-shrink-0" aria-hidden />
        <span className="flex-1 min-w-0 font-semibold text-gray-800">Afgelast <span className="font-normal text-gray-600">· telt niet mee</span></span>
        <button
          onClick={() => onAfgelast(false)}
          className="flex-shrink-0 px-2 py-1 rounded-lg text-blue-700 font-semibold hover:bg-white flex items-center gap-1"
        >
          <RotateCcw className="w-4 h-4" />Gaat toch door
        </button>
      </div>
    );
  }

  return (
    <div role="status" className="flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm">
      <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" aria-hidden />
      <span className="font-semibold text-gray-800">Afgerond{uitslag && ` · ${uitslag.tekst}`}</span>
      <span className="ml-auto text-gray-500 text-xs text-right">wijzigen kan nog</span>
    </div>
  );
}

function MeerMenu({ onAfgelast }: { onAfgelast: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative flex-shrink-0">
      <button
        onClick={() => setOpen(!open)}
        aria-label="Meer acties"
        aria-haspopup="menu"
        aria-expanded={open}
        className="h-full px-2 rounded-xl text-gray-500 hover:bg-gray-100 hover:text-gray-700"
      >
        <MoreVertical className="w-5 h-5" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} aria-hidden="true" />
          <div role="menu" className="absolute right-0 mt-1 w-48 bg-white border border-gray-200 rounded-lg shadow-lg z-20 py-1">
            <button
              role="menuitem"
              onClick={() => { setOpen(false); onAfgelast(); }}
              className="w-full px-3 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2"
            >
              <Ban className="w-4 h-4" />Wedstrijd afgelast
            </button>
          </div>
        </>
      )}
    </div>
  );
}
