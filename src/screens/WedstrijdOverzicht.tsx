import { Ban, Copy, MoreVertical, Plus, RotateCcw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Wedstrijd } from '../types';
import { formatDag, getTypeNaam } from '../utils/formatters';
import { getVeldType, normaliseerFormatie } from '../utils/formaties';
import { getUitslag, isGespeeld } from '../utils/uitslag';
import { getActiefKwart, getWedstrijdFase, getWedstrijdStatus } from '../utils/fase';
import { GeplandeWedstrijd, isGewijzigdInAgenda, koppelAgenda } from '../utils/agenda';
import { AgendaStatus } from '../hooks/useAgenda';
import AgendaOverzicht from '../components/AgendaOverzicht';
import ThuisUitLabel from '../components/ThuisUitLabel';

interface WedstrijdOverzichtProps {
  wedstrijden: Wedstrijd[];
  teamNaam: string;
  onNieuweWedstrijd: () => void;
  onBekijk: (wedstrijd: Wedstrijd) => void;
  onKopieer: (wedstrijd: Wedstrijd) => void;
  onVerwijder: (id: number) => void;
  onZetAfgelast: (id: number, afgelast: boolean) => void;
  gepland: GeplandeWedstrijd[];
  agendaStatus: AgendaStatus;
  agendaNietsHerkend: boolean;
  onVernieuwAgenda: () => void;
  onMaakUitAgenda: (gepland: GeplandeWedstrijd) => void;
  onNeemAgendaOver: (wedstrijdId: number, gepland: GeplandeWedstrijd) => void;
}

const opMoment = (w: Wedstrijd) => `${w.datum} ${w.tijd || ''}`;

