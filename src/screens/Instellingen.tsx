import { useAutoMetWissels } from '../hooks/useAutoMetWissels';

interface Props {
  clubNaam: string;
  teamNaam: string;
  onUpdateClubNaam: (naam: string) => void;
  onUpdateTeamNaam: (naam: string) => void;
}

export default function Instellingen({
  clubNaam,
  teamNaam,
  onUpdateClubNaam,
  onUpdateTeamNaam
}: Props) {
  const [metWissels, setMetWissels] = useAutoMetWissels();
  return (
    <div className="space-y-6">
      <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Instellingen</h2>

      {/* Club & Team Info */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
        <h3 className="text-lg font-bold text-gray-900">
          Club & Team Info
        </h3>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Club Naam
          </label>
          <input
            type="text"
            value={clubNaam}
            onChange={(e) => onUpdateClubNaam(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg text-base focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="Bijv. VV Amsterdam"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Team Naam
          </label>
          <input
            type="text"
            value={teamNaam}
            onChange={(e) => onUpdateTeamNaam(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg text-base focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="Bijv. F1 - Oranje"
          />
        </div>
      </div>

      {/* Automatische opstelling */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
        <h3 className="text-lg font-bold text-gray-900">Automatische opstelling</h3>
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={metWissels}
            onChange={() => setMetWissels(!metWissels)}
            className="mt-1 w-5 h-5"
          />
          <span className="text-sm text-gray-700">
            <strong className="block text-gray-900">Wissels halverwege plannen</strong>
            Wie anders een heel kwart op de bank zit, komt halverwege erin voor de speler met de meeste minuten.
            Geldt op dit apparaat.
          </span>
        </label>
      </div>

      {/* Back-up: nog niet beschikbaar */}
      <div className="bg-white border border-dashed border-gray-300 rounded-xl p-4 sm:p-5 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-gray-600">Back-up</h3>
          <span className="px-3 py-1 bg-gray-200 text-gray-700 rounded-full text-xs font-semibold whitespace-nowrap">
            Misschien later
          </span>
        </div>
        <p className="text-sm text-gray-600">
          Een back-up downloaden en terugzetten kan nu niet. Mogelijk komt deze functie in de toekomst.
        </p>
      </div>

      {/* Info sectie */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
        <h3 className="text-lg font-bold text-gray-900">Info</h3>
        <div className="text-sm text-gray-700 space-y-2">
          <p>
            <strong>Versie:</strong> 1.0
          </p>
          <p>
            <strong>Opslag:</strong> Online, gekoppeld aan je team. Je hebt internet nodig om wijzigingen op te slaan.
          </p>
        </div>
      </div>
    </div>
  );
}
