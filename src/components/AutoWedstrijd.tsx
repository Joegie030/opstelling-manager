import { useState } from 'react';
import { Shuffle, Sparkles, Undo2, X } from 'lucide-react';
import { Kwart, Speler, Wedstrijd } from '../types';
import { AutoWedstrijdResultaat, maakAutoWedstrijd } from '../utils/autoOpstelling';
import { getGespeeldeMinuten } from '../utils/wissels';
import { formatMin } from '../utils/speeltijd';
import { useAutoMetWissels } from '../hooks/useAutoMetWissels';

interface Props {
  wedstrijd: Wedstrijd;
  wedstrijden: Wedstrijd[];
  spelers: Speler[];
  vasteKeeperId?: number;
  onPasWedstrijdAan: (wijzig: (w: Wedstrijd) => Wedstrijd) => void;
}

const knop = 'px-3 py-2 rounded-lg font-semibold text-sm whitespace-nowrap flex items-center gap-1';

/** Eén knop die alle kwarten invult die nog niet zijn begonnen. */
export default function AutoWedstrijd({ wedstrijd, wedstrijden, spelers, vasteKeeperId, onPasWedstrijdAan }: Props) {
  const [metWissels, setMetWissels] = useAutoMetWissels();
  const [auto, setAuto] = useState<{ voor: Kwart[]; na: Kwart[]; variant: number; resultaat: AutoWedstrijdResultaat } | null>(null);

  const open = wedstrijd.kwarten.filter(k => !k.klok);
  if (open.length === 0) return null;

  // Alleen actief zolang er daarna niets aan de kwarten is veranderd
  const actief = auto && wedstrijd.kwarten === auto.na ? auto : null;

  const vul = (variant: number, wissels = metWissels) => {
    const voor = actief ? actief.voor : wedstrijd.kwarten;
    const resultaat = maakAutoWedstrijd({
      wedstrijd: { ...wedstrijd, kwarten: voor },
      wedstrijden,
      spelers,
      vasteKeeperId,
      metWissels: wissels,
      variant,
      vast: actief?.resultaat.vast
    });
    onPasWedstrijdAan(w => ({ ...w, kwarten: resultaat.kwarten }));
    setAuto({ voor, na: resultaat.kwarten, variant, resultaat });
  };

  const naam = (id: string) => spelers.find(s => s.id.toString() === id)?.naam || '?';
  const minuten: Record<string, number> = {};
  (actief?.na as Kwart[] | undefined)?.forEach(k => {
    Object.entries(getGespeeldeMinuten(k)).forEach(([id, m]) => { minuten[id] = (minuten[id] || 0) + m; });
  });
  const speeltijd: [string, number][] = Object.entries(minuten)
    .sort((a, b) => b[1] - a[1] || naam(a[0]).localeCompare(naam(b[0])));

  return (
    <div className="border border-purple-200 bg-purple-50 rounded-xl px-3 py-2 space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => vul(actief ? actief.variant + 1 : 0)}
          className={`${knop} bg-purple-600 text-white hover:bg-purple-700`}
          title="Vult alle kwarten die nog niet zijn begonnen. Plekken in een half ingevuld kwart blijven staan."
        >
          {actief ? <Shuffle className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
          {actief ? 'Andere suggestie' : `Hele wedstrijd automatisch${open.length < wedstrijd.kwarten.length ? ` (kwart ${open.map(k => k.nummer).join(', ')})` : ''}`}
        </button>
        <label className="flex items-center gap-1.5 text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={metWissels}
            onChange={() => { const nieuw = !metWissels; setMetWissels(nieuw); if (actief) vul(actief.variant, nieuw); }}
            className="w-4 h-4"
          />
          wissels halverwege
        </label>
        {actief && (
          <span className="ml-auto flex items-center gap-1">
            <button
              onClick={() => { onPasWedstrijdAan(w => ({ ...w, kwarten: actief.voor })); setAuto(null); }}
              className={`${knop} bg-white border border-gray-300 text-blue-700`}
            >
              <Undo2 className="w-4 h-4" />Ongedaan
            </button>
            <button onClick={() => setAuto(null)} aria-label="Sluit uitleg" className="p-2 rounded-lg">
              <X className="w-4 h-4" />
            </button>
          </span>
        )}
      </div>

      {actief && (
        <div className="text-xs text-purple-900 space-y-1.5">
          <ul className="space-y-0.5">
            {actief.resultaat.uitleg.map(({ nummer, regels }) => {
              const kort = regels.filter(r => /^(🪑|🧤|🔄)/u.test(r));
              return (
                <li key={nummer}>
                  <strong>Kwart {nummer}:</strong> {kort.length ? kort.join(' · ') : 'iedereen speelt'}
                </li>
              );
            })}
          </ul>
          <p>
            <strong>Speeltijd:</strong>{' '}
            {speeltijd.map(([id, m]) => `${naam(id)} ${formatMin(m)}`).join(' · ')}
          </p>
        </div>
      )}
    </div>
  );
}
