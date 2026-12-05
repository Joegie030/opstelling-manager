import { useEffect, useState } from 'react';
import { AlertCircle, Check, Loader, WifiOff } from 'lucide-react';
import { OpslagStatus } from '../hooks/useWedstrijden';

interface Props {
  status: OpslagStatus;
  onOpnieuw: () => void;
}

const VERBERG_OPGESLAGEN_NA_MS = 3000;

export default function OpslagMelding({ status, onOpnieuw }: Props) {
  const [verborgen, setVerborgen] = useState(false);

  useEffect(() => {
    setVerborgen(false);
    if (status !== 'opgeslagen') return;
    const timer = setTimeout(() => setVerborgen(true), VERBERG_OPGESLAGEN_NA_MS);
    return () => clearTimeout(timer);
  }, [status]);

  if (status === 'rust' || verborgen) return null;

  const basis = 'fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 px-4 py-2 rounded-lg shadow-lg text-sm font-medium';

  if (status === 'fout') {
    return (
      <div role="alert" className={`${basis} bg-red-600 text-white`}>
        <AlertCircle className="w-4 h-4" />
        Opslaan mislukt
        <button onClick={onOpnieuw} className="ml-2 px-3 py-1 bg-white text-red-700 rounded font-semibold">
          Opnieuw
        </button>
      </div>
    );
  }

  if (status === 'offline') {
    return (
      <div role="alert" className={`${basis} bg-orange-500 text-white`}>
        <WifiOff className="w-4 h-4" />
        Geen verbinding: nog niet opgeslagen. Laat de app open.
      </div>
    );
  }

  return (
    <div role="status" className={`${basis} bg-white text-gray-700 border border-gray-200`}>
      {status === 'opslaan' ? (
        <>
          <Loader className="w-4 h-4 animate-spin text-blue-500" />
          Opslaan…
        </>
      ) : (
        <>
          <Check className="w-4 h-4 text-green-600" />
          Opgeslagen
        </>
      )}
    </div>
  );
}
