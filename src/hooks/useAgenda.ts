import { useCallback, useEffect, useRef, useState } from 'react';
import { Agenda, leesIcal } from '../utils/agenda';

export type AgendaFout = 'verlopen' | 'geen-agenda' | 'onbereikbaar';
export type AgendaStatus = 'geen' | 'laden' | 'ok' | AgendaFout;

export const AGENDA_FOUTEN: Record<AgendaFout, string> = {
  'verlopen': 'De agendalink werkt niet (meer). Plak een nieuwe link bij Team.',
  'geen-agenda': 'Op deze link staat geen agenda. Controleer of je de hele link hebt gekopieerd.',
  'onbereikbaar': 'De agenda kan nu niet worden opgehaald. Controleer je internet, of de link werkt niet in deze app.'
};

const MAX_WACHTEN_MS = 15_000;
const VERVERS_NA_MS = 30 * 60_000;

export async function haalAgendaOp(url: string): Promise<Agenda | AgendaFout> {
  const afbreken = new AbortController();
  const timer = setTimeout(() => afbreken.abort(), MAX_WACHTEN_MS);
  try {
    const antwoord = await fetch(url, {
      signal: afbreken.signal,
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer'
    });
    if ([401, 403, 404, 410].includes(antwoord.status)) return 'verlopen';
    if (!antwoord.ok) return 'onbereikbaar';
    return leesIcal(await antwoord.text()) ?? 'geen-agenda';
  } catch {
    return 'onbereikbaar';
  } finally {
    clearTimeout(timer);
  }
}

/** Houdt de agenda van het gekozen team bij: bij openen, en als je na een tijd terugkomt in de app. */
export function useAgenda(url: string | null) {
  // Met de link erbij, zodat na een teamwissel nooit de agenda van het vorige team te zien is
  const [opgehaald, setOpgehaald] = useState<{ url: string; agenda: Agenda | null; status: AgendaStatus } | null>(null);
  const beurt = useRef(0);
  const laatst = useRef(0);

  const vernieuw = useCallback(async () => {
    const dezeBeurt = ++beurt.current;
    if (!url) return;
    laatst.current = Date.now();
    setOpgehaald(oud => ({ url, agenda: oud?.url === url ? oud.agenda : null, status: 'laden' }));
    const resultaat = await haalAgendaOp(url);
    if (dezeBeurt !== beurt.current) return;
    setOpgehaald(oud =>
      typeof resultaat === 'string'
        ? { url, agenda: oud?.url === url ? oud.agenda : null, status: resultaat }
        : { url, agenda: resultaat, status: 'ok' }
    );
  }, [url]);

  useEffect(() => {
    vernieuw();
    const bijTerugkomen = () => {
      if (document.visibilityState === 'visible' && Date.now() - laatst.current > VERVERS_NA_MS) vernieuw();
    };
    document.addEventListener('visibilitychange', bijTerugkomen);
    return () => {
      document.removeEventListener('visibilitychange', bijTerugkomen);
      beurt.current++;
    };
  }, [vernieuw]);

  const huidig = url && opgehaald?.url === url ? opgehaald : null;
  const status: AgendaStatus = !url ? 'geen' : huidig?.status ?? 'laden';
  return { agenda: huidig?.agenda ?? null, status, vernieuw };
}
