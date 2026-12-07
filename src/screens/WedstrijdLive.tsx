import { useEffect, useState } from 'react';
import { ArrowLeft, ClipboardList, Flag, MessageCircle } from 'lucide-react';
import { Doelpunt, FormatieId, Speler, Wedstrijd } from '../types';
import KwartVeld from '../components/KwartVeld';
import Doelpunten from '../components/Doelpunten';
import WedstrijdVerloop from '../components/WedstrijdVerloop';
import WedstrijdDelen from '../components/WedstrijdDelen';
import { getActiefKwart, getWedstrijdFase, rondWedstrijdAf } from '../utils/fase';
import { getUitslag } from '../utils/uitslag';
import { speelKwart } from '../utils/wissels';

interface Props {
  wedstrijd: Wedstrijd;
  spelers: Speler[];
  wedstrijden: Wedstrijd[];
  vasteKeeperId?: number;
  teamNaam: string;
  onPasWedstrijdAan: (wijzig: (w: Wedstrijd) => Wedstrijd) => void;
  onUpdateKwartFormatie: (kwartIndex: number, formatie: FormatieId) => void;
  onVoegDoelpuntToe: (kwartIndex: number, doelpunt: Omit<Doelpunt, 'id'>) => void;
  onVerwijderDoelpunt: (kwartIndex: number, doelpuntId: number) => void;
  /** Terug naar het voorbereidingsscherm: opstelling, correcties en evaluatie. */
  onNaarOpstelling: () => void;
  onSluiten: () => void;
}

const FASE_LABEL = { voorbereiding: 'Nog niet begonnen', live: 'Live', rust: 'Rust', afgelopen: 'Afgelopen' };

