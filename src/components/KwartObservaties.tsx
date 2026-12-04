import { GEVOEL_BIJ_KWART, Kwart, KWART_OBSERVATIES } from '../types';
import { wisselObservatie } from '../utils/observaties';

interface Props {
  kwart: Kwart;
  onUpdateObservaties: (observaties: string[]) => void;
  onUpdateAantekeningen: (aantekeningen: string) => void;
}

const GROEPEN = [
  { soort: 'goed', titel: '👍 Ging goed', aan: 'border-green-600 bg-green-600 text-white' },
  { soort: 'beter', titel: '🔧 Kan beter', aan: 'border-orange-600 bg-orange-600 text-white' }
];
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

      {GROEPEN.map(groep => (
        <div key={groep.soort} role="group" aria-label={groep.titel}>
          <p className="text-sm font-semibold text-gray-700 mb-2">{groep.titel}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {KWART_OBSERVATIES.filter(o => o.soort === groep.soort).map(o => (
              <button
                key={o.id}
                onClick={() => tik(o.id)}
                aria-pressed={gekozen.includes(o.id)}
                className={`px-2 py-2 rounded-lg border-2 text-xs sm:text-sm font-medium ${gekozen.includes(o.id) ? groep.aan : UIT}`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      ))}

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
