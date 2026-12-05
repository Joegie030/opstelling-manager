import { ReactNode, useEffect, useRef, useState } from 'react';
import { Flag, Pause, Play, Shuffle, Sparkles, Trash2, X } from 'lucide-react';
import { FormatieId, Kwart, Speler, Wedstrijd } from '../types';
import VoetbalVeld from './VoetbalVeld';
import { getFormatieNaam } from '../utils/formatters';
import { getFormatiesVoorVeld, getKwartFormatie, getVeldType } from '../utils/formaties';
import {
  beeindigKwart,
  formatKlok,
  getKlokMinuten,
  heropenKwart,
  isAfgelopen,
  isLaterKwartGestart,
  isTijdOm,
  pauzeerKlok,
  startKlok,
  verzetKlok,
  wisKlok
} from '../utils/klok';
import { formatMin, getWisselMinuut } from '../utils/speeltijd';
import { maakAutoOpstelling, pasAutoOpstellingToe } from '../utils/autoOpstelling';
import {
  getGespeeldeMinuten,
  speelKwart,
  wisselHalverwege,
  wisselNu,
  zetInBeginopstelling
} from '../utils/wissels';

interface Props {
  wedstrijd: Wedstrijd;
  kwartIndex: number;
  spelers: Speler[];
  /** Alle wedstrijden van het team, voor de automatische opstelling. */
  wedstrijden?: Wedstrijd[];
  vasteKeeperId?: number;
  onPasWedstrijdAan: (wijzig: (w: Wedstrijd) => Wedstrijd) => void;
  onUpdateKwartFormatie: (kwartIndex: number, formatie: FormatieId) => void;
  onKiesUitLijst: (positie: string) => void;
  onNaarVolgendKwart: () => void;
  /** Komt direct onder de bank. */
  children?: ReactNode;
}

type Keuze = { soort: 'veld'; positie: string } | { soort: 'bank'; spelerId: string };
type Stand = Pick<Kwart, 'opstelling' | 'wissels'>;

interface Actie {
  tekst: string;
  voor: Stand;
  na: Stand;
  halverwege?: { positie: string; spelerId: string };
}

const knop = 'px-3 py-2 rounded-lg font-semibold text-sm whitespace-nowrap flex items-center gap-1';
const kleineKnop =
  'px-2 py-2 rounded-lg font-semibold text-xs bg-white border border-gray-300 text-blue-700 hover:bg-blue-50 whitespace-nowrap';

// Zo lang blijft een melding met "Ongedaan" staan
const MELDING_MS = 10_000;

