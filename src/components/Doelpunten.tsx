import { useState } from 'react';
import { ChevronDown, ChevronUp, MessageCircle, Plus, Trash2, X } from 'lucide-react';
import { Doelpunt, Speler, Wedstrijd } from '../types';
import { getSpeelminuut, getWedstrijdminuut } from '../utils/klok';
import { getUitslag } from '../utils/uitslag';
import { speelKwart } from '../utils/wissels';
import { maakDoelpuntTekst } from '../utils/deelTekst';
import { deelViaWhatsApp } from '../utils/whatsapp';

interface Props {
  kwartIndex: number;
  wedstrijd: Wedstrijd;
  spelers: Speler[];
  onVoegDoelpuntToe: (kwartIndex: number, doelpunt: Omit<Doelpunt, 'id'>) => void;
  onVerwijderDoelpunt: (kwartIndex: number, doelpuntId: number) => void;
  /** Voor het WhatsApp-bericht na een doelpunt. */
  teamNaam?: string;
  /** Groter, voor langs de lijn. */
  groot?: boolean;
}

const scoorKnop = 'flex-1 px-2 py-2.5 rounded-lg font-semibold text-white text-sm flex items-center justify-center gap-1';
const grootScoorKnop = 'flex-1 px-2 py-3 rounded-xl font-bold text-white text-base flex items-center justify-center gap-1 whitespace-nowrap';

