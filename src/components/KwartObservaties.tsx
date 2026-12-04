import { EVALUATIE_PUNTEN, GEVOEL_BIJ_KWART, Kwart } from '../types';
import { wisselObservatie } from '../utils/observaties';

interface Props {
  kwart: Kwart;
  onUpdateObservaties: (observaties: string[]) => void;
  onUpdateAantekeningen: (aantekeningen: string) => void;
}

const KEUZES = [
  { soort: 'goed', tekst: '👍 Goed', aan: 'border-green-700 bg-green-700 text-white' },
  { soort: 'beter', tekst: '🔧 Kan beter', aan: 'border-orange-700 bg-orange-700 text-white' }
] as const;
const UIT = 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50';

export default function KwartObservaties({ kwart, onUpdateObservaties, onUpdateAantekeningen }: Props) {
  const gekozen = kwart.observaties || [];
  const tik = (id: string) => onUpdateObservaties(wisselObservatie(gekozen, id));

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Hoe ging het?">
        <p className="text-sm font-semibold text-gray-700 mb-2">Hoe ging het?</p>
        <div className="grid grid-cols-3 gap-2">
          {GEVOEL_BIJ_KWART.map(g => (
            <button
              key={g.id}
              onClick={() => tik(g.id)}
              aria-pressed={gekozen.includes(g.id)}
              className={`py-2 rounded-lg border-2 text-xs font-semibold ${
                gekozen.includes(g.id) ? 'border-purple-600 bg-purple-100 text-purple-800' : UIT
              }`}
            >
              <span className="block text-2xl leading-tight" aria-hidden="true">{g.emoji}</span>
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-gray-200">
        {EVALUATIE_PUNTEN.map(punt => (
          <div key={punt.label} role="group" aria-label={punt.label} className="py-1.5 flex items-center gap-2">
            <span className="flex-1 min-w-0 text-sm font-medium text-gray-800">{punt.label}</span>
            {KEUZES.map(keuze => (
              <button
                key={keuze.soort}
                onClick={() => tik(punt[keuze.soort])}
                aria-pressed={gekozen.includes(punt[keuze.soort])}
                className={`px-2 sm:px-3 py-2 rounded-lg border-2 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                  gekozen.includes(punt[keuze.soort]) ? keuze.aan : UIT
                }`}
              >
                {keuze.tekst}
              </button>
            ))}
          </div>
        ))}
      </div>

      <label className="block text-sm font-semibold text-gray-700">
        Notitie
        <textarea
          value={kwart.aantekeningen || ''}
          onChange={e => onUpdateAantekeningen(e.target.value)}
          rows={2}
          placeholder="Wat wil je onthouden van dit kwart?"
          className="mt-2 w-full px-3 py-2 border-2 border-gray-300 rounded-lg text-base font-normal"
        />
      </label>
    </div>
  );
}