/** Klok, veld, bank en wissels van één kwart. Geef een `key` per kwart mee, zodat een keuze niet meeverhuist. */
export default function KwartVeld({
  wedstrijd,
  kwartIndex,
  spelers,
  wedstrijden = [],
  vasteKeeperId,
  onPasWedstrijdAan,
  onUpdateKwartFormatie,
  onKiesUitLijst,
  onNaarVolgendKwart,
  children
}: Props) {
  const kwart = wedstrijd.kwarten[kwartIndex];
  const [keuze, setKeuze] = useState<Keuze | null>(null);
  const [actie, setActie] = useState<Actie | null>(null);
  const [bekijkBegin, setBekijkBegin] = useState(false);
  const [auto, setAuto] = useState<{ vast: Record<string, string>; variant: number; opstelling: Record<string, string>; uitleg: string[] } | null>(null);
  const [metWissels, setMetWissels] = useState(() => localStorage.getItem('autoMetWissels') === 'ja');
  const [, tikKlok] = useState(0);
  const bovenkant = useRef<HTMLDivElement>(null);

  const nu = Date.now();
  const gestart = !!kwart.klok;
  const afgelopen = isAfgelopen(wedstrijd, kwartIndex);
  const tijdOm = isTijdOm(kwart, nu);
  const loopt = !!kwart.klok && kwart.klok.gestartOp !== null && !tijdOm;
  const klokMinuten = getKlokMinuten(kwart, nu);
  const isLaatste = kwartIndex === wedstrijd.kwarten.length - 1;
  const toontBegin = !gestart || bekijkBegin;

  const klokTikt = loopt && !afgelopen;
  useEffect(() => {
    if (!klokTikt) return;
    const timer = setInterval(() => tikKlok(n => n + 1), 1000);
    return () => clearInterval(timer);
  }, [klokTikt]);

  useEffect(() => {
    if (!actie) return;
    const timer = setTimeout(() => setActie(null), MELDING_MS);
    return () => clearTimeout(timer);
  }, [actie]);

  const { veld: veldNu, gedaan, gepland } = speelKwart(kwart);
  const veld = toontBegin ? kwart.opstelling : veldNu;
  const onvolledig = (kwart.wissels || []).filter(w => !w.positie || !w.wisselSpelerId);
  const heeftWisselsMetMinuut = (kwart.wissels || []).some(w => w.minuut !== undefined);
  const formatie = getKwartFormatie(wedstrijd, kwart);

  // Speeltijd in de wedstrijd tot nu toe: eerdere kwarten helemaal, dit kwart tot de klok
  const eerder = wedstrijd.kwarten.slice(0, kwartIndex).map(k => getGespeeldeMinuten(k));
  const ditKwart = gestart ? getGespeeldeMinuten(kwart, afgelopen ? kwart.minuten : klokMinuten) : {};
  const gespeeld = (spelerId: string) =>
    eerder.reduce((som, minuten) => som + (minuten[spelerId] || 0), 0) + Math.floor(ditKwart[spelerId] || 0);

  const naam = (spelerId: string) => spelers.find(s => s.id.toString() === spelerId)?.naam || 'Onbekend';
  const inVeld = new Set(Object.values(veld));
  const bank = spelers
    .filter(s => !wedstrijd.afwezigeSpelers?.includes(s.id) && !inVeld.has(s.id.toString()))
    .map(s => ({ id: s.id.toString(), naam: s.naam, minuten: gespeeld(s.id.toString()) }))
    .sort((a, b) => a.minuten - b.minuten || a.naam.localeCompare(b.naam));

  const pasKwartAan = (stand: Stand) =>
    onPasWedstrijdAan(w => ({
      ...w,
      kwarten: w.kwarten.map((k, i) =>
        i === kwartIndex ? { ...k, opstelling: stand.opstelling, wissels: stand.wissels || [] } : k
      )
    }));

  const doe = (na: Kwart, tekst: string, halverwege?: Actie['halverwege']) => {
    pasKwartAan(na);
    setActie({ tekst, voor: kwart, na, halverwege });
    setKeuze(null);
  };

  // Automatisch invullen: plekken die de coach al vulde blijven staan. Nog eens drukken geeft een andere suggestie.
  const autoActief = auto && kwart.opstelling === auto.opstelling ? auto : null;
  const gevuld = Object.values(kwart.opstelling).filter(Boolean).length;
  const posities = Object.keys(kwart.opstelling).length;
  const autoTekst = autoActief
    ? 'Andere suggestie'
    : gevuld > 0 && gevuld < posities
    ? 'Vul lege plekken aan'
    : gevuld === posities && posities > 0
    ? 'Opnieuw automatisch'
    : 'Automatisch invullen';

  const vulAutomatisch = (wissels = metWissels) => {
    const vast = autoActief
      ? autoActief.vast
      : gevuld < posities
      ? Object.fromEntries(Object.entries(kwart.opstelling).filter(([, id]) => id))
      : {};
    const variant = autoActief ? autoActief.variant + 1 : 0;
    const resultaat = maakAutoOpstelling({
      wedstrijd, kwartIndex, spelers, wedstrijden, vasteKeeperId, vast, metWissels: wissels, variant
    });
    const na = pasAutoOpstellingToe(kwart, resultaat);
    doe(na, variant > 0 ? 'Andere suggestie' : 'Automatisch ingevuld');
    setAuto({ vast, variant, opstelling: na.opstelling, uitleg: resultaat.uitleg });
  };

  const wisselMetWissels = () => {
    const nieuw = !metWissels;
    setMetWissels(nieuw);
    localStorage.setItem('autoMetWissels', nieuw ? 'ja' : 'nee');
    // Is de opstelling net automatisch gemaakt, dan meteen opnieuw met dezelfde variant
    if (autoActief) {
      const resultaat = maakAutoOpstelling({
        wedstrijd, kwartIndex, spelers, wedstrijden, vasteKeeperId, vast: autoActief.vast, metWissels: nieuw, variant: autoActief.variant
      });
      const na = pasAutoOpstellingToe(kwart, resultaat);
      doe(na, nieuw ? 'Met wissels halverwege' : 'Zonder wissels');
      setAuto({ ...autoActief, opstelling: na.opstelling, uitleg: resultaat.uitleg });
    }
  };

  const wisselMinuut = () =>
    afgelopen ? getWisselMinuut(kwart) : Math.floor(getKlokMinuten(kwart, Date.now()));

  const zetNeer = (positie: string, spelerId: string) => {
    const eruitId = veld[positie];
    const vanBank = !inVeld.has(spelerId);
    const tekst = !eruitId
      ? `${naam(spelerId)} op ${positie.toLowerCase()}`
      : vanBank
      ? `${naam(spelerId)} voor ${naam(eruitId)}`
      : `${naam(spelerId)} en ${naam(eruitId)} geruild`;

    if (toontBegin) {
      doe(zetInBeginopstelling(kwart, positie, spelerId), tekst, vanBank && eruitId ? { positie, spelerId } : undefined);
    } else {
      doe(wisselNu(kwart, positie, spelerId, wisselMinuut()), tekst);
    }
  };

  const tikVeld = (positie: string) => {
    if (keuze?.soort === 'bank') return zetNeer(positie, keuze.spelerId);
    if (keuze?.soort === 'veld') {
      if (keuze.positie === positie) return setKeuze(null);
      if (veld[keuze.positie]) return zetNeer(positie, veld[keuze.positie]);
      if (veld[positie]) return zetNeer(keuze.positie, veld[positie]);
    }
    // Vóór het kwart vul je een lege plek het snelst uit de lijst
    if (toontBegin && !veld[positie]) return onKiesUitLijst(positie);
    setKeuze({ soort: 'veld', positie });
  };

  const tikBank = (spelerId: string) => {
    if (keuze?.soort === 'veld') return zetNeer(keuze.positie, spelerId);
    setKeuze(keuze?.spelerId === spelerId ? null : { soort: 'bank', spelerId });
  };

  // Alleen terug te draaien zolang er niets anders aan dit kwart is veranderd
  const laatste =
    actie && kwart.opstelling === actie.na.opstelling && kwart.wissels === actie.na.wissels ? actie : null;

  const pasHalverwege = () => {
    if (!laatste?.halverwege) return;
    const { positie, spelerId } = laatste.halverwege;
    const na = wisselHalverwege({ ...kwart, ...pakStand(laatste.voor) }, positie, spelerId);
    pasKwartAan(na);
    setActie({ tekst: `${laatste.tekst}, halverwege`, voor: laatste.voor, na });
  };

  const start = () => {
    setKeuze(null);
    setActie(null);
    setBekijkBegin(false);
    onPasWedstrijdAan(w => startKlok(w, kwartIndex, Date.now()));
    bovenkant.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };

  const beeindig = () => {
    setKeuze(null);
    setActie(null);
    setBekijkBegin(false);
    onPasWedstrijdAan(w => beeindigKwart(w, kwartIndex, Date.now()));
    if (isLaatste) window.scrollTo({ top: 0, behavior: 'smooth' });
    else onNaarVolgendKwart();
  };

  const verwijderWissel = (id: number) =>
    doe({ ...kwart, wissels: kwart.wissels.filter(w => w.id !== id) }, 'Wissel weggehaald');

  const zetMinuut = (id: number, waarde: string) => {
    const wissels = kwart.wissels.map(w => {
      if (w.id !== id) return w;
      const aangepast = { ...w };
      if (waarde === '') delete aangepast.minuut;
      else aangepast.minuut = Number(waarde);
      return aangepast;
    });
    doe({ ...kwart, wissels }, 'Minuut aangepast');
  };

  const voorWie = (eruitId: string, positie: string) =>
    eruitId ? ` voor ${naam(eruitId)}` : ` op ${positie.toLowerCase()}`;

  const uitleg =
    keuze?.soort === 'bank'
      ? 'Tik in het veld wie eruit gaat'
      : keuze && veld[keuze.positie]
      ? 'Tik met wie je wilt ruilen'
      : 'Tik wie op deze plek komt';
  const gekozenId = !keuze ? '' : keuze.soort === 'bank' ? keuze.spelerId : veld[keuze.positie];

  const formatieKeuze = (
    <select
      value={formatie}
      onChange={e => { setKeuze(null); onUpdateKwartFormatie(kwartIndex, e.target.value as FormatieId); }}
      aria-label={`Formatie kwart ${kwart.nummer}`}
      className="min-w-0 px-2 py-2 bg-white border border-gray-300 text-gray-900 text-sm rounded-lg font-semibold cursor-pointer"
    >
      {getFormatiesVoorVeld(getVeldType(formatie)).map(f => (
        <option key={f} value={f}>{getFormatieNaam(f)}</option>
      ))}
    </select>
  );

  return (
    <div ref={bovenkant} className="scroll-mt-20 sm:scroll-mt-32">
      {/* KLOK */}
      <div className="bg-gray-50 border-b border-gray-200 px-3 sm:px-4 py-2 min-h-[3.5rem] flex flex-wrap items-center justify-between gap-2">
        {gestart && !afgelopen ? (
          <div className="flex items-baseline gap-1 text-gray-900 whitespace-nowrap">
            <span
              role="timer"
              aria-label="Klok"
              className={`text-2xl font-bold tabular-nums ${tijdOm ? 'text-red-700' : ''}`}
            >
              {formatKlok(klokMinuten)}
            </span>
            <span className="text-xs sm:text-sm">{tijdOm ? 'Tijd is om' : `/ ${formatMin(kwart.minuten)}`}</span>
          </div>
        ) : !gestart ? (
          formatieKeuze
        ) : (
          <h3 className="font-bold text-sm sm:text-base text-gray-900">
            Kwart {kwart.nummer} ({formatMin(kwart.minuten)} min) · afgelopen
          </h3>
        )}

        {!afgelopen && (
          <div className="flex items-center gap-1.5">
            {gestart && (
              <>
                {(tijdOm ? [-1] : [-1, 1]).map(stap => (
                  <button
                    key={stap}
                    onClick={() => onPasWedstrijdAan(w => verzetKlok(w, kwartIndex, stap, Date.now()))}
                    aria-label={`Klok een minuut ${stap < 0 ? 'terug' : 'vooruit'}`}
                    className={kleineKnop}
                  >
                    {stap < 0 ? '−1' : '+1'}
                  </button>
                ))}
              </>
            )}
            {tijdOm ? (
              <EindeKnop kwartNummer={kwart.nummer} isLaatste={isLaatste} onClick={beeindig} />
            ) : loopt ? (
              <button
                onClick={() => onPasWedstrijdAan(w => pauzeerKlok(w, kwartIndex, Date.now()))}
                className={`${knop} bg-white border border-gray-300 text-gray-800`}
              >
                <Pause className="w-4 h-4" />Pauze
              </button>
            ) : (
              <button onClick={start} className={`${knop} bg-green-600 text-white hover:bg-green-700`}>
                <Play className="w-4 h-4" />
                {gestart ? 'Verder' : (
                  <span className="text-left -my-1">
                    <span className="block leading-tight">Start kwart {kwart.nummer}</span>
                    <span className="block text-xs leading-tight font-normal">{formatMin(kwart.minuten)} minuten</span>
                  </span>
                )}
              </button>
            )}
          </div>
        )}

        {gestart && !afgelopen && !loopt && !tijdOm && (
          <div className="w-full flex items-center justify-end gap-1.5">
            {!heeftWisselsMetMinuut && (
              <button onClick={() => onPasWedstrijdAan(w => wisKlok(w, kwartIndex))} className={kleineKnop}>
                Wis klok
              </button>
            )}
            <EindeKnop kwartNummer={kwart.nummer} isLaatste={isLaatste} onClick={beeindig} />
          </div>
        )}
        {gestart && afgelopen && !isLaterKwartGestart(wedstrijd, kwartIndex) && (
          <button onClick={() => onPasWedstrijdAan(w => heropenKwart(w, kwartIndex))} className={kleineKnop}>
            Weer openen
          </button>
        )}
      </div>

      <div className="p-2 sm:p-4 space-y-2 sm:space-y-3 bg-white">
        {/* Over de kop van de app: kost geen ruimte en het veld verspringt niet terwijl je tikt */}
        <div role="status">
          {(keuze || laatste) && (
            <div
              className={`fixed top-0 inset-x-0 z-50 min-h-[3.5rem] px-3 py-2 flex items-center justify-between gap-2 text-sm leading-tight shadow-lg ${
                keuze ? 'bg-yellow-300 text-gray-900' : 'bg-green-100 text-green-900'
              }`}
            >
              <span className="min-w-0 line-clamp-2">
                {gekozenId && <strong>{naam(gekozenId)} ({formatMin(gespeeld(gekozenId))} min) </strong>}
                {keuze ? uitleg : <strong>✓ {laatste?.tekst}</strong>}
              </span>
              <span className="flex items-center gap-1.5">
                {toontBegin && keuze?.soort === 'veld' && (
                  <button onClick={() => { setKeuze(null); onKiesUitLijst(keuze.positie); }} className={kleineKnop}>
                    Lijst
                  </button>
                )}
                {!keuze && laatste?.halverwege && (
                  <button onClick={pasHalverwege} className={kleineKnop}>Pas halverwege</button>
                )}
                {!keuze && laatste && (
                  <button onClick={() => { pasKwartAan(laatste.voor); setActie(null); }} className={kleineKnop}>
                    Ongedaan
                  </button>
                )}
                <button onClick={() => { setKeuze(null); setActie(null); }} aria-label="Sluit melding" className="p-2 rounded-lg">
                  <X className="w-5 h-5" />
                </button>
              </span>
            </div>
          )}
        </div>

        {!gestart && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <button
              onClick={() => vulAutomatisch()}
              className={`${knop} bg-purple-600 text-white hover:bg-purple-700`}
              title="Op basis van speelminuten in deze wedstrijd en de posities waar spelers het meest stonden"
            >
              {autoActief ? <Shuffle className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
              {autoTekst}
            </button>
            <label className="flex items-center gap-1.5 text-gray-700 cursor-pointer">
              <input type="checkbox" checked={metWissels} onChange={wisselMetWissels} className="w-4 h-4" />
              wissels halverwege
            </label>
            {autoActief && autoActief.uitleg.length > 0 && (
              <ul className="w-full px-3 py-2 rounded-lg bg-purple-50 text-purple-900 text-xs space-y-0.5">
                {autoActief.uitleg.map(regel => <li key={regel}>{regel}</li>)}
              </ul>
            )}
          </div>
        )}

        <VoetbalVeld
          formatie={formatie}
          opstelling={veld}
          spelers={spelers}
          isEditable={true}
          gekozenPositie={keuze?.soort === 'veld' ? keuze.positie : undefined}
          onSelectSpeler={tikVeld}
        />

        {/* BANK */}
        <div role="group" aria-label="Bank" className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-gray-700">🪑 Bank ({bank.length}):</span>
          {bank.length === 0 && <span className="text-gray-500">niemand</span>}
          {bank.map(speler => {
            const gekozen = keuze?.soort === 'bank' && keuze.spelerId === speler.id;
            return (
              <button
                key={speler.id}
                onClick={() => tikBank(speler.id)}
                aria-pressed={gekozen}
                className={`px-3 py-2 rounded-full border-2 font-semibold ${
                  gekozen ? 'bg-blue-600 border-blue-600 text-white' : 'bg-gray-100 border-gray-300 text-gray-800'
                }`}
              >
                {speler.naam} <span className="font-normal">{formatMin(speler.minuten)} min</span>
              </button>
            );
          })}
        </div>

        {children}

        {/* WISSELS */}
        {gedaan.length + gepland.length + onvolledig.length > 0 && (
          <div className="border border-gray-200 rounded-xl bg-white px-3 py-2 text-sm">
            <h4 className="font-semibold">Wissels kwart {kwart.nummer}</h4>
            <ul className="divide-y divide-gray-200">
              {gepland.map(w => (
                <li key={w.id} className="py-1.5 flex items-center justify-between gap-2">
                  <span>
                    Gepland: <strong>{naam(w.wisselSpelerId)}</strong>{voorWie(veldNu[w.positie], w.positie)}
                  </span>
                  <span className="flex items-center gap-1">
                    <button
                      onClick={() => doe(
                        wisselNu(kwart, w.positie, w.wisselSpelerId, wisselMinuut()),
                        `${naam(w.wisselSpelerId)}${voorWie(veldNu[w.positie], w.positie)}`
                      )}
                      className={kleineKnop}
                    >
                      {afgelopen ? 'Was gedaan' : 'Doe nu'}
                    </button>
                    <VerwijderKnop onClick={() => verwijderWissel(w.id)} />
                  </span>
                </li>
              ))}
              {gedaan.map(({ wissel, minuut, eruitId }) => (
                <li key={wissel.id} className="py-1.5 flex items-center justify-between gap-2">
                  <span>
                    <strong>{naam(wissel.wisselSpelerId)}</strong>{voorWie(eruitId, wissel.positie)}
                  </span>
                  <span className="flex items-center gap-1">
                    <select
                      value={wissel.minuut === undefined ? '' : minuut}
                      onChange={e => zetMinuut(wissel.id, e.target.value)}
                      aria-label={`Moment waarop ${naam(wissel.wisselSpelerId)} erin kwam`}
                      className="px-2 py-1.5 bg-white border border-gray-300 rounded-lg"
                    >
                      {!gestart && <option value="">halverwege</option>}
                      {minuutKeuzes(kwart.minuten, minuut).map(m => (
                        <option key={m} value={m}>na {formatMin(m)} min</option>
                      ))}
                    </select>
                    <VerwijderKnop onClick={() => verwijderWissel(wissel.id)} />
                  </span>
                </li>
              ))}
              {onvolledig.map(w => (
                <li key={w.id} className="py-1.5 flex items-center justify-between gap-2 text-gray-500">
                  Niet ingevulde wissel
                  <VerwijderKnop onClick={() => verwijderWissel(w.id)} />
                </li>
              ))}
            </ul>
          </div>
        )}

        {gestart && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div role="group" aria-label="Welke opstelling" className="flex rounded-lg border border-gray-300 overflow-hidden">
              {[true, false].map(begin => (
                <button
                  key={String(begin)}
                  onClick={() => { setBekijkBegin(begin); setKeuze(null); setActie(null); }}
                  aria-pressed={bekijkBegin === begin}
                  className={`px-3 py-1.5 font-semibold ${bekijkBegin === begin ? 'bg-blue-600 text-white' : 'bg-white text-gray-800'}`}
                >
                  {begin ? 'Begin' : afgelopen ? 'Einde' : 'Nu'}
                </button>
              ))}
            </div>
            {formatieKeuze}
            {bekijkBegin && (
              <p className="w-full px-3 py-2 rounded-lg bg-amber-100 text-amber-900">Je past de beginopstelling aan</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const pakStand = ({ opstelling, wissels }: Stand): Stand => ({ opstelling, wissels });

/** Hele minuten van het kwart, plus de huidige waarde als die er niet tussen zit (bijv. 7,5). */
function minuutKeuzes(minutenPerKwart: number, huidig: number): number[] {
  const heel = Array.from({ length: Math.floor(minutenPerKwart) + 1 }, (_, i) => i);
  return heel.includes(huidig) ? heel : [...heel, huidig].sort((a, b) => a - b);
}

function EindeKnop({ kwartNummer, isLaatste, onClick }: { kwartNummer: number; isLaatste: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`${knop} bg-red-600 text-white hover:bg-red-700`}>
      <Flag className="w-4 h-4" />{isLaatste ? 'Einde wedstrijd' : `Einde kwart ${kwartNummer}`}
    </button>
  );
}

function VerwijderKnop({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} title="Verwijder wissel" className="p-2 text-red-600 hover:bg-red-50 rounded">
      <Trash2 className="w-4 h-4" />
    </button>
  );
}