/** Het scherm voor langs de lijn: stand, klok, doelpunten en wissels van het kwart dat bezig is. */
export default function WedstrijdLive({
  wedstrijd,
  spelers,
  wedstrijden,
  vasteKeeperId,
  teamNaam,
  onPasWedstrijdAan,
  onUpdateKwartFormatie,
  onVoegDoelpuntToe,
  onVerwijderDoelpunt,
  onNaarOpstelling,
  onSluiten
}: Props) {
  const [delenOpen, setDelenOpen] = useState(false);
  const fase = getWedstrijdFase(wedstrijd);
  const kwartIndex = getActiefKwart(wedstrijd);
  const kwart = wedstrijd.kwarten[kwartIndex];
  const bezig = fase === 'live' || fase === 'rust';

  useSchermAan(bezig);

  const isThuis = wedstrijd.thuisUit !== 'uit';
  const tegenstander = wedstrijd.tegenstander || 'Tegenstander';
  const [thuis, uit] = isThuis ? [teamNaam, tegenstander] : [tegenstander, teamNaam];
  const stand = getUitslag(wedstrijd)?.tekst ?? '0 – 0';
  const naam = (id: string) => spelers.find(s => s.id.toString() === id)?.naam ?? '?';

  const rondAf = () => {
    if (window.confirm('Wedstrijd afronden? De klok stopt en de stand wordt de eindstand.')) {
      onPasWedstrijdAan(w => rondWedstrijdAf(w, Date.now()));
    }
  };

  // In de rust: wat verandert er ten opzichte van hoe het vorige kwart eindigde?
  const rustWijzigingen = (() => {
    if (fase !== 'rust' || kwartIndex === 0) return null;
    const was = speelKwart(wedstrijd.kwarten[kwartIndex - 1]).veld;
    const wordt = kwart.opstelling;
    const waren = new Set(Object.values(was).filter(Boolean));
    const worden = new Set(Object.values(wordt).filter(Boolean));
    return {
      erin: [...worden].filter(id => !waren.has(id)).map(naam),
      eruit: [...waren].filter(id => !worden.has(id)).map(naam),
      keeper: wordt.Keeper && wordt.Keeper !== was.Keeper ? naam(wordt.Keeper) : null
    };
  })();

  return (
    <div className="space-y-3">
      {/* STAND */}
      <div className="bg-gray-900 text-white rounded-xl p-3 shadow-sm">
        <div className="flex items-center justify-between text-xs font-semibold text-gray-300">
          <span>{fase === 'afgelopen' ? 'Eindstand' : `Kwart ${kwart.nummer}`}</span>
          <span className="flex items-center gap-3">
            <span className={fase === 'live' ? 'text-green-400' : ''}>
              {fase === 'live' && '● '}{FASE_LABEL[fase]}
            </span>
            {fase !== 'afgelopen' && (
              <button
                onClick={onNaarOpstelling}
                className="flex items-center gap-1 px-2 py-1 -my-1 rounded-md border border-gray-600 text-gray-200 hover:bg-gray-800"
              >
                <ClipboardList className="w-3.5 h-3.5" />Voorbereiding
              </button>
            )}
          </span>
        </div>
        <div className="mt-1 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <span className="truncate text-right font-semibold">{thuis}</span>
          <span className="text-4xl font-bold tabular-nums whitespace-nowrap" aria-label="Stand">{stand}</span>
          <span className="truncate font-semibold">{uit}</span>
        </div>
      </div>

      {fase === 'afgelopen' ? (
        <div className="bg-white border border-gray-200 rounded-xl p-3 space-y-2 shadow-sm">
          <button
            onClick={() => setDelenOpen(true)}
            className="w-full px-4 py-4 rounded-xl bg-green-600 text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-green-700"
          >
            <MessageCircle className="w-5 h-5" />Deel uitslag via WhatsApp
          </button>
          <button
            onClick={onNaarOpstelling}
            className="w-full px-4 py-3 rounded-xl bg-white border border-gray-300 text-blue-700 font-semibold flex items-center justify-center gap-2 hover:bg-blue-50"
          >
            <ClipboardList className="w-5 h-5" />Terugblik, evaluatie en correcties
          </button>
        </div>
      ) : (
        <>
          {rustWijzigingen && (rustWijzigingen.erin.length > 0 || rustWijzigingen.keeper) && (
            <div className="bg-yellow-50 border border-yellow-300 rounded-xl p-3 text-sm space-y-0.5">
              <p className="font-bold text-gray-900">Kwart {kwart.nummer}</p>
              {rustWijzigingen.erin.length > 0 && <p><span className="text-green-700">▲ Erin:</span> {rustWijzigingen.erin.join(', ')}</p>}
              {rustWijzigingen.eruit.length > 0 && <p><span className="text-red-700">▼ Eruit:</span> {rustWijzigingen.eruit.join(', ')}</p>}
              {rustWijzigingen.keeper && <p>🧤 Keeper: {rustWijzigingen.keeper}</p>}
            </div>
          )}

          {/* Doelpunten direct onder de stand: de snelste actie langs de lijn */}
          {kwart.klok && (
            <Doelpunten
              kwartIndex={kwartIndex}
              wedstrijd={wedstrijd}
              spelers={spelers}
              teamNaam={teamNaam}
              groot
              onVoegDoelpuntToe={onVoegDoelpuntToe}
              onVerwijderDoelpunt={onVerwijderDoelpunt}
            />
          )}

          <div className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
            <KwartVeld
              key={kwartIndex}
              wedstrijd={wedstrijd}
              kwartIndex={kwartIndex}
              spelers={spelers}
              wedstrijden={wedstrijden}
              vasteKeeperId={vasteKeeperId}
              onPasWedstrijdAan={onPasWedstrijdAan}
              onUpdateKwartFormatie={onUpdateKwartFormatie}
              // Een lege plek vul je in het opstellingsscherm, met de volledige spelerslijst
              onKiesUitLijst={onNaarOpstelling}
              // Het volgende kwart volgt vanzelf uit de klok
              onNaarVolgendKwart={() => undefined}
            />
          </div>
        </>
      )}

      <div className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
        <WedstrijdVerloop wedstrijd={wedstrijd} teamNaam={teamNaam} spelers={spelers} />
      </div>

      <div className="flex gap-2">
        {fase !== 'afgelopen' && (
          <button
            onClick={rondAf}
            className="flex-1 px-3 py-3 rounded-xl bg-white border border-red-300 text-red-700 font-semibold text-sm flex items-center justify-center gap-1.5 hover:bg-red-50 whitespace-nowrap"
          >
            <Flag className="w-4 h-4" />Wedstrijd afronden
          </button>
        )}
        <button
          onClick={onSluiten}
          className="flex-1 px-3 py-3 rounded-xl bg-white border border-gray-300 text-blue-700 font-semibold text-sm flex items-center justify-center gap-1.5 hover:bg-blue-50 whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />Alle wedstrijden
        </button>
      </div>

      {delenOpen && (
        <WedstrijdDelen wedstrijd={wedstrijd} teamNaam={teamNaam} spelers={spelers} onSluit={() => setDelenOpen(false)} />
      )}
    </div>
  );
}

type WakeLock = { release: () => Promise<void> };
type MetWakeLock = Navigator & { wakeLock?: { request: (soort: 'screen') => Promise<WakeLock> } };

/** Houdt het scherm aan zolang de wedstrijd bezig is. Na terugkeer naar de app opnieuw aanvragen. */
function useSchermAan(aan: boolean) {
  useEffect(() => {
    const wakeLock = (navigator as MetWakeLock).wakeLock;
    if (!aan || !wakeLock) return;
    let slot: WakeLock | null = null;
    let actief = true;
    const vraag = () => {
      if (document.visibilityState !== 'visible') return;
      wakeLock.request('screen').then(
        s => { if (actief) slot = s; else s.release(); },
        () => undefined  // Niet ondersteund of geweigerd: geen probleem
      );
    };
    vraag();
    document.addEventListener('visibilitychange', vraag);
    return () => {
      actief = false;
      document.removeEventListener('visibilitychange', vraag);
      slot?.release().catch(() => undefined);
    };
  }, [aan]);
}