/** Stand en doelpunten van een kwart. Een doelpunt noteren kan direct; de lijst klap je alleen open om te corrigeren. */
export default function Doelpunten({ kwartIndex, wedstrijd, spelers, onVoegDoelpuntToe, onVerwijderDoelpunt, teamNaam = 'Wij', groot = false }: Props) {
  const [lijstOpen, setLijstOpen] = useState(false);
  const [kiesSpeler, setKiesSpeler] = useState(false);
  // Na de scorer: wie gaf de assist?
  const [scorerId, setScorerId] = useState<number | null>(null);
  // Aantal doelpunten na de laatste tik; klopt dat nog, dan kan die tik ongedaan
  const [aantalNaTik, setAantalNaTik] = useState<number | null>(null);

  const kwart = wedstrijd.kwarten[kwartIndex];
  const doelpunten = kwart.doelpunten || [];
  const laatste = doelpunten.length > 0 && doelpunten.length === aantalNaTik ? doelpunten[doelpunten.length - 1] : null;

  const inVeld = new Set(Object.values(speelKwart(kwart).veld));
  const aanwezig = spelers.filter(s => !wedstrijd.afwezigeSpelers?.includes(s.id));
  const groepen = [
    { titel: 'In het veld', spelers: aanwezig.filter(s => inVeld.has(s.id.toString())) },
    { titel: 'Bank', spelers: aanwezig.filter(s => !inVeld.has(s.id.toString())) }
  ].filter(g => g.spelers.length > 0);

  const voegToe = (doelpunt: Omit<Doelpunt, 'id'>) => {
    const minuut = getSpeelminuut(wedstrijd, kwartIndex, Date.now());
    // Firestore weigert undefined, dus alleen meegeven als de minuut bekend is
    onVoegDoelpuntToe(kwartIndex, minuut ? { ...doelpunt, minuut } : doelpunt);
    setAantalNaTik(doelpunten.length + 1);
    setKiesSpeler(false);
    setScorerId(null);
  };

  const sluitKeuze = () => {
    setKiesSpeler(false);
    setScorerId(null);
  };

  const omschrijf = (d: Doelpunt) =>
    (d.type === 'tegenstander'
      ? 'Tegendoelpunt'
      : `Doelpunt ${spelers.find(s => s.id === d.spelerId)?.naam ?? '(speler onbekend)'}` +
        (d.assistId ? `, assist ${spelers.find(s => s.id === d.assistId)?.naam ?? '?'}` : '')) +
    (d.minuut ? ` (${getWedstrijdminuut(wedstrijd, kwartIndex, d.minuut)}')` : '');

  return (
    <div className="border border-gray-200 bg-gray-50 rounded-xl p-2 text-sm">
      <div className="flex items-center gap-2">
        {/* Live staat de stand al groot in de kop */}
        {!groot && (
          <span className="font-bold text-base whitespace-nowrap" aria-label="Stand">
          ⚽ {getUitslag(wedstrijd)?.tekst ?? '0 – 0'}
        </span>
        )}
        <button onClick={() => setKiesSpeler(true)} aria-label="Doelpunt voor ons" className={`${groot ? grootScoorKnop : scoorKnop} bg-green-600 hover:bg-green-700`}>
          <Plus className="w-4 h-4" />Wij
        </button>
        <button
          onClick={() => voegToe({ type: 'tegenstander' })}
          aria-label="Doelpunt voor de tegenstander"
          className={`${groot ? grootScoorKnop : scoorKnop} bg-red-600 hover:bg-red-700`}
        >
          <Plus className="w-4 h-4" />Zij
        </button>
        <button
          onClick={() => setLijstOpen(!lijstOpen)}
          disabled={doelpunten.length === 0}
          aria-expanded={lijstOpen}
          aria-label={`Doelpunten in kwart ${kwart.nummer}: ${doelpunten.length}`}
          className="px-2 py-2.5 flex items-center gap-0.5 font-semibold text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-40"
        >
          {doelpunten.length}
          {lijstOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {laatste && !lijstOpen && (
        <div role="status" className="mt-2 flex items-center justify-between gap-2">
          <strong className="min-w-0">✓ {omschrijf(laatste)}</strong>
          <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => deelViaWhatsApp(maakDoelpuntTekst(wedstrijd, teamNaam, spelers, laatste))}
            className="px-2 py-2 rounded-lg font-semibold text-xs bg-green-600 text-white flex items-center gap-1"
          >
            <MessageCircle className="w-4 h-4" />Deel
          </button>
          <button
            onClick={() => { onVerwijderDoelpunt(kwartIndex, laatste.id); setAantalNaTik(null); }}
            className="px-2 py-2 rounded-lg font-semibold text-xs bg-white border border-gray-300 text-blue-700"
          >
            Ongedaan
          </button>
          </div>
        </div>
      )}

      {lijstOpen && doelpunten.length > 0 && (
        <ul className="mt-2 divide-y divide-gray-200">
          {doelpunten.map(d => (
            <li key={d.id} className="py-1 flex items-center justify-between gap-2">
              <span>{d.type === 'eigen' ? '🟢' : '🔴'} {omschrijf(d)}</span>
              <button
                onClick={() => onVerwijderDoelpunt(kwartIndex, d.id)}
                title="Verwijder doelpunt"
                className="p-2 text-red-600 hover:bg-red-50 rounded"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {kiesSpeler && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="scoorder-titel" className="bg-white rounded-xl shadow-2xl max-w-md w-full max-h-[85vh] overflow-y-auto p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 id="scoorder-titel" className="text-lg font-bold">{scorerId === null ? 'Wie scoorde?' : 'Wie gaf de assist?'}</h3>
              <button onClick={sluitKeuze} aria-label="Sluiten" className="p-2 rounded-lg hover:bg-gray-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            {scorerId !== null && (
              <button
                onClick={() => voegToe({ type: 'eigen', spelerId: scorerId })}
                className="w-full px-3 py-4 rounded-lg bg-blue-600 text-white font-bold text-base hover:bg-blue-700"
              >
                Geen assist
              </button>
            )}
            {groepen.map(groep => (
              <div key={groep.titel}>
                <p className="text-xs font-semibold text-gray-500 mb-1">{groep.titel}</p>
                <div className="grid grid-cols-2 gap-2">
                  {groep.spelers.filter(s => s.id !== scorerId).map(s => (
                    <button
                      key={s.id}
                      onClick={() =>
                        scorerId === null
                          ? setScorerId(s.id)
                          : voegToe({ type: 'eigen', spelerId: scorerId, assistId: s.id })
                      }
                      className="px-3 py-3 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 font-semibold text-left truncate"
                    >
                      {s.naam}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {scorerId === null && (
            <button
              onClick={() => voegToe({ type: 'eigen' })}
              className="w-full px-3 py-3 rounded-lg border border-gray-300 text-gray-700 font-semibold hover:bg-gray-50"
            >
              Weet ik niet / eigen doelpunt tegenstander
            </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
