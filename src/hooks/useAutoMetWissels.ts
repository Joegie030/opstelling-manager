import { useEffect, useState } from 'react';

const SLEUTEL = 'autoMetWissels';
const EVENT = 'autoMetWissels';

/** Of de automatische opstelling wissels halverwege plant. Bewaard op dit apparaat, gelijk in alle knoppen. */
export function useAutoMetWissels(): [boolean, (waarde: boolean) => void] {
  const [waarde, setWaarde] = useState(() => localStorage.getItem(SLEUTEL) === 'ja');
  useEffect(() => {
    const lees = () => setWaarde(localStorage.getItem(SLEUTEL) === 'ja');
    window.addEventListener(EVENT, lees);
    return () => window.removeEventListener(EVENT, lees);
  }, []);
  const zet = (nieuw: boolean) => {
    localStorage.setItem(SLEUTEL, nieuw ? 'ja' : 'nee');
    setWaarde(nieuw);
    window.dispatchEvent(new Event(EVENT));
  };
  return [waarde, zet];
}
