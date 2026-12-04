import { useState } from 'react';
import { AGENDA_FOUTEN, AgendaStatus, haalAgendaOp } from '../hooks/useAgenda';
import { Agenda, leesAgendaUrl } from '../utils/agenda';

interface Props {
  gekoppeld: boolean;
  agenda: Agenda | null;
  status: AgendaStatus;
  onBewaar: (url: string | null) => Promise<boolean>;
}

/** Agendalink van het team. De link zelf tonen we niet terug, want daar zit een persoonlijke code in. */
export default function AgendaInstelling({ gekoppeld, agenda, status, onBewaar }: Props) {
  const [invoer, setInvoer] = useState('');
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState('');
  const [wijzigen, setWijzigen] = useState(false);

  const koppel = async () => {
    const url = leesAgendaUrl(invoer);
    if (!url) {
      setFout('Dit is geen geldige link. Hij begint met https:// of webcal://.');
      return;
    }
    setBezig(true);
    setFout('');
    // Eerst proberen, zodat er nooit een link wordt bewaard die niet werkt
    const resultaat = await haalAgendaOp(url);
    if (typeof resultaat === 'string') {
      setFout(resultaat === 'verlopen' ? 'Deze link wordt geweigerd. Kopieer de hele link, met de code erbij.' : AGENDA_FOUTEN[resultaat]);
    } else if (await onBewaar(url)) {
      setInvoer('');
      setWijzigen(false);
    }
    setBezig(false);
  };

  const ontkoppel = async () => {
    setBezig(true);
    await onBewaar(null);
    setBezig(false);
  };

  const aantal = agenda?.afspraken.length ?? 0;

  return (
    <div className="mb-4">
      <label htmlFor="agendalink" className="block text-sm font-semibold text-gray-700 mb-2">Wedstrijdagenda</label>

      {gekoppeld && !wijzigen ? (
        <div className="bg-white border-2 border-blue-300 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className={status === 'ok' || status === 'laden' ? 'text-gray-800' : 'text-red-700'}>
            {status === 'laden' && 'Agenda ophalen…'}
            {status === 'ok' && `✓ Gekoppeld${agenda?.naam ? `: ${agenda.naam}` : ''} (${aantal} ${aantal === 1 ? 'afspraak' : 'afspraken'})`}
            {status !== 'laden' && status !== 'ok' && status !== 'geen' && AGENDA_FOUTEN[status]}
          </span>
          <span className="flex gap-2">
            <button onClick={() => setWijzigen(true)} disabled={bezig} className="px-3 py-1.5 border border-blue-300 text-blue-700 rounded-lg font-semibold hover:bg-blue-50">
              Andere link
            </button>
            <button onClick={ontkoppel} disabled={bezig} className="px-3 py-1.5 border border-red-300 text-red-700 rounded-lg font-semibold hover:bg-red-50">
              Ontkoppel
            </button>
          </span>
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            <input
              id="agendalink"
              type="text"
              inputMode="url"
              autoComplete="off"
              value={invoer}
              onChange={e => { setInvoer(e.target.value); setFout(''); }}
              placeholder="Plak hier de agendalink (iCal)"
              className="flex-1 min-w-0 px-4 py-2 border-2 border-blue-300 rounded-lg font-medium focus:outline-none focus:border-blue-600"
            />
            <button
              onClick={koppel}
              disabled={bezig || !invoer.trim()}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {bezig ? 'Bezig…' : 'Koppel'}
            </button>
          </div>
          {wijzigen && (
            <button onClick={() => { setWijzigen(false); setInvoer(''); setFout(''); }} className="mt-1 text-sm text-blue-700 underline">
              Annuleren
            </button>
          )}
        </>
      )}

      {fout && <p role="alert" className="text-sm text-red-700 mt-1">{fout}</p>}
      <p className="text-xs text-gray-600 mt-1">
        Geplande wedstrijden verschijnen dan vanzelf in je wedstrijdoverzicht. Alle coaches van dit team zien ze.
      </p>
    </div>
  );
}
