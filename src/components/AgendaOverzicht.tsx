import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AGENDA_FOUTEN, AgendaStatus } from '../hooks/useAgenda';
import { GeplandeWedstrijd } from '../utils/agenda';
import { formatDag } from '../utils/formatters';

interface Props {
  status: AgendaStatus;
  nieuw: GeplandeWedstrijd[];
  /** Er staan wel afspraken in de agenda, maar geen enkele is herkend als wedstrijd van dit team. */
  nietsHerkend: boolean;
  teamNaam: string;
  onVernieuw: () => void;
  onMaakWedstrijd: (gepland: GeplandeWedstrijd) => void;
}

const EERST_TONEN = 4;

export default function AgendaOverzicht({ status, nieuw, nietsHerkend, teamNaam, onVernieuw, onMaakWedstrijd }: Props) {
  const [toonAlles, setToonAlles] = useState(false);
  if (status === 'geen') return null;

  const zichtbaar = toonAlles ? nieuw : nieuw.slice(0, EERST_TONEN);

  // Niets nieuws: één smalle regel in plaats van een heel blok
  if (status === 'ok' && nieuw.length === 0 && !nietsHerkend) {
    return (
      <div className="flex items-center justify-between gap-2 px-1 -my-2 text-sm text-gray-500">
        <span>🗓️ Agenda: geen nieuwe wedstrijden</span>
        <button
          onClick={onVernieuw}
          aria-label="Agenda vernieuwen"
          className="p-2 text-blue-700 rounded-lg hover:bg-blue-50"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <section aria-label="Gepland volgens agenda" className="border border-gray-200 rounded-xl p-3 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold uppercase tracking-wide text-gray-500">Gepland volgens agenda</h3>
        <button
          onClick={onVernieuw}
          disabled={status === 'laden'}
          aria-label="Agenda vernieuwen"
          className="p-2 text-blue-700 rounded-lg hover:bg-blue-50 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${status === 'laden' ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {status !== 'laden' && status !== 'ok' && (
        <p role="alert" className="text-sm text-red-700">{AGENDA_FOUTEN[status]}</p>
      )}
      {nieuw.length === 0 && status === 'laden' && <p className="text-sm text-gray-500">Agenda ophalen…</p>}
      {nieuw.length === 0 && status === 'ok' && (
        <p className="text-sm text-gray-500">
          {nietsHerkend
            ? `Er staan afspraken in de agenda, maar geen wedstrijden van ${teamNaam || 'dit team'} herkend.`
            : 'Geen nieuwe wedstrijden gepland.'}
        </p>
      )}

      <ul className="divide-y divide-gray-200">
        {zichtbaar.map(g => (
          <li key={`${g.datum} ${g.tijd} ${g.tegenstander}`} className="py-2 flex items-center justify-between gap-3">
            <div className="min-w-0 text-sm">
              <p className="text-gray-600">
                {formatDag(g.datum)}{g.tijd && ` · ${g.tijd}`} · {g.thuisUit}
              </p>
              <p className="font-bold text-gray-800 break-words">{g.tegenstander}</p>
              <p className="text-xs text-gray-500">
                {[g.omschrijving, g.thuisUit === 'uit' && g.locatie].filter(Boolean).join(' · ')}
              </p>
            </div>
            <button
              onClick={() => onMaakWedstrijd(g)}
              className="flex-shrink-0 px-3 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700"
            >
              Maak wedstrijd
            </button>
          </li>
        ))}
      </ul>
      {nieuw.length > EERST_TONEN && (
        <button onClick={() => setToonAlles(!toonAlles)} className="w-full py-1 text-sm font-semibold text-blue-700">
          {toonAlles ? 'Toon minder' : `Toon alle ${nieuw.length}`}
        </button>
      )}
    </section>
  );
}
