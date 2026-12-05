import { useState } from 'react';
import { Sparkles } from 'lucide-react';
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

const link = 'px-1.5 py-1 rounded-lg font-semibold text-purple-700 hover:bg-purple-50 whitespace-nowrap';

/** Eén regel om alle kwarten in te vullen die nog niet zijn begonnen. */
export default function AutoWedstrijd({ wedstrijd, wedstrijden, spelers, vasteKeeperId, onPasWedstrijdAan }: Props) {
  const [metWissels] = useAutoMetWissels();
  const [auto, setAuto] = useState<{ voor: Kwart[]; na: Kwart[]; variant: number; resultaat: AutoWedstrijdResultaat } | null>(null);
  const [toonUitleg, setToonUitleg] = useState(false);

  const open = wedstrijd.kwarten.filter(k => !k.klok);
  if (open.length === 0) return null;

  // Alleen actief zolang er daarna niets aan de kwarten is veranderd
  const actief = auto && wedstrijd.kwarten === auto.na ? auto : null;

  const vul = (variant: number) => {
    const voor = actief ? actief.voor : wedstrijd.kwarten;
    const resultaat = maakAutoWedstrijd({
      wedstrijd: { ...wedstrijd, kwarten: voor },
      wedstrijden,
      spelers,
      vasteKeeperId,
      metWissels,
      variant,
      vast: actief?.resultaat.vast
    });
    onPasWedstrijdAan(w => ({ ...w, kwarten: resultaat.kwarten }));
    setAuto({ voor, na: resultaat.kwarten, variant, resultaat });
  };

  if (!actief) {
    const deel = open.length < wedstrijd.kwarten.length ? ` (kwart ${open.map(k => k.nummer).join(', ')})` : '';
    return (
      <div className="flex justify-end -my-1">
        <button
          onClick={() => vul(0)}
          title="Vult alle kwarten die nog niet zijn begonnen, op speeltijd en favoriete positie. Wat je al invulde in een half gevuld kwart blijft staan."
          className={`${link} text-sm flex items-center gap-1`}
        >
          <Sparkles className="w-4 h-4" />Hele wedstrijd automatisch{deel}
        </button>
      </div>
    );
  }

  const naam = (id: string) => spelers.find(s => s.id.toString() === id)?.naam || '?';
  const minuten: Record<string, number> = {};
  (actief.na as Kwart[]).forEach(k => {
    Object.entries(getGespeeldeMinuten(k)).forEach(([id, m]) => { minuten[id] = (minuten[id] || 0) + m; });
  });
  const speeltijd: [string, number][] = Object.entries(minuten)
    .sort((a, b) => b[1] - a[1] || naam(a[0]).localeCompare(naam(b[0])));

  return (
    <div className="text-sm -my-1">
      <div className="flex flex-wrap items-center justify-end gap-x-1">
        <span className="mr-auto text-gray-600">✓ Ingevuld</span>
        <button onClick={() => setToonUitleg(!toonUitleg)} aria-expanded={toonUitleg} className={link}>
          Waarom?
        </button>
        <button onClick={() => vul(actief.variant + 1)} className={link}>Anders</button>
        <button
          onClick={() => { onPasWedstrijdAan(w => ({ ...w, kwarten: actief.voor })); setAuto(null); setToonUitleg(false); }}
          className={link}
        >
          Ongedaan
        </button>
      </div>

      {toonUitleg && (
        <div className="mt-1 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 text-xs text-gray-700 space-y-1.5">
          <ul className="space-y-0.5">
            {actief.resultaat.uitleg.map(({ nummer, regels }) => {
              const kort = regels.filter(r => /^(🪑|🧤|🔄)/u.test(r)).map(r => r.replace(/ \(\d+× keeper dit seizoen\)/, ''));
              return (
                <li key={nummer}>
                  <strong>Kwart {nummer}:</strong> {kort.length ? kort.join(' · ') : 'iedereen speelt'}
                </li>
              );
            })}
          </ul>
          <p>
            <strong>Speeltijd:</strong> {speeltijd.map(([id, m]) => `${naam(id)} ${formatMin(m)}`).join(' · ')}
          </p>
          <p className="text-gray-500">
            Wissels halverwege: {metWissels ? 'aan' : 'uit'} (aan te passen bij Instellingen)
          </p>
        </div>
      )}
    </div>
  );
}
