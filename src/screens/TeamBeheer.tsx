import { ReactNode, useState, useEffect, useRef } from 'react';
import { MoreVertical, Plus, Star, Trash2, Users2 } from 'lucide-react';
import { Speler, CoachInvite, LeeftijdId } from '../types';
import CoachBeheer from './CoachBeheer';
import { formatMin, LEEFTIJDEN } from '../utils/speeltijd';
import { getTeam } from '../firebase/firebaseService';
import { laadTeamInfo, TeamInfo } from '../utils/teamData';
import { volledigeTeamNaam } from '../utils/formatters';

interface TeamBeheerProps {
  // Team Data
  teamId: string | null;
  clubNaam: string;
  teamNaam: string;
  onUpdateClubNaam: (naam: string) => void;
  onUpdateTeamNaam: (naam: string) => void;

  // Spelers
  spelers: Speler[];
  onVoegSpelerToe: (naam: string, type?: 'vast' | 'gast', team?: string) => void;
  onVerwijderSpeler: (id: number) => void;
  vasteKeeperId?: number | null;
  onKiesVasteKeeper?: (spelerId: number | null) => Promise<void>;

  // Leeftijd
  leeftijd?: LeeftijdId | null;
  onKiesLeeftijd?: (leeftijd: LeeftijdId | null) => Promise<void>;

  // Agenda met geplande wedstrijden
  agendaInstelling?: ReactNode;

  // Coach & Team Selection
  currentCoach?: any;
  teamIds?: string[];
  teams?: TeamInfo[];  // ✨ NEW: From App.tsx (already loaded with team names)
  onSelectTeam?: (teamId: string) => void;
  onCreateTeam?: (clubNaam: string, teamNaam: string) => Promise<void>;
  onDeleteTeam?: (teamId: string) => Promise<void>;
  standaardTeamId?: string | null;
  onMaakStandaardTeam?: (teamId: string) => Promise<void>;

  // ✨ NEW: Coach Beheer props (v3.1)
  pendingInvites?: CoachInvite[];
  teamCoaches?: any[];
  onRevokeInvite?: (inviteId: string) => Promise<void>;
  onRemoveCoach?: (coachUid: string) => Promise<void>;
}

