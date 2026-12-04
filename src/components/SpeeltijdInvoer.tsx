import { useEffect, useState } from 'react';
import { formatMin, leesMinuten } from '../utils/speeltijd';

interface Props {
  minuten: number;
  standaardMinuten: number;
  aantalKwarten: number;
  onWijzig: (minuten: number) => void;
}

export default function SpeeltijdInvoer({ minuten, standaardMinuten, aantalKwarten, onWijzig }: Props) {
  // Eigen tekst, zodat je het veld tijdens het typen leeg kunt maken
  const [tekst, setTekst] = useState(formatMin(minuten));
  useEffect(() => setTekst(formatMin(minuten)), [minuten]);

  const bevestig = () => {
    const nieuw = leesMinuten(tekst);
    if (nieuw === null) setTekst(formatMin(minuten));
    else if (nieuw !== minuten) onWijzig(nieuw);
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <label htmlFor="speeltijd" className="font-medium text-gray-700">Speeltijd per kwart:</label>
      <input
        id="speeltijd"
        type="text"
        inputMode="decimal"
        value={tekst}
        onChange={(e) => setTekst(e.target.value)}
        onBlur={bevestig}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="w-16 px-2 py-2 border-2 border-gray-300 rounded-lg text-center font-medium"
      />
      <span className="text-gray-600">min (totaal {formatMin(minuten * aantalKwarten)} min)</span>
      {minuten !== standaardMinuten && (
        <button
          onClick={() => onWijzig(standaardMinuten)}
          className="px-3 py-1.5 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors"
        >
          Standaard: {formatMin(standaardMinuten)} min
        </button>
      )}
    </div>
  );
}
