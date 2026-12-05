import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Speler, Wedstrijd } from '../types';
import { formatDag } from '../utils/formatters';
import { telEvaluatie } from '../utils/observaties';
import {
  Balans, getBalans, getDoelpuntenPerKwart, getGespeeldeWedstrijden, getSpelersSeizoen, SpelerSeizoen, telThemas
} from '../utils/seizoen';
import { formatMin } from '../utils/speeltijd';
import { getUitslag } from '../utils/uitslag';
import Statistieken from './Statistieken';

interface Props {
  spelers: Speler[];
  wedstrijden: Wedstrijd[];
}

const TABS = ['Spelers', 'Team', 'Training', 'Oud'] as const;

// Zoveel procentpunt onder het gemiddelde valt de balk op
const DUIDELIJK_MINDER = 10;

const KAART = 'bg-white border border-gray-200 rounded-lg';
const KOP = 'text-sm font-bold text-gray-800 mb-1.5';

function SpelerRij({ speler, gemiddelde }: { speler: SpelerSeizoen; gemiddelde: number }) {
  const [open, setOpen] = useState(false);
  const isWeinig = speler.percentage <= gemiddelde - DUIDELIJK_MINDER;

  return (
    <li>
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full px-3 py-2 flex items-center gap-2 text-sm text-left hover:bg-gray-50"
      >
        <span className="w-20 sm:w-40 font-semibold truncate">{speler.naam}</span>
        <span className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden" aria-hidden="true">
          <span
            className={`block h-full rounded-full ${isWeinig ? 'bg-orange-500' : 'bg-blue-500'}`}
            style={{ width: `${speler.percentage}%` }}
          />
        </span>
        <span className={`w-10 text-right font-bold ${isWeinig ? 'text-orange-700' : 'text-gray-800'}`}>{speler.percentage}%</span>
        <span className="w-9 text-right text-xs text-gray-700 whitespace-nowrap">{speler.doelpunten > 0 && `⚽ ${speler.doelpunten}`}</span>
        <span className="w-9 text-right text-xs text-gray-700 whitespace-nowrap">{speler.keeper > 0 && `🧤 ${speler.keeper}`}</span>
        {open ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
      </button>

      {open && (
        <div className="px-3 pb-3 text-sm">
          <p className="text-xs text-gray-600 mb-2">
            {speler.wedstrijden} {speler.wedstrijden === 1 ? 'wedstrijd' : 'wedstrijden'} · gemiddeld{' '}
            {formatMin(Math.round(speler.minuten / speler.wedstrijden))} min
          </p>
          <table className="w-full">
            <thead>
              <tr className="text-xs text-gray-600 border-b border-gray-200">
                <th className="text-left font-semibold py-1">Positie</th>
                <th className="text-right font-semibold py-1">Kwarten</th>
                <th className="text-right font-semibold py-1">Gewonnen</th>
              </tr>
            </thead>
            <tbody>
              {speler.posities.map(p => (
                <tr key={p.positie}>
                  <td className="py-0.5">{p.positie}</td>
                  <td className="py-0.5 text-right">{p.kwarten}</td>
                  <td className="py-0.5 text-right font-semibold">{p.gewonnen > 0 ? `🏆 ${p.gewonnen}` : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {speler.nogNiet.length > 0 && (
            <p className="mt-2 text-xs text-gray-600">Nog niet gespeeld: {speler.nogNiet.join(', ')}</p>
          )}
        </div>
      )}
    </li>
  );
}

function SpelersTab({ gespeeld, spelers }: { gespeeld: Wedstrijd[]; spelers: Speler[] }) {
  const alle = getSpelersSeizoen(gespeeld, spelers);
  const actief = alle.filter(s => s.wedstrijden > 0);
  const zonder = alle.filter(s => s.wedstrijden === 0);
  const gemiddelde = actief.reduce((som, s) => som + s.percentage, 0) / (actief.length || 1);

  return (
    <div className="space-y-2">
      <p className="text-xs text-gray-600">
        Speeltijd in de wedstrijden waarin een speler meedeed, minst gespeeld bovenaan. Oranje is duidelijk onder het
        gemiddelde ({Math.round(gemiddelde)}%). ⚽ doelpunten · 🧤 kwarten op doel. Gastspelers tellen niet mee.
      </p>
      <ul className={`${KAART} divide-y divide-gray-200`}>
        {actief.map(s => <SpelerRij key={s.id} speler={s} gemiddelde={gemiddelde} />)}
      </ul>
      {zonder.length > 0 && (
        <p className="text-xs text-gray-600">Nog niet meegespeeld: {zonder.map(s => s.naam).join(', ')}</p>
      )}
    </div>
  );
}

function BalansRij({ label, balans }: { label: string; balans: Balans }) {
  const saldo = balans.voor - balans.tegen;
  return (
    <tr>
      <td className="py-1 font-semibold">{label}</td>
      <td className="py-1 text-right text-green-700 font-bold">{balans.gewonnen}</td>
      <td className="py-1 text-right text-gray-700 font-bold">{balans.gelijk}</td>
      <td className="py-1 text-right text-red-700 font-bold">{balans.verloren}</td>
      <td className="py-1 text-right whitespace-nowrap">{balans.voor} – {balans.tegen}</td>
      <td className="py-1 text-right font-bold">{saldo > 0 ? `+${saldo}` : saldo}</td>
    </tr>
  );
}

function TeamTab({ gespeeld }: { gespeeld: Wedstrijd[] }) {
  const perKwart = getDoelpuntenPerKwart(gespeeld);
  const laatste = gespeeld.filter(w => getUitslag(w)).slice(0, 5);

  return (
    <div className="space-y-3 text-sm">
      <section className={`${KAART} p-3`}>
        <h3 className={KOP}>Resultaten</h3>
        <table className="w-full">
          <thead>
            <tr className="text-xs text-gray-600 border-b border-gray-200">
              <th className="text-left font-semibold py-1"><span className="sr-only">Wedstrijden</span></th>
              <th className="text-right font-semibold py-1"><abbr title="Gewonnen" className="no-underline">W</abbr></th>
              <th className="text-right font-semibold py-1"><abbr title="Gelijk" className="no-underline">G</abbr></th>
              <th className="text-right font-semibold py-1"><abbr title="Verloren" className="no-underline">V</abbr></th>
              <th className="text-right font-semibold py-1">Doelpunten</th>
              <th className="text-right font-semibold py-1">Saldo</th>
            </tr>
          </thead>
          <tbody>
            <BalansRij label="Totaal" balans={getBalans(gespeeld)} />
            <BalansRij label="Thuis" balans={getBalans(gespeeld.filter(w => w.thuisUit !== 'uit'))} />
            <BalansRij label="Uit" balans={getBalans(gespeeld.filter(w => w.thuisUit === 'uit'))} />
          </tbody>
        </table>
      </section>

      <section className={`${KAART} p-3`}>
        <h3 className={KOP}>Laatste wedstrijden</h3>
        {laatste.length === 0 && <p className="text-gray-600">Nog geen uitslagen</p>}
        <ul className="divide-y divide-gray-200">
          {laatste.map(w => {
            const uitslag = getUitslag(w)!;
            const kleur = uitslag.eigen > uitslag.tegen ? 'bg-green-600' : uitslag.eigen < uitslag.tegen ? 'bg-red-600' : 'bg-gray-600';
            return (
              <li key={w.id} className="py-1.5 flex items-center gap-2">
                <span className="w-20 flex-shrink-0 text-xs text-gray-600">{formatDag(w.datum) || w.datum}</span>
                <span className="flex-1 min-w-0 truncate font-medium">{w.tegenstander || '(Tegenstander)'}</span>
                <span className="text-xs text-gray-600">{w.thuisUit === 'uit' ? 'Uit' : 'Thuis'}</span>
                <span className={`px-2 py-0.5 rounded text-white font-bold whitespace-nowrap ${kleur}`}>{uitslag.tekst}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={`${KAART} p-3`}>
        <h3 className={KOP}>Doelpunten per kwart</h3>
        <table className="w-full text-center">
          <thead>
            <tr className="text-xs text-gray-600 border-b border-gray-200">
              <th className="py-1"><span className="sr-only">Wie</span></th>
              {perKwart.map((_, i) => <th key={i} className="font-semibold py-1">Kwart {i + 1}</th>)}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="py-1 text-left font-semibold">Wij</td>
              {perKwart.map((k, i) => <td key={i} className="py-1 font-bold text-green-700">{k.eigen}</td>)}
            </tr>
            <tr>
              <td className="py-1 text-left font-semibold">Zij</td>
              {perKwart.map((k, i) => <td key={i} className="py-1 font-bold text-red-700">{k.tegen}</td>)}
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  );
}

function OordeelTabel({ titel, leeg, punten }: { titel: string; leeg: string; punten: { label: string; goed: number; beter: number }[] }) {
  return (
    <section className={`${KAART} p-3 text-sm`}>
      <h3 className={KOP}>{titel}</h3>
      {punten.length === 0 ? (
        <p className="text-gray-600">{leeg}</p>
      ) : (
        <table className="w-full">
          <thead>
            <tr className="text-xs border-b border-gray-200">
              <th className="text-left font-semibold py-1 text-gray-600">Aantal kwarten</th>
              <th className="text-right font-semibold py-1 text-green-700">👍 Goed</th>
              <th className="text-right font-semibold py-1 text-orange-700">🔧 Kan beter</th>
            </tr>
          </thead>
          <tbody>
            {punten.map(p => (
              <tr key={p.label}>
                <td className="py-1">{p.label}</td>
                <td className="py-1 text-right font-bold text-green-700">{p.goed || '–'}</td>
                <td className="py-1 text-right font-bold text-orange-700">{p.beter || '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

/** Compacte statistieken in tabs. De vorige pagina staat er onder "Oud" nog naast om te vergelijken. */
export default function StatistiekenTabs({ spelers, wedstrijden }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Spelers');
  const gespeeld = getGespeeldeWedstrijden(wedstrijden);

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-xl sm:text-2xl font-bold">Statistieken</h2>
        {tab !== 'Oud' && (
          <span className="text-xs text-gray-600">{gespeeld.length} gespeeld</span>
        )}
      </div>

      <div className="grid grid-cols-4 gap-1 bg-gray-200 rounded-lg p-1">
        {TABS.map(naam => (
          <button
            key={naam}
            onClick={() => setTab(naam)}
            aria-pressed={tab === naam}
            className={`py-2 rounded-md text-sm font-semibold ${tab === naam ? 'bg-white text-blue-700 shadow' : 'text-gray-700'}`}
          >
            {naam}
          </button>
        ))}
      </div>

      {tab === 'Oud' ? (
        <Statistieken spelers={spelers} wedstrijden={wedstrijden} />
      ) : gespeeld.length === 0 ? (
        <p className="text-sm text-gray-600 text-center py-8">
          Nog geen gespeelde wedstrijden. Een wedstrijd telt mee na "Einde wedstrijd", of anders vanaf de dag erna.
        </p>
      ) : tab === 'Spelers' ? (
        <SpelersTab gespeeld={gespeeld} spelers={spelers} />
      ) : tab === 'Team' ? (
        <TeamTab gespeeld={gespeeld} />
      ) : (
        <div className="space-y-3">
          <OordeelTabel titel="Evaluatie van de kwarten" leeg="Nog geen kwarten geëvalueerd" punten={telEvaluatie(gespeeld)} />
          <OordeelTabel titel="Wedstrijdthema's" leeg="Nog geen thema's beoordeeld" punten={telThemas(gespeeld)} />
        </div>
      )}
    </div>
  );
}