export default function TeamBeheer({
  teamId,
  clubNaam,
  teamNaam,
  onUpdateClubNaam,
  onUpdateTeamNaam,
  spelers,
  onVoegSpelerToe,
  onVerwijderSpeler,
  vasteKeeperId,
  onKiesVasteKeeper,
  leeftijd,
  onKiesLeeftijd,
  agendaInstelling,
  currentCoach,
  teamIds = [],
  teams = [],
  onSelectTeam,
  onCreateTeam,
  onDeleteTeam,
  standaardTeamId,
  onMaakStandaardTeam,
  // ✨ NEW destructuring:
  pendingInvites = [],
  teamCoaches = [],
  onRevokeInvite,
  onRemoveCoach
}: TeamBeheerProps) {
  const [activeTab, setActiveTab] = useState<'vast' | 'gast' | 'coaches'>('vast');
  const [nieuwSpelerNaam, setNieuwSpelerNaam] = useState('');
  const [nieuwGastTeam, setNieuwGastTeam] = useState('');
  const [invoerFout, setInvoerFout] = useState('');
  const [laatstToegevoegd, setLaatstToegevoegd] = useState('');
  const naamInputRef = useRef<HTMLInputElement>(null);
  const gastTeamInputRef = useRef<HTMLInputElement>(null);
  
  // ✅ Modal state - controleer door user (geen auto-open)
  const [createTeamModal, setCreateTeamModal] = useState(false);
  const [newClubNaam, setNewClubNaam] = useState('');
  const [newTeamNaam, setNewTeamNaam] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [standaardOpslaan, setStandaardOpslaan] = useState(false);
  const [keeperOpslaan, setKeeperOpslaan] = useState(false);
  const [menuVoor, setMenuVoor] = useState<number | null>(null);
  const [teVerwijderen, setTeVerwijderen] = useState<Speler | null>(null);

  const bevestigVerwijderen = () => {
    if (teVerwijderen) {
      onVerwijderSpeler(teVerwijderen.id);
      setTeVerwijderen(null);
    }
  };
  const [leeftijdOpslaan, setLeeftijdOpslaan] = useState(false);

  // Filter spelers
  const vasteSpelers = spelers.filter(s => s.type !== 'gast');
  const gastSpelers = spelers.filter(s => s.type === 'gast');

  // ✅ NEW: Open modal automatisch als geen team EN geen teams beschikbaar
  useEffect(() => {
    if (!teamId && teamIds.length === 0) {
      console.log('⚠️ Geen team, open create modal automatisch');
      setCreateTeamModal(true);
    }
  }, [teamId, teamIds]);

  const handleVoegSpelerToe = () => {
    const naam = nieuwSpelerNaam.trim().replace(/\s+/g, ' ');
    if (!naam) return;

    const bestaatAl = spelers.some(s => s.naam.trim().toLowerCase() === naam.toLowerCase());
    if (bestaatAl) {
      setInvoerFout(`${naam} staat al in de lijst.`);
      return;
    }

    if (activeTab === 'vast') {
      onVoegSpelerToe(naam, 'vast');
    } else {
      const team = nieuwGastTeam.trim();
      if (!team) {
        setInvoerFout('Vul ook het team of de club van de gastspeler in.');
        return;
      }
      onVoegSpelerToe(naam, 'gast', team);
    }

    setNieuwSpelerNaam('');
    setNieuwGastTeam('');
    setInvoerFout('');
    setLaatstToegevoegd(naam);
    // Focus terug naar het naamveld zodat je meteen de volgende kunt typen
    naamInputRef.current?.focus();
  };

  const wisselTab = (tab: 'vast' | 'gast') => {
    setActiveTab(tab);
    setNieuwSpelerNaam('');
    setNieuwGastTeam('');
    setInvoerFout('');
    setLaatstToegevoegd('');
  };

  const handleMaakStandaard = async () => {
    if (!teamId || !onMaakStandaardTeam) return;
    setStandaardOpslaan(true);
    await onMaakStandaardTeam(teamId);
    setStandaardOpslaan(false);
  };

  const handleKiesKeeper = async (spelerId: number | null) => {
    if (!onKiesVasteKeeper) return;
    setKeeperOpslaan(true);
    await onKiesVasteKeeper(spelerId);
    setKeeperOpslaan(false);
  };

  const handleKiesLeeftijd = async (nieuweLeeftijd: LeeftijdId | null) => {
    if (!onKiesLeeftijd) return;
    setLeeftijdOpslaan(true);
    await onKiesLeeftijd(nieuweLeeftijd);
    setLeeftijdOpslaan(false);
  };

  const handleCreateTeam = async () => {
    if (!newClubNaam.trim() || !newTeamNaam.trim()) {
      alert('Voer zowel club naam als team naam in');
      return;
    }

    if (!onCreateTeam) {
      alert('Fout: createTeam functie niet beschikbaar');
      return;
    }

    try {
      setIsCreating(true);
      await onCreateTeam(newClubNaam, newTeamNaam);
      console.log('✅ Team aangemaakt, modal sluit');
      setCreateTeamModal(false);
      setNewClubNaam('');
      setNewTeamNaam('');
    } catch (error) {
      console.error('Error creating team:', error);
      alert('Fout bij aanmaken team: ' + error);
    } finally {
      setIsCreating(false);
    }
  };

  // ✅ Modal toont ALLEEN als user op "+ Nieuw Team" klikt
  if (createTeamModal) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
          <div className="border-b border-gray-200 p-5">
            <h2 className="text-xl font-bold text-gray-900">Maak Een Nieuw Team Aan</h2>
            <p className="text-sm text-blue-600 mt-2">Voeg een extra team toe</p>
          </div>

          <div className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Club Naam</label>
              <input
                type="text"
                value={newClubNaam}
                onChange={(e) => setNewClubNaam(e.target.value)}
                placeholder="Bijv: VV Club"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Team Naam</label>
              <input
                type="text"
                value={newTeamNaam}
                onChange={(e) => setNewTeamNaam(e.target.value)}
                placeholder="Bijv: Team B"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="bg-blue-50 rounded-lg p-3 text-sm text-blue-700">
              <p>💡 Na aanmaken kan je spelers toevoegen en wedstrijden maken.</p>
            </div>
          </div>

          <div className="p-6 bg-gray-50 border-t-2 border-gray-200 flex gap-2">
            <button
              onClick={() => {
                setCreateTeamModal(false);
                setNewClubNaam('');
                setNewTeamNaam('');
              }}
              className="flex-1 px-4 py-3 bg-gray-400 text-white rounded-lg hover:bg-gray-500 font-bold transition-colors"
            >
              Annuleren
            </button>
            <button
              onClick={handleCreateTeam}
              disabled={isCreating}
              className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isCreating ? '⏳ Aanmaken...' : '✅ Maak Team'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ========== 0. TEAM SELECTOR SECTION - COMPACT ========== */}
      {teamIds.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 shadow-sm">
          <label className="text-sm font-semibold text-gray-700 block mb-2 flex items-center gap-2">
            <Users2 className="w-5 h-5 text-gray-500" />
            Selecteer Team:
          </label>
          
          {/* ✨ Uniform Layout: Dropdown + Button (compact on mobile & desktop) */}
          <div className="flex items-center gap-2">
            {/* Dropdown - flex-1 takes remaining space */}
            <div className="relative flex-1">
              <select
                value={teamId || ''}
                onChange={(e) => {
                  console.log('🟢 Selected team:', e.target.value);
                  onSelectTeam?.(e.target.value);
                }}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white hover:bg-gray-50 font-medium text-left transition-colors appearance-none cursor-pointer pr-10"
              >
                <option value="">-- Kies een team --</option>
                  {teams.map(team => (
                    <option key={team.teamId} value={team.teamId}>
                      {volledigeTeamNaam(team.clubNaam ?? '', team.teamNaam)}{teamIds.length > 1 && team.teamId === standaardTeamId ? ' ★' : ''}
                    </option>
                  ))}
              </select>
              <div className="pointer-events-none absolute right-3 top-3 text-gray-500">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                </svg>
              </div>
            </div>

            {/* Create Team Button - WITH 3-TEAM LIMIT CHECK */}
            {(() => {
              const canCreateTeam = teamIds.length < 3;
              return (
                <button
                  onClick={() => setCreateTeamModal(true)}
                  disabled={!canCreateTeam}
                  title={!canCreateTeam ? "Je hebt het maximum van 3 teams bereikt" : "Maak nieuw team"}
                  className={`px-4 py-3 rounded-lg font-bold flex items-center gap-2 transition-colors whitespace-nowrap ${
                    canCreateTeam
                      ? 'bg-blue-600 text-white hover:bg-blue-700 cursor-pointer'
                      : 'bg-gray-400 text-gray-600 opacity-60 cursor-not-allowed'
                  }`}
                >
                  <Plus className="w-5 h-5" />
                  Nieuw
                </button>
              );
            })()}
          </div>

          {/* Standaardteam: opent na inloggen */}
          {teamIds.length > 1 && teamId && (
            teamId === standaardTeamId ? (
              <p className="mt-3 flex items-center gap-2 text-sm font-medium text-purple-700">
                <Star className="w-4 h-4 fill-current" />
                Dit is je standaardteam. Het opent na het inloggen.
              </p>
            ) : (
              <button
                onClick={handleMaakStandaard}
                disabled={standaardOpslaan}
                className="mt-3 px-4 py-2 flex items-center gap-2 text-sm font-semibold text-blue-700 bg-white border border-gray-300 rounded-lg hover:bg-purple-100 transition-colors disabled:opacity-50"
              >
                <Star className="w-4 h-4" />
                {standaardOpslaan ? 'Opslaan…' : 'Maak dit mijn standaardteam'}
              </button>
            )
          )}
        </div>
      )}

      {/* ========== 1. TEAM INFO ========== */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 shadow-sm">
        <h2 className="text-lg font-bold mb-4 text-gray-900">Team Instellingen</h2>

        {/* Club Naam */}
        <div className="mb-4">
          <label className="block text-sm font-semibold text-gray-700 mb-2">Club Naam</label>
          <input
            type="text"
            value={clubNaam}
            onChange={(e) => onUpdateClubNaam(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg font-medium focus:outline-none focus:border-blue-600"
            placeholder="Bijv: VV Club"
          />
        </div>

        {/* Team Naam */}
        <div className="mb-4">
          <label className="block text-sm font-semibold text-gray-700 mb-2">Team Naam</label>
          <input
            type="text"
            value={teamNaam}
            onChange={(e) => onUpdateTeamNaam(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg font-medium focus:outline-none focus:border-blue-600"
            placeholder="Bijv: Team A"
          />
        </div>

        {/* Leeftijd: bepaalt standaard speelveld en speeltijd */}
        <div className="mb-4">
          <label htmlFor="leeftijd" className="block text-sm font-semibold text-gray-700 mb-2">Leeftijd</label>
          <select
            id="leeftijd"
            value={leeftijd || ''}
            onChange={(e) => handleKiesLeeftijd((e.target.value || null) as LeeftijdId | null)}
            disabled={leeftijdOpslaan || !teamId}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white font-medium focus:outline-none focus:border-blue-600 disabled:opacity-50"
          >
            <option value="">Niet ingesteld</option>
            {(Object.keys(LEEFTIJDEN) as LeeftijdId[]).map(id => (
              <option key={id} value={id}>
                {id} – {LEEFTIJDEN[id].veld}, 4 × {formatMin(LEEFTIJDEN[id].minutenPerKwart)} min
              </option>
            ))}
            <option disabled>O13 en ouder – 11 tegen 11 (nog niet beschikbaar)</option>
          </select>
          <p className="text-xs text-gray-600 mt-1">
            Nieuwe wedstrijden krijgen dit speelveld en deze speeltijd als standaard. Per wedstrijd kun je afwijken.
          </p>
        </div>

        {agendaInstelling}

        {/* Team Info Display */}
        <div className="bg-white rounded-lg p-4 border border-gray-200 mb-4">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-gray-600">Club</p>
              <p className="text-lg font-bold text-blue-600">{clubNaam || 'Niet ingesteld'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-600">Team</p>
              <p className="text-lg font-bold text-blue-600">{teamNaam || 'Niet ingesteld'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-600">Spelers</p>
              <p className="text-lg font-bold text-blue-600">{spelers.length}</p>
            </div>
          </div>
        </div>

        {/* ✅ DELETE TEAM SECTION - Warning duidelijk, button subtiel rechts */}
        <div className="bg-red-50 border border-red-300 rounded-xl p-4">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-gray-700">
              ⚠️ Wil je dit team verwijderen? Dit kan niet ongedaan gemaakt worden.
            </p>
            <button
              onClick={() => {
                if (teamId && onDeleteTeam) {
                  onDeleteTeam(teamId);
                }
              }}
              className="px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-semibold transition-colors text-sm whitespace-nowrap flex-shrink-0"
              title="Verwijder dit team"
            >
              🗑️ Verwijder
            </button>
          </div>
        </div>
      </div>

      {/* ========== 2. SPELERSLIJST ========== */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 shadow-sm">
        <h2 className="text-lg font-bold mb-4 text-gray-900">Spelerslijst</h2>

        {/* TABS - segmented control, past ook op smalle schermen */}
        <div className="grid grid-cols-2 gap-1 p-1 mb-4 bg-gray-100 rounded-lg" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'vast'}
            onClick={() => wisselTab('vast')}
            className={`px-2 py-2 rounded-md font-semibold text-sm sm:text-base transition-colors truncate ${
              activeTab === 'vast'
                ? 'bg-white text-green-700 shadow-sm'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            ⚽ Vast ({vasteSpelers.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'gast'}
            onClick={() => wisselTab('gast')}
            className={`px-2 py-2 rounded-md font-semibold text-sm sm:text-base transition-colors truncate ${
              activeTab === 'gast'
                ? 'bg-white text-orange-700 shadow-sm'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            👤 Gast ({gastSpelers.length})
          </button>
        </div>

        {/* INVOER - een echt formulier: Enter / "Ga" op telefoon voegt toe */}
        <form
          onSubmit={(e) => { e.preventDefault(); handleVoegSpelerToe(); }}
          className="mb-4 p-3 sm:p-4 bg-gray-50 rounded-lg border border-gray-200 space-y-2"
        >
          <label htmlFor="nieuwe-speler" className="block text-sm font-semibold text-gray-700">
            {activeTab === 'vast' ? 'Nieuwe speler' : 'Nieuwe gastspeler'}
          </label>
          <div className="flex gap-2">
            <input
              id="nieuwe-speler"
              ref={naamInputRef}
              type="text"
              value={nieuwSpelerNaam}
              onChange={(e) => { setNieuwSpelerNaam(e.target.value); setInvoerFout(''); }}
              placeholder={activeTab === 'vast' ? 'Naam, bijv. Jan' : 'Naam, bijv. Jeroen'}
              autoComplete="off"
              autoCapitalize="words"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && activeTab === 'gast' && !nieuwGastTeam.trim()) {
                  e.preventDefault();
                  gastTeamInputRef.current?.focus();
                }
              }}
              enterKeyHint={activeTab === 'vast' ? 'done' : 'next'}
              className="flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
            {activeTab === 'vast' && (
              <button
                type="submit"
                disabled={!nieuwSpelerNaam.trim()}
                aria-label="Speler toevoegen"
                className="shrink-0 px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-bold flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus className="w-5 h-5" />
                <span className="hidden sm:inline">Toevoegen</span>
              </button>
            )}
          </div>

          {activeTab === 'gast' && (
            <div className="flex gap-2">
              <input
                ref={gastTeamInputRef}
                type="text"
                value={nieuwGastTeam}
                onChange={(e) => { setNieuwGastTeam(e.target.value); setInvoerFout(''); }}
                placeholder="Team/club, bijv. JO10-2"
                autoComplete="off"
                aria-label="Team of club van de gastspeler"
                enterKeyHint="done"
                className="flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-600"
              />
              <button
                type="submit"
                disabled={!nieuwSpelerNaam.trim() || !nieuwGastTeam.trim()}
                aria-label="Gastspeler toevoegen"
                className="shrink-0 px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-bold flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus className="w-5 h-5" />
                <span className="hidden sm:inline">Toevoegen</span>
              </button>
            </div>
          )}

          {invoerFout && <p className="text-sm text-red-600">{invoerFout}</p>}
          {laatstToegevoegd && !invoerFout && (
            <p className="text-sm text-green-700">✓ {laatstToegevoegd} toegevoegd</p>
          )}
        </form>

        {/* SPELERSLIJST DISPLAY */}
        <div className="space-y-2">
          {activeTab === 'vast' ? (
            <>
              {vasteSpelers.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p className="text-lg">Nog geen vaste spelers</p>
                  <p className="text-sm">Voeg hierboven je eerste speler toe!</p>
                </div>
              ) : (
                <>
                <p className="text-sm text-gray-600">
                  🧤 Heb je een vaste keeper? Klik dan bij die speler op ⋮ → "Maak keeper". Die staat in nieuwe wedstrijden automatisch in het doel. Niet verplicht.
                </p>
                {vasteSpelers.map(speler => (
                  <div
                    key={speler.id}
                    className="flex items-center justify-between p-4 bg-white border border-gray-300 rounded-lg hover:shadow-md transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{speler.id === vasteKeeperId ? '🧤' : '⚽'}</span>
                      <div>
                        <p className="font-bold text-gray-800">{speler.naam}</p>
                        <p className="text-xs text-gray-500">{speler.id === vasteKeeperId ? 'Vaste keeper' : 'Vaste speler'}</p>
                      </div>
                    </div>
                    {/* Meer-menu: keeper en verwijder */}
                    <div className="relative">
                      <button
                        onClick={() => setMenuVoor(menuVoor === speler.id ? null : speler.id)}
                        aria-label="Meer acties"
                        aria-haspopup="menu"
                        aria-expanded={menuVoor === speler.id}
                        className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                      >
                        <MoreVertical className="w-5 h-5" />
                      </button>
                      {menuVoor === speler.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setMenuVoor(null)} aria-hidden="true" />
                          <div role="menu" className="absolute right-0 mt-1 w-52 bg-white border border-gray-200 rounded-lg shadow-lg z-20 py-1">
                            <button
                              role="menuitem"
                              disabled={keeperOpslaan}
                              onClick={() => { setMenuVoor(null); handleKiesKeeper(speler.id === vasteKeeperId ? null : speler.id); }}
                              className="w-full px-3 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2 disabled:opacity-50"
                            >
                              <span className="w-4 text-center">🧤</span>
                              {speler.id === vasteKeeperId ? 'Niet meer vaste keeper' : 'Maak keeper'}
                            </button>
                            <button
                              role="menuitem"
                              onClick={() => { setMenuVoor(null); setTeVerwijderen(speler); }}
                              className="w-full px-3 py-2.5 text-left text-sm font-medium text-red-600 hover:bg-red-50 flex items-center gap-2"
                            >
                              <Trash2 className="w-4 h-4" />
                              Verwijder
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))}
                </>
              )}
            </>
          ) : (
            <>
              {gastSpelers.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p className="text-lg">Nog geen gastspelers</p>
                  <p className="text-sm">Voeg hierboven je eerste gastspeler toe!</p>
                </div>
              ) : (
                gastSpelers.map(speler => (
                  <div
                    key={speler.id}
                    className="flex items-center justify-between p-4 bg-orange-50 border border-orange-200 rounded-lg transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">👤</span>
                      <div>
                        <p className="font-bold text-gray-800">{speler.naam}</p>
                        <p className="text-xs text-gray-600">Gast uit: {speler.team || 'Onbekend'}</p>
                      </div>
                    </div>
                    {/* Meer-menu: verwijder */}
                    <div className="relative">
                      <button
                        onClick={() => setMenuVoor(menuVoor === speler.id ? null : speler.id)}
                        aria-label="Meer acties"
                        aria-haspopup="menu"
                        aria-expanded={menuVoor === speler.id}
                        className="p-2 rounded-lg text-gray-500 hover:bg-orange-100 hover:text-gray-700"
                      >
                        <MoreVertical className="w-5 h-5" />
                      </button>
                      {menuVoor === speler.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setMenuVoor(null)} aria-hidden="true" />
                          <div role="menu" className="absolute right-0 mt-1 w-44 bg-white border border-gray-200 rounded-lg shadow-lg z-20 py-1">
                            <button
                              role="menuitem"
                              onClick={() => { setMenuVoor(null); setTeVerwijderen(speler); }}
                              className="w-full px-3 py-2.5 text-left text-sm font-medium text-red-600 hover:bg-red-50 flex items-center gap-2"
                            >
                              <Trash2 className="w-4 h-4" />
                              Verwijder
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </>
          )}
        </div>
      </div>

      {/* ========== 3. COACHES MANAGEMENT ========== */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 shadow-sm mt-6">
        <CoachBeheer
          teamId={teamId || ''}
          teamNaam={teamNaam}
          clubNaam={clubNaam}
          currentCoach={currentCoach}
          pendingInvites={pendingInvites}
          teamCoaches={teamCoaches}
          onRevokeInvite={onRevokeInvite || (async () => {})}
          onRemoveCoach={onRemoveCoach || (async () => {})}
        />
      </div>

      {/* Bevestiging speler verwijderen */}
      {teVerwijderen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-sm w-full">
            <div className="bg-red-50 border-b-2 border-red-300 p-4 flex items-start gap-3">
              <span className="text-3xl">⚠️</span>
              <div>
                <h3 className="text-lg font-bold text-red-800">Speler verwijderen?</h3>
                <p className="text-sm text-red-700 mt-1">Dit kan niet ongedaan gemaakt worden!</p>
              </div>
            </div>

            <div className="p-4">
              <div className="bg-gray-50 rounded-lg p-3 mb-4">
                <div className="text-sm text-gray-600 mb-2">
                  <span className="font-semibold">Naam:</span> {teVerwijderen.naam}
                </div>
                <div className="text-sm text-gray-600">
                  <span className="font-semibold">Type:</span>{' '}
                  {teVerwijderen.type === 'gast'
                    ? `Gastspeler (${teVerwijderen.team || 'Onbekend'})`
                    : teVerwijderen.id === vasteKeeperId ? 'Vaste keeper' : 'Vaste speler'}
                </div>
              </div>
              <p className="text-sm text-gray-700 mb-4">
                Weet je zeker dat je deze speler wilt verwijderen?
              </p>
            </div>

            <div className="p-4 bg-gray-50 border-t-2 border-gray-200 flex gap-2">
              <button
                onClick={() => setTeVerwijderen(null)}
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
