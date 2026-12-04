import { GEVOEL_BIJ_KWART, Wedstrijd } from '../types';
import { telEvaluatie } from '../utils/observaties';

/** De evaluaties van alle kwarten samengevat tot één beeld van de wedstrijd. */
export default function WedstrijdTerugblik({ wedstrijd }: { wedstrijd: Wedstrijd }) {
  const punten = telEvaluatie([wedstrijd]);
  const gevoelens = wedstrijd.kwarten.map(k => GEVOEL_BIJ_KWART.find(g => k.observaties?.includes(g.id)));

  if (punten.length === 0 && !gevoelens.some(Boolean)) {
    return (
      <p className="text-sm text-gray-600">
        Nog geen evaluatie. Vul die per kwart in, dan verschijnt hier wat er goed ging en wat beter kan.
      </p>
    );
  }

  const groepen = [
    {
      titel: '👍 Ging goed',
      stijl: 'border-green-500 text-green-800',
      punten: punten.filter(p => p.goed > p.beter).sort((a, b) => b.goed - a.goed).map(p => ({ label: p.label, aantal: `${p.goed}x` }))
    },
    {
      titel: '🔧 Kan beter',
      stijl: 'border-orange-500 text-orange-800',
      punten: punten.filter(p => p.beter > p.goed).map(p => ({ label: p.label, aantal: `${p.beter}x` }))
    },
    {
      titel: '↔️ Wisselend',
      stijl: 'border-gray-400 text-gray-700',
      punten: punten.filter(p => p.goed === p.beter).map(p => ({ label: p.label, aantal: `${p.goed}x goed, ${p.beter}x beter` }))
    }
  ].filter(g => g.punten.length > 0);

  return (
    <div className="space-y-3">
      {gevoelens.some(Boolean) && (
        <div className="grid grid-cols-4 gap-2 text-center">
          {wedstrijd.kwarten.map((kwart, i) => (
            <div key={kwart.nummer} className="bg-white border border-gray-200 rounded-lg py-2">
              <div className="text-xs text-gray-600">Kwart {kwart.nummer}</div>
              <div className="text-2xl leading-tight" aria-hidden="true">{gevoelens[i]?.emoji ?? '–'}</div>
              <div className="text-xs font-semibold text-gray-700">{gevoelens[i]?.label ?? 'Geen'}</div>
            </div>
          ))}
        </div>
      )}

      {groepen.map(groep => (
        <div key={groep.titel} className={`bg-white border-l-4 rounded p-3 ${groep.stijl}`}>
          <h3 className="text-sm font-bold mb-1">{groep.titel}</h3>
          <ul className="text-sm text-gray-800 flex flex-wrap gap-x-4 gap-y-1">
            {groep.punten.map(p => (
              <li key={p.label}>
                <span className="font-semibold">{p.label}</span> <span className="text-gray-600">{p.aantal}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
