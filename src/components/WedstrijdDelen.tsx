import { useState } from 'react';
import { Check, Copy, MessageCircle, Share2, X } from 'lucide-react';
import { Speler, Wedstrijd } from '../types';
import { DEEL_ONDERDELEN, DeelOnderdeel, maakDeelTekst } from '../utils/deelTekst';

interface Props {
  wedstrijd: Wedstrijd;
  teamNaam: string;
  spelers: Speler[];
  onSluit: () => void;
}

/** Kies welke delen van de samenvatting je deelt en stuur ze naar WhatsApp. */
export default function WedstrijdDelen({ wedstrijd, teamNaam, spelers, onSluit }: Props) {
  const [onderdelen, setOnderdelen] = useState<DeelOnderdeel[]>(
    DEEL_ONDERDELEN.filter(o => o.standaard).map(o => o.id)
  );
  const [gekopieerd, setGekopieerd] = useState(false);

  const tekst = maakDeelTekst(wedstrijd, teamNaam, spelers, onderdelen);
  const kanDelen = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const wissel = (id: DeelOnderdeel) =>
    setOnderdelen(huidig => (huidig.includes(id) ? huidig.filter(o => o !== id) : [...huidig, id]));

  const naarWhatsApp = () => {
    const bericht = encodeURIComponent(tekst);
    if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1) {
      // Op de telefoon direct de app openen. De omweg via wa.me toont eerst een
      // tussenpagina en verminkt daarbij de emoji's tot vraagtekens.
      window.location.href = `whatsapp://send?text=${bericht}`;
    } else {
      window.open(`https://web.whatsapp.com/send?text=${bericht}`, '_blank', 'noopener');
    }
    onSluit();
  };

  const deel = async () => {
    try {
      await navigator.share({ text: tekst });
      onSluit();
    } catch {
      // Geannuleerd door de gebruiker: niets te doen
    }
  };

  const kopieer = async () => {
    try {
      await navigator.clipboard.writeText(tekst);
      setGekopieerd(true);
      setTimeout(onSluit, 1000);
    } catch {
      alert('Kopiëren lukte niet. Selecteer de tekst in het voorbeeld en kopieer die zelf.');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={onSluit}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delen-titel"
        className="bg-white rounded-xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-4 space-y-4"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 id="delen-titel" className="text-lg font-bold">Samenvatting delen</h3>
          <button onClick={onSluit} aria-label="Sluiten" className="p-2 rounded-lg hover:bg-gray-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <fieldset>
          <legend className="text-xs font-semibold text-gray-500 mb-2">Wat wil je delen? De uitslag staat er altijd bij.</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            {DEEL_ONDERDELEN.map(o => (
              <label key={o.id} className="flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-gray-50 cursor-pointer text-sm">
                <input
                  type="checkbox"
                  checked={onderdelen.includes(o.id)}
                  onChange={() => wissel(o.id)}
                  className="w-4 h-4 accent-green-600"
                />
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <p className="text-xs font-semibold text-gray-500 mb-1">Voorbeeld</p>
          <pre className="text-sm bg-[#e7fbe6] border border-green-200 rounded-lg p-3 whitespace-pre-wrap break-words font-sans max-h-64 overflow-y-auto select-text">
            {tekst}
          </pre>
        </div>

        <div className="space-y-2">
          <button
            onClick={naarWhatsApp}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#25D366] hover:bg-[#1ebe5a] text-white font-bold"
          >
            <MessageCircle className="w-5 h-5" /> Delen via WhatsApp
          </button>
          <div className="grid grid-cols-2 gap-2">
            {kanDelen && (
              <button
                onClick={deel}
                className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-gray-300 font-semibold hover:bg-gray-50"
              >
                <Share2 className="w-4 h-4" /> Andere app
              </button>
            )}
            <button
              onClick={kopieer}
              className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-gray-300 font-semibold hover:bg-gray-50 ${kanDelen ? '' : 'col-span-2'}`}
            >
              {gekopieerd ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
              {gekopieerd ? 'Gekopieerd' : 'Kopiëren'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