export default function WedstrijdOverzicht({
  wedstrijden,
  teamNaam,
  onNieuweWedstrijd,
  onBekijk,
  onKopieer,
  onVerwijder,
  onZetAfgelast,
  gepland,
  agendaStatus,
  agendaNietsHerkend,
  onVernieuwAgenda,
  onMaakUitAgenda,
  onNeemAgendaOver,
}: WedstrijdOverzichtProps) {
  const [verwijderModal, setVerwijderModal] = useState<{ open: boolean; wedstrijd: Wedstrijd | null }>({
    open: false,
    wedstrijd: null
  });

  // Filter state
  const [typeFilter, setTypeFilter] = useState<'all' | 'competitie' | 'oefenwedstrijd'>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [menuVoor, setMenuVoor] = useState<number | null>(null);

  // Een wedstrijd die bezig is, staat altijd bovenaan, ongeacht datum of filter
  const isBezig = (w: Wedstrijd) => {
    const fase = getWedstrijdFase(w);
    return fase === 'live' || fase === 'rust';
  };
  const liveWedstrijden = wedstrijden.filter(isBezig);

  // Filter wedstrijden op type
  const gefilterdWedstrijden = wedstrijden.filter(w => {
    if (isBezig(w)) return false;
    if (typeFilter === 'all') return true;
    return w.type === typeFilter;
  });

  const komendWedstrijden = gefilterdWedstrijden
    .filter(w => !isGespeeld(w))
    .sort((a, b) => opMoment(a).localeCompare(opMoment(b)));

  // Voorbij, maar zonder tegenstander en zonder uitslag: nooit goed ingevuld
  const isConcept = (w: Wedstrijd) => !w.isAfgelast && !w.tegenstander?.trim() && !getUitslag(w);

  const gespeeld = gefilterdWedstrijden
    .filter(w => isGespeeld(w))
    .sort((a, b) => opMoment(b).localeCompare(opMoment(a)));
  const conceptWedstrijden = gespeeld.filter(isConcept);
  const gespeeldeWedstrijden = gespeeld.filter(w => !isConcept(w));

  const { nieuw, bijWedstrijd } = koppelAgenda(gepland, wedstrijden);

  const openVerwijderModal = (wedstrijd: Wedstrijd) => {
    setVerwijderModal({ open: true, wedstrijd });
  };

  const closeVerwijderModal = () => {
    setVerwijderModal({ open: false, wedstrijd: null });
  };

  const bevestigVerwijderen = () => {
    if (verwijderModal.wedstrijd) {
      onVerwijder(verwijderModal.wedstrijd.id);
      closeVerwijderModal();
    }
  };

  const WedstrijdCard = ({ wedstrijd, isConcept = false, isLive = false }: { wedstrijd: Wedstrijd; isConcept?: boolean; isLive?: boolean }) => {
    const isThuis = wedstrijd.thuisUit !== 'uit';
    const fase = getWedstrijdFase(wedstrijd);
    const kwartNummer = wedstrijd.kwarten[getActiefKwart(wedstrijd)]?.nummer ?? 1;
    // Live altijd een stand, ook bij 0 – 0
    const uitslag = getUitslag(wedstrijd) ?? (isLive ? { eigen: 0, tegen: 0, tekst: '0 – 0' } : null);
    const inAgenda = bijWedstrijd.get(wedstrijd.id);
    const menuOpen = menuVoor === wedstrijd.id;
    const resultaat = !uitslag ? null : uitslag.eigen > uitslag.tegen ? 'W' : uitslag.eigen < uitslag.tegen ? 'V' : 'G';
    const uitslagKleur = resultaat === 'W' ? 'bg-green-600' : resultaat === 'V' ? 'bg-red-600' : 'bg-gray-600';
    const afgelast = !!wedstrijd.isAfgelast;
    const streepKleur =
      afgelast ? 'border-l-gray-300'
      : isLive ? 'border-l-green-500'
      : isConcept ? 'border-l-amber-400'
      : resultaat === 'W' ? 'border-l-green-500'
      : resultaat === 'V' ? 'border-l-red-500'
      : resultaat === 'G' ? 'border-l-gray-400'
      : 'border-l-blue-400';
    const resultaatNaam = resultaat === 'W' ? 'gewonnen' : resultaat === 'V' ? 'verloren' : resultaat === 'G' ? 'gelijkgespeeld' : '';

    const eigenTeam = <span className="font-bold text-blue-600 truncate">{teamNaam}</span>;
    const tegenstander = (
      <span className={`font-bold truncate ${wedstrijd.tegenstander ? 'text-gray-800' : 'text-gray-400 italic font-semibold'}`}>
        {wedstrijd.tegenstander || 'Tegenstander?'}
      </span>
    );

    return (
      <div className={`relative min-w-0 bg-white border border-gray-200 border-l-4 ${streepKleur} rounded-xl shadow-sm`}>
        {/* De hele kaart opent de wedstrijd */}
        <button
          onClick={() => onBekijk(wedstrijd)}
          className="w-full text-left p-3 pr-12 rounded-xl hover:bg-gray-50 active:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          aria-label={`Bekijk wedstrijd ${formatDag(wedstrijd.datum) || wedstrijd.datum}${wedstrijd.tegenstander ? ` tegen ${wedstrijd.tegenstander}` : ''}${resultaatNaam ? `, ${resultaatNaam}` : ''}`}
        >
          {/* Rij 1: datum · tijd · thuis/uit · type */}
          <div className="flex items-center gap-x-1.5 gap-y-1 flex-wrap text-xs text-gray-600 mb-1.5">
            {isLive && (
              <span className="font-bold text-green-700 whitespace-nowrap">
                {fase === 'live' ? `● Live · kwart ${kwartNummer}` : `Rust · na kwart ${kwartNummer - 1}`}
              </span>
            )}
            <span className="font-semibold text-gray-700">
              {formatDag(wedstrijd.datum) || wedstrijd.datum}{wedstrijd.tijd && ` · ${wedstrijd.tijd}`}
            </span>
            <ThuisUitLabel isThuis={isThuis} />
            {wedstrijd.type && <span className="whitespace-nowrap">{getTypeNaam(wedstrijd.type)}</span>}
            {isConcept && (
              <span className="font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Concept</span>
            )}
            {afgelast && (
              <span className="font-semibold px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 whitespace-nowrap">Afgelast</span>
            )}
            {!isConcept && getWedstrijdStatus(wedstrijd) === 'niet-afgerond' && (
              <span className="font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 whitespace-nowrap">Niet afgerond</span>
            )}
          </div>

          {/* Rij 2: wie tegen wie (thuisploeg voorop) met uitslag */}
          <div className={`flex items-center gap-2 text-sm sm:text-base min-w-0 ${afgelast ? 'opacity-50 line-through' : ''}`}>
            {isThuis ? eigenTeam : tegenstander}
            {uitslag ? (
              <span className={`px-2 py-0.5 rounded text-white text-sm font-bold whitespace-nowrap flex-shrink-0 ${uitslagKleur}`}>
                {uitslag.tekst}
              </span>
            ) : (
              <span className="text-gray-400 text-xs font-medium flex-shrink-0">vs</span>
            )}
            {isThuis ? tegenstander : eigenTeam}
          </div>
        </button>

        {/* Meer-menu: kopieer en verwijder */}
        <div className="absolute top-1.5 right-1.5">
          <button
            onClick={() => setMenuVoor(menuOpen ? null : wedstrijd.id)}
            aria-label="Meer acties"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700"
          >
            <MoreVertical className="w-5 h-5" />
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuVoor(null)} aria-hidden="true" />
              <div role="menu" className="absolute right-0 mt-1 w-44 bg-white border border-gray-200 rounded-lg shadow-lg z-20 py-1">
                <button
                  role="menuitem"
                  onClick={() => { setMenuVoor(null); onKopieer(wedstrijd); }}
                  className="w-full px-3 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                >
                  <Copy className="w-4 h-4" />
                  Kopieer
                </button>
                <button
                  role="menuitem"
                  onClick={() => { setMenuVoor(null); onZetAfgelast(wedstrijd.id, !afgelast); }}
                  className="w-full px-3 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                >
                  {afgelast ? <RotateCcw className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                  {afgelast ? 'Gaat toch door' : 'Afgelast'}
                </button>
                <button
                  role="menuitem"
                  onClick={() => { setMenuVoor(null); openVerwijderModal(wedstrijd); }}
                  className="w-full px-3 py-2.5 text-left text-sm font-medium text-red-600 hover:bg-red-50 flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  Verwijder
                </button>
              </div>
            </>
          )}
        </div>

        {/* Datum of tijd is anders dan in de agenda */}
        {inAgenda && isGewijzigdInAgenda(wedstrijd, inAgenda) && (
          <div className="mx-3 mb-3 px-2 py-1.5 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between gap-2 text-xs sm:text-sm text-blue-900">
            <span>🗓️ Volgens de agenda: <strong>{formatDag(inAgenda.datum)}{inAgenda.tijd && ` · ${inAgenda.tijd}`}</strong></span>
            <button
              onClick={() => onNeemAgendaOver(wedstrijd.id, inAgenda)}
              className="px-2 py-1.5 bg-blue-600 text-white rounded font-semibold hover:bg-blue-700"
            >
              Overnemen
            </button>
          </div>
        )}
      </div>
    );
  };

  const Sectie = ({ titel, lijst, badge, concept = false, live = false }: { titel: string; lijst: Wedstrijd[]; badge: string; concept?: boolean; live?: boolean }) =>
    lijst.length === 0 ? null : (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <h3 className={`text-sm font-bold uppercase tracking-wide ${live ? 'text-green-700' : 'text-gray-500'}`}>{titel}</h3>
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${badge}`}>{lijst.length}</span>
        </div>
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          {lijst.map(w => <WedstrijdCard key={w.id} wedstrijd={w} isConcept={concept} isLive={live} />)}
        </div>
      </div>
    );

  return (
    <div className="space-y-5">
      {/* FILTER SECTION - COLLAPSIBLE */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex-1 text-xl sm:text-2xl font-bold text-gray-900">Wedstrijden</h2>
        {/* Filter toggle button - compact */}
        <button
          onClick={() => setFilterOpen(!filterOpen)}
          aria-expanded={filterOpen}
          className={`px-3 py-2 text-sm font-semibold rounded-lg border flex items-center gap-1.5 ${
            filterOpen || typeFilter !== 'all' ? 'bg-blue-50 border-blue-300 text-blue-700' : 'bg-white border-gray-300 text-gray-700'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          Filter
        </button>
        <button
          onClick={onNieuweWedstrijd}
          className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-semibold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Nieuw
        </button>
      </div>

      {/* Filter options - expandable */}
      {filterOpen && (
        <div className="bg-gray-100 border border-gray-300 rounded-lg p-2 flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-gray-600">Type:</span>
          <button
            onClick={() => setTypeFilter('all')}
            className={`text-xs px-2 py-1 rounded transition-colors ${
              typeFilter === 'all'
                ? 'bg-gray-600 text-white'
                : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            Alle
          </button>
          <button
            onClick={() => setTypeFilter('competitie')}
            className={`text-xs px-2 py-1 rounded transition-colors ${
              typeFilter === 'competitie'
                ? 'bg-gray-600 text-white'
                : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            🏆 Competitie
          </button>
          <button
            onClick={() => setTypeFilter('oefenwedstrijd')}
            className={`text-xs px-2 py-1 rounded transition-colors ${
              typeFilter === 'oefenwedstrijd'
                ? 'bg-gray-600 text-white'
                : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            🎯 Oefenwedstrijd
          </button>
        </div>
      )}

      <Sectie titel="● Live" lijst={liveWedstrijden} badge="bg-green-100 text-green-800" live />

      <AgendaOverzicht
        status={agendaStatus}
        nieuw={nieuw}
        nietsHerkend={agendaNietsHerkend}
        teamNaam={teamNaam}
        onVernieuw={onVernieuwAgenda}
        onMaakWedstrijd={onMaakUitAgenda}
      />

      <Sectie titel="Komend" lijst={komendWedstrijden} badge="bg-blue-100 text-blue-800" />
      <Sectie titel="Concepten" lijst={conceptWedstrijden} badge="bg-amber-100 text-amber-800" concept />
      <Sectie titel="Gespeeld" lijst={gespeeldeWedstrijden} badge="bg-gray-200 text-gray-700" />

      {/* Geen wedstrijden na filter */}
      {gefilterdWedstrijden.length === 0 && liveWedstrijden.length === 0 && (
        <div className="text-center py-12">
          <p className="text-gray-500 text-lg mb-4">Geen wedstrijden gevonden</p>
          <p className="text-gray-400 text-sm">
            {typeFilter === 'all' 
              ? 'Maak je eerste wedstrijd aan om te beginnen!' 
              : 'Geen wedstrijden met dit type. Probeer een ander filter.'}
          </p>
        </div>
      )}

      {/* BEVESTIGING MODAL - VERWIJDER WEDSTRIJD */}
      {verwijderModal.open && verwijderModal.wedstrijd && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-sm w-full">
            <div className="bg-red-50 border-b-2 border-red-300 p-4 flex items-start gap-3">
              <span className="text-3xl">⚠️</span>
              <div>
                <h3 className="text-lg font-bold text-red-800">Wedstrijd verwijderen?</h3>
                <p className="text-sm text-red-700 mt-1">Dit kan niet ongedaan gemaakt worden!</p>
              </div>
            </div>

            <div className="p-4">
              <div className="bg-gray-50 rounded-lg p-3 mb-4">
                <div className="text-sm text-gray-600 mb-2">
                  <span className="font-semibold">Veld:</span> {getVeldType(normaliseerFormatie(verwijderModal.wedstrijd.formatie))}
                </div>
                <div className="text-sm text-gray-600 mb-2">
                  <span className="font-semibold">Datum:</span> {formatDag(verwijderModal.wedstrijd.datum) || verwijderModal.wedstrijd.datum}
                </div>
                <div className="text-sm text-gray-600 mb-2">
                  <span className="font-semibold">Type:</span> {getTypeNaam(verwijderModal.wedstrijd.type)}
                </div>
                <div className="text-sm text-gray-600">
                  <span className="font-semibold">Tegenstander:</span> {verwijderModal.wedstrijd.tegenstander || '(Geen naam)'}
                </div>
              </div>
              <p className="text-sm text-gray-700 mb-4">
                Weet je zeker dat je deze wedstrijd wilt verwijderen?
              </p>
            </div>

            <div className="p-4 bg-gray-50 border-t-2 border-gray-200 flex gap-2">
              <button
                onClick={closeVerwijderModal}
                className="flex-1 px-4 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500 font-medium transition-colors"
              >
                Annuleren
              </button>
              <button
                onClick={bevestigVerwijderen}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium transition-colors flex items-center justify-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Verwijder
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
