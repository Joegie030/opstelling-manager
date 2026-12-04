import { useCallback, useEffect, useRef, useState } from 'react';
import { Wedstrijd } from '../types';
import { saveWedstrijden } from '../firebase/firebaseService';

export type OpslagStatus = 'rust' | 'opslaan' | 'opgeslagen' | 'offline' | 'fout';

interface WachtendeWedstrijd {
  teamId: string;
  wedstrijd: Wedstrijd;
}

const OPSLAAN_NA_MS = 1000;
// Firestore geeft zonder bereik geen fout maar blijft wachten; na deze tijd melden we dat.
const GEEN_REACTIE_NA_MS = 8000;

const sleutel = (teamId: string, wedstrijdId: number) => `${teamId}/${wedstrijdId}`;

/**
 * Beheert de wedstrijden van het gekozen team en slaat alleen gewijzigde wedstrijden op.
 *
 * De refs zijn leidend en de state volgt, zodat meerdere wijzigingen direct na elkaar
 * op elkaar voortbouwen. Elke wachtende wijziging onthoudt haar eigen team, zodat
 * wisselen van team nooit iets bij het verkeerde team opslaat.
 */
export function useWedstrijden() {
  const [wedstrijden, setWedstrijden] = useState<Wedstrijd[]>([]);
  const [status, setStatus] = useState<OpslagStatus>('rust');

  const lijst = useRef<Wedstrijd[]>([]);
  const huidigTeamId = useRef<string | null>(null);
  const wachtrij = useRef(new Map<string, WachtendeWedstrijd>());
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const lopendeOpslag = useRef<Promise<void> | null>(null);

  const zetLijst = useCallback((nieuw: Wedstrijd[]) => {
    lijst.current = nieuw;
    setWedstrijden(nieuw);
  }, []);

  const slaNuOp = useCallback((): Promise<void> => {
    clearTimeout(timer.current);
    // Een lopende opslag neemt nieuwe wijzigingen zelf mee.
    if (lopendeOpslag.current) return lopendeOpslag.current;
    if (wachtrij.current.size === 0) return Promise.resolve();

    const voerUit = async () => {
      setStatus(navigator.onLine ? 'opslaan' : 'offline');
      const geenReactie = setTimeout(() => setStatus('offline'), GEEN_REACTIE_NA_MS);
      let gelukt = true;

      while (gelukt && wachtrij.current.size > 0) {
        const perTeam = new Map<string, WachtendeWedstrijd[]>();
        wachtrij.current.forEach(item => {
          perTeam.set(item.teamId, [...(perTeam.get(item.teamId) || []), item]);
        });

        for (const [teamId, items] of perTeam) {
          try {
            await saveWedstrijden(teamId, items.map(item => item.wedstrijd));
            items.forEach(item => {
              const key = sleutel(teamId, item.wedstrijd.id);
              // Intussen opnieuw gewijzigd? Dan blijft die nieuwere versie wachten.
              if (wachtrij.current.get(key) === item) wachtrij.current.delete(key);
            });
          } catch {
            gelukt = false; // saveWedstrijden heeft de fout al gelogd
          }
        }
      }

      clearTimeout(geenReactie);
      lopendeOpslag.current = null;
      if (gelukt) setStatus('opgeslagen');
      else setStatus(wachtrij.current.size > 0 ? 'fout' : 'rust');
    };

    const opslag = voerUit();
    lopendeOpslag.current = opslag;
    return opslag;
  }, []);

  const zetInWachtrij = useCallback((teamId: string, wedstrijd: Wedstrijd) => {
    wachtrij.current.set(sleutel(teamId, wedstrijd.id), { teamId, wedstrijd });
    if (lopendeOpslag.current) return;
    setStatus(navigator.onLine ? 'opslaan' : 'offline');
    clearTimeout(timer.current);
    timer.current = setTimeout(slaNuOp, OPSLAAN_NA_MS);
  }, [slaNuOp]);

  /** Toon de wedstrijden van een team. Wat nog niet is opgeslagen, gaat voor op de database. */
  const toonWedstrijden = useCallback((teamId: string, geladen: Wedstrijd[]) => {
    huidigTeamId.current = teamId;
    const samengevoegd = new Map(geladen.map(w => [w.id, w]));
    wachtrij.current.forEach(item => {
      if (item.teamId === teamId) samengevoegd.set(item.wedstrijd.id, item.wedstrijd);
    });
    zetLijst([...samengevoegd.values()]);
  }, [zetLijst]);

  const voegWedstrijdToe = useCallback((wedstrijd: Wedstrijd) => {
    if (!huidigTeamId.current) return;
    zetLijst([...lijst.current, wedstrijd]);
    zetInWachtrij(huidigTeamId.current, wedstrijd);
  }, [zetLijst, zetInWachtrij]);

  const updateWedstrijd = useCallback((id: number, wijzig: (w: Wedstrijd) => Wedstrijd) => {
    const oud = lijst.current.find(w => w.id === id);
    if (!oud || !huidigTeamId.current) return;
    const nieuw = wijzig(oud);
    zetLijst(lijst.current.map(w => (w.id === id ? nieuw : w)));
    zetInWachtrij(huidigTeamId.current, nieuw);
  }, [zetLijst, zetInWachtrij]);

  /** Haalt de wedstrijd uit beeld en uit de wachtrij; verwijderen uit de database doet de aanroeper. */
  const haalWedstrijdWeg = useCallback((id: number) => {
    zetLijst(lijst.current.filter(w => w.id !== id));
    if (huidigTeamId.current) wachtrij.current.delete(sleutel(huidigTeamId.current, id));
    if (wachtrij.current.size === 0 && !lopendeOpslag.current) {
      clearTimeout(timer.current);
      setStatus('rust');
    }
  }, [zetLijst]);

  /** Vergeet alles, ook wat nog niet is opgeslagen (bij uitloggen of verwijderen van een team). */
  const wisWedstrijden = useCallback(() => {
    clearTimeout(timer.current);
    wachtrij.current.clear();
    huidigTeamId.current = null;
    zetLijst([]);
    setStatus('rust');
  }, [zetLijst]);

  /** Vergeet wat nog wacht voor een team dat wordt verwijderd, anders komt het weer terug. */
  const vergeetTeam = useCallback((teamId: string) => {
    wachtrij.current.forEach((item, key) => {
      if (item.teamId === teamId) wachtrij.current.delete(key);
    });
    if (wachtrij.current.size === 0 && !lopendeOpslag.current) {
      clearTimeout(timer.current);
      setStatus('rust');
    }
  }, []);

  const heeftOnopgeslagen = useCallback(() => wachtrij.current.size > 0, []);

  useEffect(() => {
    const bijSluiten = (e: BeforeUnloadEvent) => {
      if (wachtrij.current.size === 0) return;
      slaNuOp();
      e.preventDefault();
      e.returnValue = '';
    };
    // Telefoons geven vaak geen sluitwaarschuwing: sla op zodra de app naar de achtergrond gaat.
    const bijVerbergen = () => {
      if (document.visibilityState === 'hidden') slaNuOp();
    };
    const bijOnline = () => {
      if (wachtrij.current.size === 0) return;
      setStatus('opslaan');
      slaNuOp();
    };
    const bijOffline = () => {
      if (wachtrij.current.size > 0) setStatus('offline');
    };

    window.addEventListener('beforeunload', bijSluiten);
    document.addEventListener('visibilitychange', bijVerbergen);
    window.addEventListener('online', bijOnline);
    window.addEventListener('offline', bijOffline);
    return () => {
      window.removeEventListener('beforeunload', bijSluiten);
      document.removeEventListener('visibilitychange', bijVerbergen);
      window.removeEventListener('online', bijOnline);
      window.removeEventListener('offline', bijOffline);
    };
  }, [slaNuOp]);

  return {
    wedstrijden,
    status,
    toonWedstrijden,
    voegWedstrijdToe,
    updateWedstrijd,
    haalWedstrijdWeg,
    wisWedstrijden,
    vergeetTeam,
    slaNuOp,
    heeftOnopgeslagen
  };
}
