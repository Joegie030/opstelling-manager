import { Wedstrijd } from '../types';
import { getWedstrijdStatus, WedstrijdStatus } from '../utils/fase';

const LABELS: Record<WedstrijdStatus, { tekst: string; kleur: string }> = {
  gepland: { tekst: 'Gepland', kleur: 'bg-blue-100 text-blue-800' },
  live: { tekst: '● Live', kleur: 'bg-green-100 text-green-800' },
  rust: { tekst: 'Rust', kleur: 'bg-green-100 text-green-800' },
  'niet-afgerond': { tekst: 'Niet afgerond', kleur: 'bg-amber-100 text-amber-800' },
  afgerond: { tekst: '✓ Afgerond', kleur: 'bg-gray-200 text-gray-800' },
  afgelast: { tekst: '🚫 Afgelast', kleur: 'bg-red-100 text-red-800' }
};

/** Klein label met de status van de wedstrijd. */
export default function WedstrijdStatusLabel({ wedstrijd }: { wedstrijd: Wedstrijd }) {
  const { tekst, kleur } = LABELS[getWedstrijdStatus(wedstrijd)];
  return <span className={`px-2 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${kleur}`}>{tekst}</span>;
}
