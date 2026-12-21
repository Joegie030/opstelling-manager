import { Fragment, useState, useEffect, useRef } from 'react';
import { LogOut, Loader } from 'lucide-react';
import { Speler, Wedstrijd, Kwart, LeeftijdId, formaties, CoachInvite, Doelpunt, FormatieId } from './types';
import TeamBeheer from './screens/TeamBeheer.tsx';
import StatistiekenTabs from './screens/StatistiekenTabs';
import WedstrijdOverzicht from './screens/WedstrijdOverzicht.tsx';
import WedstrijdOpstelling from './screens/WedstrijdOpstelling.tsx';  
import Instellingen from './screens/Instellingen.tsx';
import AuthScreen from './screens/AuthScreen.tsx';
import CoachBeheer from './screens/CoachBeheer.tsx';
import AcceptInviteScreen from './screens/AcceptInviteScreen.tsx';
import { Navigation, DEFAULT_MENU_ITEMS } from './components/Navigation';
import { 
  getCurrentCoach, 
  logoutCoach, 
  Coach, 
  getTeam,
  getSpelers, 
  getWedstrijden,
  onWedstrijdenChange,
  saveSpelers, 
  saveTeamInfo,
  saveStandaardTeam,
  saveVasteKeeper,
  saveLeeftijd,
  saveAgendaUrl,
  createTeam,
  deleteTeam,
  deleteWedstrijd,
  deleteSpeler,
  inviteCoach,
  getInviteById,
  acceptInvite,
  revokeInvite,
  getTeamCoaches,
  removeCoachFromTeam,
  getPendingInvitesByTeam,
  isDemoActief
} from './firebase/firebaseService';
import { formatDag, getFormatieNaam, volledigeTeamNaam } from './utils/formatters';
import { bepaalStandaardTeam, laadTeamInfo, TeamInfo } from './utils/teamData';
import { normaliseerFormatie, verdeelFormaties, wijzigKwartFormatie } from './utils/formaties';
import { formatMin, getStandaardMinuten, LEEFTIJDEN } from './utils/speeltijd';
import { vulVasteKeeperIn } from './utils/keeper';
import { GeplandeWedstrijd, getGeplandeWedstrijden } from './utils/agenda';
import { useWedstrijden } from './hooks/useWedstrijden';
import { useAgenda } from './hooks/useAgenda';
import AgendaInstelling from './components/AgendaInstelling';
import OpslagMelding from './components/OpslagMelding';
import { isGespeeld } from './utils/uitslag';
import { getWedstrijdFase, zetAfgelast } from './utils/fase';
import WedstrijdLive from './screens/WedstrijdLive';

function App() {
  // Auth state
  const [currentCoach, setCurrentCoach] = useState<Coach | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // ✨ Team selectie (seizoenen verwijderd)
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [gekozenStandaardTeamId, setGekozenStandaardTeamId] = useState<string | null>(null);
  
  // ✨ NEW: Teams list with team names (for dropdown)
  const [teams, setTeams] = useState<TeamInfo[]>([]);
  const [teamsLoading, setTeamsLoading] = useState(false);

  // App state
  const [spelers, setSpelers] = useState<Speler[]>([]);
  const {
    wedstrijden,
    status: opslagStatus,
    toonWedstrijden,
    voegWedstrijdToe,
    updateWedstrijd,
    haalWedstrijdWeg,
    wisWedstrijden,
    vergeetTeam,
    slaNuOp,
    heeftOnopgeslagen
  } = useWedstrijden();
  const [teamDataLaden, setTeamDataLaden] = useState(false);
  const laatsteLaadbeurt = useRef(0);
  const [vasteKeeperId, setVasteKeeperId] = useState<number | null>(null);
  const vasteKeeper = spelers.find(s => s.id === vasteKeeperId && s.type !== 'gast');
  const [leeftijd, setLeeftijd] = useState<LeeftijdId | null>(null);
  const formatieKeuzes = verdeelFormaties(leeftijd && LEEFTIJDEN[leeftijd].veld);
  const [clubNaam, setClubNaam] = useState('');
  const [teamNaam, setTeamNaam] = useState('');
  const [huidigScherm, setHuidigScherm] = useState('wedstrijden');
  const [huidigeWedstrijdId, setHuidigeWedstrijdId] = useState<number | null>(null);
  const huidigeWedstrijd = wedstrijden.find(w => w.id === huidigeWedstrijdId) ?? null;
  const [agendaUrl, setAgendaUrl] = useState<string | null>(null);
  const { agenda, status: agendaStatus, vernieuw: vernieuwAgenda } = useAgenda(agendaUrl);
  // Afgelaste wedstrijden tellen niet mee in statistieken en in de verdeling van speeltijd en keepbeurten
  const doorgegaan = wedstrijden.filter(w => !w.isAfgelast);
  const gepland = agenda ? getGeplandeWedstrijden(agenda, clubNaam, teamNaam) : [];
  // Club + team samen, voor wedstrijdschermen en deelteksten
  const wedstrijdTeamNaam = volledigeTeamNaam(clubNaam, teamNaam);
  const [formatieModal, setFormatieModal] = useState(false);
  // De geplande wedstrijd waarvoor nu een formatie wordt gekozen
  const [uitAgenda, setUitAgenda] = useState<GeplandeWedstrijd | null>(null);
  const [kopieerModal, setKopieerModal] = useState<{
    open: boolean;
    wedstrijd: Wedstrijd | null;
    datum: string;
    tegenstander: string;
  }>({ open: false, wedstrijd: null, datum: '', tegenstander: '' });

  // ✨ Coach Beheer state (v3.1)
  const [pendingInvites, setPendingInvites] = useState<CoachInvite[]>([]);
  const [teamCoaches, setTeamCoaches] = useState<Coach[]>([]);
  const [inviteIdFromUrl, setInviteIdFromUrl] = useState<string | null>(null);

  // ✨ EFFECT 1: Check auth on mount
  useEffect(() => {
    const unsubscribe = getCurrentCoach((coach) => {
      setCurrentCoach(coach);
      setGekozenStandaardTeamId(coach?.standaardTeamId ?? null);
      setAuthLoading(false);

      // Check if we have an invite to accept
      if (inviteIdFromUrl) {
        console.log('🎯 Invite found - show AcceptInviteScreen');
        setHuidigScherm('accept-invite');
        return; // Don't create/select team yet
      }

      // Selecteer het standaardteam automatisch, ANDERS toon TeamBeheer
      if (coach && coach.teamIds.length > 0) {
        setSelectedTeamId(bepaalStandaardTeam(coach.teamIds, coach.standaardTeamId));
        setHuidigScherm('wedstrijden');
      } else {
        // Geen team - toon TeamBeheer om team te maken
        setHuidigScherm('team');
        console.log('ℹ️ Geen team gevonden - toon TeamBeheer');
      }
  });

  return () => unsubscribe();
}, [inviteIdFromUrl]);

  // ✨ EFFECT 1.5: Parse invite from URL on mount
  useEffect(() => {
    const path = window.location.pathname;
    const match = path.match(/\/accept-invite\/(.+)$/);
    if (match) {
      const inviteId = match[1];
      console.log('📥 Found invite in URL:', inviteId);
      setInviteIdFromUrl(inviteId);
      setHuidigScherm('accept-invite');
    }
  }, []); 

  // ✨ EFFECT: 1.6: Auto-accept invite after auth if URL has inviteId
  useEffect(() => {
    if (currentCoach && inviteIdFromUrl && !authLoading) {
      console.log('🔄 Auto-accepting invite for:', inviteIdFromUrl);
      handleAcceptInvite(inviteIdFromUrl);
    }
  }, [currentCoach, inviteIdFromUrl, authLoading]);

  
  // ✨ EFFECT 2: Load all team info when coach changes
  // 🎯 This populates the teams dropdown with team names
  useEffect(() => {
    if (currentCoach?.teamIds && currentCoach.teamIds.length > 0) {
      setTeamsLoading(true);
      laadTeamInfo(currentCoach.teamIds, getTeam)
        .then(loadedTeams => {
          console.log('✅ Teams loaded in App:', loadedTeams);
          setTeams(loadedTeams);
          setTeamsLoading(false);
        })
        .catch(error => {
          console.error('❌ Error loading teams:', error);
          setTeamsLoading(false);
        });
    } else {
      setTeams([]);
    }
  }, [currentCoach?.teamIds]);

  // ✨ EFFECT 3: Load team data when team selected (seizoenen verwijderd!)
  useEffect(() => {
    if (selectedTeamId) {
      // Een open wedstrijd hoort bij het vorige team
      setHuidigeWedstrijdId(null);
      setHuidigScherm(scherm => (scherm === 'wedstrijd' || scherm === 'live' ? 'wedstrijden' : scherm));
      toonWedstrijden(selectedTeamId, []);
      setVasteKeeperId(null);
      setLeeftijd(null);
      setAgendaUrl(null);
      loadTeamData(selectedTeamId);
    }
  }, [selectedTeamId]);

  // ✨ EFFECT 3b: Wedstrijden live volgen, zodat meerdere toestellen hetzelfde zien.
  // Wat dit toestel nog niet heeft opgeslagen, gaat voor (zie toonWedstrijden).
  useEffect(() => {
    if (!selectedTeamId) return;
    return onWedstrijdenChange(selectedTeamId, wedstrijden => toonWedstrijden(selectedTeamId, wedstrijden));
  }, [selectedTeamId, toonWedstrijden]);

  // ✨ EFFECT 4: Auto-save spelers naar Firestore (teamId nodig)
  useEffect(() => {
    if (selectedTeamId && spelers.length > 0) {
      const saveTimeout = setTimeout(() => {
        saveSpelers(selectedTeamId, spelers).catch(console.error);
      }, 1000);
      return () => clearTimeout(saveTimeout);
    }
  }, [spelers]);

  // Wedstrijden worden opgeslagen door useWedstrijden

  // ✨ EFFECT 6: Auto-save team info naar Firestore (teamId nodig)
  useEffect(() => {
    if (selectedTeamId) {
      // Teamlijst (menu) direct bijwerken, anders blijft de oude naam staan tot opnieuw inloggen
      setTeams(prev => prev.map(t =>
        t.teamId === selectedTeamId && (t.teamNaam !== teamNaam || t.clubNaam !== clubNaam)
          ? { ...t, teamNaam, clubNaam }
          : t
      ));
      const saveTimeout = setTimeout(() => {
        saveTeamInfo(selectedTeamId, clubNaam, teamNaam).catch(console.error);
      }, 1000);
      return () => clearTimeout(saveTimeout);
    }
  }, [clubNaam, teamNaam]);

  // Elk scherm begint bovenaan
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [huidigScherm]);

  // ✨ EFFECT 7: Load pending invites when team selected
  useEffect(() => {
    if (selectedTeamId) {
      getPendingInvitesByTeam(selectedTeamId)
        .then(setPendingInvites)
        .catch(error => console.error('❌ Error loading pending invites:', error));
    }
  }, [selectedTeamId]);

  // ✨ EFFECT 8: Load team coaches when team selected
  useEffect(() => {
    if (selectedTeamId) {
      getTeamCoaches(selectedTeamId)
        .then(coaches => {
          console.log('✅ Loaded coaches:', coaches.length);
          setTeamCoaches(coaches);
        })
        .catch(error => {
          console.error('⚠️ Error loading team coaches (non-blocking):', error);
          setTeamCoaches([]); // Set empty list on error
        });
    }
  }, [selectedTeamId]);

  // ✨ Laad team data van Firestore (seizoenId verwijderd!)
  const loadTeamData = async (teamId: string) => {
    const laadbeurt = ++laatsteLaadbeurt.current;
    setTeamDataLaden(true);
    try {
      const [team, spelers, wedstrijden] = await Promise.all([
        getTeam(teamId),
        getSpelers(teamId),
        getWedstrijden(teamId)
      ]);

      // Intussen een ander team gekozen? Dan is dit antwoord verouderd.
      if (laadbeurt !== laatsteLaadbeurt.current) return;

      setSpelers(spelers);
      toonWedstrijden(teamId, wedstrijden);
      // Zonder team is het laden mislukt; lege namen zouden automatisch worden opgeslagen.
      if (team) {
        setClubNaam(team.clubNaam || '');
        setTeamNaam(team.teamNaam || '');
        setVasteKeeperId(team.vasteKeeperId ?? null);
        setLeeftijd(team.leeftijd && team.leeftijd in LEEFTIJDEN ? team.leeftijd : null);
        setAgendaUrl(team.agendaUrl || null);
      }
    } catch (error) {
      console.error('Error loading team data:', error);
    } finally {
      if (laadbeurt === laatsteLaadbeurt.current) setTeamDataLaden(false);
    }
  };

  // Kopieer wedstrijd
  const kopieerWedstrijd = (wedstrijd: Wedstrijd) => {
    setKopieerModal({
      open: true,
      wedstrijd: wedstrijd,
      datum: new Date().toISOString().split('T')[0],
      tegenstander: wedstrijd.tegenstander ? `${wedstrijd.tegenstander}` : ''
    });
  };

  // Bevestig kopie
  const bevestigKopieerWedstrijd = () => {
    if (!kopieerModal.wedstrijd || !selectedTeamId) return;

    const gastIds = spelers.filter(s => s.type === 'gast').map(s => s.id);
    const gekopieerd: Wedstrijd = {
      ...kopieerModal.wedstrijd,
      id: Date.now(),
      datum: kopieerModal.datum,
      tijd: '',
      tegenstander: kopieerModal.tegenstander,
      thuisUit: kopieerModal.wedstrijd.thuisUit || 'thuis',
      notities: '',
      themas: [],
      // Gastspelers staan standaard op afwezig, en dus ook niet in de opstelling
      afwezigeSpelers: gastIds,
      kwarten: vulVasteKeeperIn(kopieerModal.wedstrijd.kwarten.map(({ klok: _klok, ...kwart }) => ({
        ...kwart,
        opstelling: Object.fromEntries(
          Object.entries(kwart.opstelling).map(([positie, sid]) => [positie, gastIds.includes(Number(sid)) ? '' : sid])
        ),
        doelpunten: [],
        wissels: [],
        aantekeningen: '',
        themaBeoordelingen: {},
        observaties: []
      })), vasteKeeper?.id)
    };
    
    voegWedstrijdToe(gekopieerd);
    setKopieerModal({ open: false, wedstrijd: null, datum: '', tegenstander: '' });
    setHuidigScherm('wedstrijden');
  };

// Verwijder wedstrijd
  const verwijderWedstrijd = async (id: number) => {
    try {
      // 1. Verwijder lokaal uit state
      haalWedstrijdWeg(id);
      
      // 2. Verwijder uit Firebase
      if (selectedTeamId) {
        const wedstrijdId = `wedstrijd_${id}`;
        await deleteWedstrijd(selectedTeamId, wedstrijdId);
        console.log('✅ Wedstrijd verwijderd uit Firebase:', wedstrijdId);
      }
    } catch (error) {
      console.error('❌ Error deleting wedstrijd:', error);
      // Reload als het mislukt
      if (selectedTeamId) {
        await loadTeamData(selectedTeamId);
      }
    }
  };

  // Voeg speler toe
  const addSpeler = (naam: string, type?: 'vast' | 'gast', team?: string) => {
    const newSpeler: Speler = {
      id: Date.now(),
      naam,
      type: type || 'vast',
      team: team || undefined
    };
    setSpelers([...spelers, newSpeler]);

    // Een nieuwe gast staat standaard op afwezig, ook in wedstrijden die al gepland zijn
    if (newSpeler.type === 'gast') {
      wedstrijden
        .filter(w => !isGespeeld(w) && !w.afwezigeSpelers?.includes(newSpeler.id))
        .forEach(w => updateWedstrijd(w.id, huidig => ({
          ...huidig,
          afwezigeSpelers: [...(huidig.afwezigeSpelers || []), newSpeler.id]
        })));
    }
  };

  const handleKiesVasteKeeper = async (spelerId: number | null) => {
    if (!selectedTeamId) return;
    try {
      await saveVasteKeeper(selectedTeamId, spelerId);
      setVasteKeeperId(spelerId);
    } catch (error) {
      console.error('❌ Error saving vaste keeper:', error);
      alert('Vaste keeper opslaan is mislukt. Probeer het opnieuw.');
    }
  };

  const handleKiesLeeftijd = async (nieuweLeeftijd: LeeftijdId | null) => {
    if (!selectedTeamId) return;
    try {
      await saveLeeftijd(selectedTeamId, nieuweLeeftijd);
      setLeeftijd(nieuweLeeftijd);
    } catch (error) {
      console.error('❌ Error saving leeftijd:', error);
      alert('Leeftijd opslaan is mislukt. Probeer het opnieuw.');
    }
  };

  const handleBewaarAgenda = async (url: string | null): Promise<boolean> => {
    if (!selectedTeamId) return false;
    try {
      await saveAgendaUrl(selectedTeamId, url);
      setAgendaUrl(url);
      return true;
    } catch (error) {
      console.error('❌ Error saving agenda:', error);
      alert('Agenda opslaan is mislukt. Probeer het opnieuw.');
      return false;
    }
  };

  // Wijzig de geopende wedstrijd, of één kwart daarvan
  const wijzigWedstrijd = (wijzig: (w: Wedstrijd) => Wedstrijd) => {
    if (huidigeWedstrijdId !== null) updateWedstrijd(huidigeWedstrijdId, wijzig);
  };

  const wijzigKwart = (kwartIndex: number, wijzig: (k: Kwart) => Kwart) => {
    wijzigWedstrijd(w => ({
      ...w,
      kwarten: w.kwarten.map((k, i) => (i === kwartIndex ? wijzig(k) : k))
    }));
  };

  const updateKwartFormatie = (kwartIndex: number, formatie: FormatieId) => wijzigWedstrijd(w => ({
    ...w,
    kwarten: w.kwarten.map((k, i) => (i === kwartIndex ? wijzigKwartFormatie(w, k, formatie) : k))
  }));

  const voegDoelpuntToe = (kwartIndex: number, doelpunt: Omit<Doelpunt, 'id'>) => wijzigKwart(kwartIndex, k => ({
    ...k,
    doelpunten: [...(k.doelpunten || []), { ...doelpunt, id: Date.now() + Math.random() }]
  }));

  const verwijderDoelpunt = (kwartIndex: number, doelpuntId: number) => wijzigKwart(kwartIndex, k => ({
    ...k,
    doelpunten: (k.doelpunten || []).filter(d => d.id !== doelpuntId)
  }));

  // Maak nieuw team aan
  const handleCreateTeam = async (clubNaam: string, teamNaam: string) => {
    if (!currentCoach) return;
    
    try {
      console.log('🔵 Creating new team...');
      const newTeamId = await createTeam(currentCoach.uid, clubNaam, teamNaam);
      console.log('✅ Team created:', newTeamId);
      
      // Update current coach state
      const updatedCoach = {
        ...currentCoach,
        teamIds: [...currentCoach.teamIds, newTeamId]
      };
      setCurrentCoach(updatedCoach);
      
      // Reload teams (will be done automatically by EFFECT 2)
      // But manually add to avoid delay
      setTeams([...teams, { teamId: newTeamId, teamNaam, clubNaam }]);
      
      // Selecteer nieuwe team
      setSelectedTeamId(newTeamId);
      setClubNaam(clubNaam);
      setTeamNaam(teamNaam);
      setHuidigScherm('wedstrijden');
    } catch (error) {
      console.error('❌ Error creating team:', error);
      alert('Fout bij aanmaken team: ' + error);
    }
  };

  const handleMaakStandaardTeam = async (teamId: string) => {
    if (!currentCoach) return;
    try {
      await saveStandaardTeam(currentCoach.uid, teamId);
      setGekozenStandaardTeamId(teamId);
    } catch (error) {
      console.error('❌ Error saving standaardteam:', error);
      alert('Standaardteam opslaan is mislukt. Probeer het opnieuw.');
    }
  };

  // ✅ NEW: Delete team handler (ook laatste team allowed!)
  const handleDeleteTeam = async (teamIdToDelete: string) => {
    if (!currentCoach) return;

    // Double confirmation
    const confirmed1 = confirm(
      `⚠️ Wil je "${clubNaam} - ${teamNaam}" echt verwijderen?\n\nDit kan NIET ongedaan gemaakt worden!`
    );

    if (!confirmed1) return;

    const confirmed2 = confirm(
      `🚨 LAATSTE WAARSCHUWING!\n\nAlle spelers, wedstrijden en statistieken worden verwijderd!\n\nBen je echt zeker?`
    );

    if (!confirmed2) return;

    try {
      console.log('🔵 Deleting team:', teamIdToDelete);
      vergeetTeam(teamIdToDelete);
      await deleteTeam(currentCoach.uid, teamIdToDelete);
      
      // Update state
      const remainingTeamIds = currentCoach.teamIds.filter(id => id !== teamIdToDelete);
      setCurrentCoach({
        ...currentCoach,
        teamIds: remainingTeamIds
      });

      // Update teams list
      setTeams(teams.filter(t => t.teamId !== teamIdToDelete));

      // Als teams over zijn, selecteer volgende. Anders: terug naar team beheer scherm
      if (remainingTeamIds.length > 0) {
        // Nog teams over? Open het standaardteam
        setSelectedTeamId(bepaalStandaardTeam(remainingTeamIds, gekozenStandaardTeamId));
        setHuidigScherm('wedstrijden');
      } else {
        // Geen teams meer? Terug naar team beheer
        setSelectedTeamId(null);
        setHuidigScherm('team');
        setClubNaam('');
        setTeamNaam('');
        setSpelers([]);
        wisWedstrijden();
        console.log('✅ All teams deleted, back to team creation');
      }

      alert('✅ Team verwijderd');
      console.log('✅ Team deleted successfully');
    } catch (error) {
      console.error('❌ Error deleting team:', error);
      alert('❌ Fout bij verwijderen team: ' + error);
    }
  };

// Verwijder speler
  const removeSpeler = async (id: number) => {
    try {
      const speler = spelers.find(s => s.id === id);
      
      // 1. Verwijder lokaal
      const updatedSpelers = spelers.filter(s => s.id !== id);
      setSpelers(updatedSpelers);
      
      // 2. Bij gast-speler: verwijder ook uit wedstrijden (afwezigeSpelers)
      if (speler?.type === 'gast') {
        wedstrijden
          .filter(w => w.afwezigeSpelers?.includes(id))
          .forEach(w => updateWedstrijd(w.id, huidig => ({
            ...huidig,
            afwezigeSpelers: (huidig.afwezigeSpelers || []).filter(sid => sid !== id)
          })));
      }
      
      // 3. Verwijder uit Firebase (JUISTE IMPORT NAAM!)
      if (selectedTeamId) {
        const spelerId = `speler_${id}`;
        await deleteSpeler(selectedTeamId, spelerId);  // ← deleteSpeler (de import!)
        console.log('✅ Speler verwijderd uit Firebase:', spelerId);
      }

      // 4. Was dit de vaste keeper? Dan keeper-status weghalen
      if (id === vasteKeeperId) {
        await handleKiesVasteKeeper(null);
      }
    } catch (error) {
      console.error('❌ Error deleting speler:', error);
      // Reload op error
      if (selectedTeamId) {
        await loadTeamData(selectedTeamId);
      }
    }
  };

  // Logout handler
  const handleLogout = async () => {
    const demo = isDemoActief();
    if (demo && !confirm('Demo afsluiten? Alle wedstrijden, spelers en statistieken van de demo worden gewist.')) {
      return;
    }
    try {
      // Na uitloggen kan er niets meer worden opgeslagen
      if (!demo && heeftOnopgeslagen()) {
        await Promise.race([slaNuOp(), new Promise(klaar => setTimeout(klaar, 5000))]);
        if (heeftOnopgeslagen() && !confirm('Niet alle wijzigingen zijn opgeslagen. Toch uitloggen? Je raakt die wijzigingen dan kwijt.')) {
          return;
        }
      }
      await logoutCoach();
      setCurrentCoach(null);
      setSelectedTeamId(null);
      setTeams([]);
      setSpelers([]);
      wisWedstrijden();
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  // ✨ Coach Beheer handlers (v3.1)
  const handleRevokeInvite = async (inviteId: string) => {
    try {
      await revokeInvite(inviteId);
      // Reload pending invites
      if (selectedTeamId) {
        const updated = await getPendingInvitesByTeam(selectedTeamId);
        setPendingInvites(updated);
      }
    } catch (error: any) {
      console.error('❌ Error revoking invite:', error);
      alert('Fout bij intrekken invite: ' + error.message);
    }
  };

  const handleRemoveCoach = async (coachUid: string) => {
    try {
      if (!selectedTeamId || !currentCoach) return;
      
      await removeCoachFromTeam(selectedTeamId, coachUid, currentCoach.uid);
      
      // Reload team coaches
      const updated = await getTeamCoaches(selectedTeamId);
      setTeamCoaches(updated);
    } catch (error: any) {
      console.error('❌ Error removing coach:', error);
      alert('Fout bij verwijderen coach: ' + error.message);
    }
  };

  const handleAcceptInvite = async (inviteId: string) => {
    try {
      if (!currentCoach) return;
      
      const invite = await getInviteById(inviteId);
      if (!invite) throw new Error('Invite niet gevonden of verlopen');
      
      await acceptInvite(inviteId, currentCoach.uid, invite.teamId);
      
      // Add team to selected teams
      setSelectedTeamId(invite.teamId);
      setHuidigScherm('team');
      
      alert('✅ Je bent succesvol toegevoegd aan het team!');
    } catch (error: any) {
      console.error('❌ Error accepting invite:', error);
      alert('Fout bij accepteren invite: ' + error.message);
    }
  };

  // Loading state
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        <div className="flex flex-col items-center gap-2">
          <Loader className="w-8 h-8 animate-spin text-blue-500" />
          <p className="text-gray-600">Laden...</p>
        </div>
      </div>
    );
  }

  // Auth screen
  if (!currentCoach) {
    return <AuthScreen />;
  }

  // Main app with navigation
  return (
    <Navigation
      clubNaam={clubNaam}
      teamNaam={teamNaam}
      currentCoach={currentCoach}
      onLogout={handleLogout}
      isDemo={currentCoach.uid.startsWith('demo_')}
      onScreenChange={(screenId) => {
        setHuidigScherm(screenId);
        if (screenId === 'team') {
          setHuidigeWedstrijdId(null);
        }
      }}
      activeScreen={huidigScherm}
      // ✨ PASS TEAMS AND TEAM SELECTOR
      teams={teams}
      selectedTeamId={selectedTeamId}
      onSelectTeam={(newTeamId) => {
        console.log('🔵 User selected team:', newTeamId);
        setSelectedTeamId(newTeamId);
      }}
    >
      {/* ✅ STAP 1: WEDSTRIJDEN SCHERM - FIXED PROPS */}
      {huidigScherm === 'accept-invite' && inviteIdFromUrl && (
        <AcceptInviteScreen
          inviteId={inviteIdFromUrl}
          onAccept={handleAcceptInvite}
        />
      )}

      {huidigScherm === 'wedstrijden' && teamDataLaden && (
        <div className="flex items-center justify-center gap-2 py-12 text-gray-600">
          <Loader className="w-6 h-6 animate-spin text-blue-500" />
          Wedstrijden laden...
        </div>
      )}

      {huidigScherm === 'wedstrijden' && !teamDataLaden && (
        <WedstrijdOverzicht
          wedstrijden={wedstrijden}
          teamNaam={wedstrijdTeamNaam}
          onNieuweWedstrijd={() => {
            setUitAgenda(null);
            setFormatieModal(true);
          }}
          gepland={gepland}
          agendaStatus={agendaStatus}
          agendaNietsHerkend={!!agenda && agenda.afspraken.length > 0 && gepland.length === 0}
          onVernieuwAgenda={vernieuwAgenda}
          onMaakUitAgenda={(g) => {
            setUitAgenda(g);
            setFormatieModal(true);
          }}
          onNeemAgendaOver={(id, g) =>
            updateWedstrijd(id, w => ({ ...w, datum: g.datum, tijd: g.tijd || w.tijd || '' }))
          }
          onBekijk={(w) => {
            setHuidigeWedstrijdId(w.id);
            // Een wedstrijd die bezig is, opent langs de lijn direct live
            const fase = getWedstrijdFase(w);
            setHuidigScherm(fase === 'live' || fase === 'rust' ? 'live' : 'wedstrijd');
          }}
          onKopieer={kopieerWedstrijd}
          onVerwijder={verwijderWedstrijd}
          onZetAfgelast={(id, afgelast) => updateWedstrijd(id, w => zetAfgelast(w, afgelast))}
        />
      )}

      {/* ✅ STAP 4: WEDSTRIJD OPSTELLING SCHERM - ADDED clubNaam & teamNaam */}
      {huidigScherm === 'wedstrijd' && huidigeWedstrijd && (
        <WedstrijdOpstelling
          wedstrijd={huidigeWedstrijd}
          vasteKeeper={vasteKeeper}
          standaardMinuten={getStandaardMinuten(normaliseerFormatie(huidigeWedstrijd.formatie), leeftijd)}
          wedstrijden={doorgegaan}
          spelers={spelers}
          clubNaam={clubNaam}
          teamNaam={wedstrijdTeamNaam}
          onUpdateDatum={(datum) => wijzigWedstrijd(w => ({ ...w, datum }))}
          onUpdateTegenstander={(tegenstander) => wijzigWedstrijd(w => ({ ...w, tegenstander }))}
          onUpdateThuisUit={(thuisUit) => wijzigWedstrijd(w => ({ ...w, thuisUit }))}
          onUpdateWedstrijdType={(type) => wijzigWedstrijd(w => ({ ...w, type: type as Wedstrijd['type'] }))}
          onUpdateWedstrijdNotities={(notities) => wijzigWedstrijd(w => ({ ...w, notities }))}
          onUpdateWedstrijdThemas={(themas) => wijzigWedstrijd(w => ({ ...w, themas }))}
          onToggleAfwezig={(spelerId) => wijzigWedstrijd(w => {
            const afwezig = w.afwezigeSpelers || [];
            return {
              ...w,
              afwezigeSpelers: afwezig.includes(spelerId)
                ? afwezig.filter(id => id !== spelerId)
                : [...afwezig, spelerId]
            };
          })}
          onUpdateOpstelling={(kwartIndex, positie, spelerId) =>
            wijzigKwart(kwartIndex, k => ({ ...k, opstelling: { ...k.opstelling, [positie]: spelerId } }))
          }
          onUpdateKwartOpstelling={(kwartIndex, opstelling) =>
            wijzigKwart(kwartIndex, k => ({ ...k, opstelling }))
          }
          onUpdateSpeeltijd={(minuten) => wijzigWedstrijd(w => ({
            ...w,
            kwarten: w.kwarten.map(k => ({ ...k, minuten }))
          }))}
          onUpdateKwartFormatie={updateKwartFormatie}
          onUpdateWissel={(kwartIndex, wisselIndex, veld, waarde) => wijzigKwart(kwartIndex, k => ({
            ...k,
            wissels: k.wissels.map((w, i) => (i === wisselIndex ? { ...w, [veld]: waarde } : w))
          }))}
          onPasWedstrijdAan={wijzigWedstrijd}
          onUpdateKwartThemaBeoordeling={(kwartIndex, themaId, beoordeling) => wijzigKwart(kwartIndex, k => ({
            ...k,
            themaBeoordelingen: { ...k.themaBeoordelingen, [themaId]: beoordeling }
          }))}
          onUpdateKwartObservaties={(kwartIndex, observaties) =>
            wijzigKwart(kwartIndex, k => ({ ...k, observaties }))
          }
          onVoegDoelpuntToe={voegDoelpuntToe}
          onVerwijderDoelpunt={verwijderDoelpunt}
          onNaarLive={() => setHuidigScherm('live')}
          onSluiten={() => setHuidigScherm('wedstrijden')}
        />
      )}

      {/* LIVE: langs de lijn tijdens de wedstrijd */}
      {huidigScherm === 'live' && huidigeWedstrijd && (
        <WedstrijdLive
          wedstrijd={huidigeWedstrijd}
          spelers={spelers}
          wedstrijden={doorgegaan}
          vasteKeeperId={vasteKeeper?.id}
          teamNaam={wedstrijdTeamNaam}
          onPasWedstrijdAan={wijzigWedstrijd}
          onUpdateKwartFormatie={updateKwartFormatie}
          onVoegDoelpuntToe={voegDoelpuntToe}
          onVerwijderDoelpunt={verwijderDoelpunt}
          onNaarOpstelling={() => setHuidigScherm('wedstrijd')}
          onSluiten={() => setHuidigScherm('wedstrijden')}
        />
      )}

      {/* TEAM SCHERM */}
      {huidigScherm === 'team' && (
        <div className="space-y-6">
          <TeamBeheer
            spelers={spelers}
            onVoegSpelerToe={addSpeler}
            onVerwijderSpeler={removeSpeler}
            vasteKeeperId={vasteKeeper?.id ?? null}
            onKiesVasteKeeper={handleKiesVasteKeeper}
            leeftijd={leeftijd}
            onKiesLeeftijd={handleKiesLeeftijd}
            agendaInstelling={selectedTeamId && (
              <AgendaInstelling
                key={selectedTeamId}
                gekoppeld={!!agendaUrl}
                agenda={agenda}
                status={agendaStatus}
                onBewaar={handleBewaarAgenda}
              />
            )}
            clubNaam={clubNaam}
            teamNaam={teamNaam}
            onUpdateClubNaam={setClubNaam}
            onUpdateTeamNaam={setTeamNaam}
            teamId={selectedTeamId}
            onCreateTeam={handleCreateTeam}
            currentCoach={currentCoach}
            teamIds={currentCoach?.teamIds || []}
            teams={teams}
            onSelectTeam={(newTeamId) => {
              console.log('🔵 TeamBeheer: user selected team:', newTeamId);
              setSelectedTeamId(newTeamId);
            }}
            onDeleteTeam={handleDeleteTeam}
            standaardTeamId={bepaalStandaardTeam(currentCoach.teamIds, gekozenStandaardTeamId)}
            onMaakStandaardTeam={handleMaakStandaardTeam}
            pendingInvites={pendingInvites}
            teamCoaches={teamCoaches}
            onRevokeInvite={handleRevokeInvite}
            onRemoveCoach={handleRemoveCoach}
          />

          {/* Coaches Invitatie is in TeamBeheer component */}
        </div>
      )}

      {/* STATISTIEKEN SCHERM - gastspelers tellen niet mee in de spelerstatistieken; teamuitslagen blijven compleet */}
      {huidigScherm === 'statistieken' && (
        <StatistiekenTabs wedstrijden={doorgegaan} spelers={spelers.filter(s => s.type !== 'gast')} />
      )}

      {/* INSTELLINGEN SCHERM */}
      {huidigScherm === 'instellingen' && (
        <Instellingen
          clubNaam={clubNaam}
          teamNaam={teamNaam}
          onUpdateClubNaam={setClubNaam}
          onUpdateTeamNaam={setTeamNaam}
        />
      )}

      {/* FORMATIE MODAL */}
      {formatieModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-sm w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <h3 className="text-xl font-bold mb-4">Kies Formatie</h3>
              {uitAgenda && (
                <p className="-mt-3 mb-4 text-sm text-gray-600">
                  {uitAgenda.tegenstander} ({uitAgenda.thuisUit}) · {formatDag(uitAgenda.datum)} {uitAgenda.tijd}
                </p>
              )}
              <div className="space-y-3">
                {[...formatieKeuzes.eerst, ...formatieKeuzes.overig].map((key) => (
                  <Fragment key={key}>
                  {key === formatieKeuzes.overig[0] && (
                    <p className="pt-2 text-sm font-semibold text-gray-500">Ander speelveld</p>
                  )}
                  <button
                    onClick={() => {
                      const gastspelerIds = spelers
                        .filter(s => s.type === 'gast')
                        .map(s => s.id);
                      
                      const newWedstrijd: Wedstrijd = {
                        id: Date.now(),
                        datum: uitAgenda?.datum ?? new Date().toISOString().split('T')[0],
                        tijd: uitAgenda?.tijd ?? '',
                        tegenstander: uitAgenda?.tegenstander ?? '',
                        formatie: key,
                        thuisUit: uitAgenda?.thuisUit ?? 'thuis',
                        ...(uitAgenda?.type && { type: uitAgenda.type }),
                        afwezigeSpelers: gastspelerIds,
                        kwarten: vulVasteKeeperIn(Array(4)
                          .fill(null)
                          .map((_, i) => ({
                            nummer: i + 1,
                            minuten: getStandaardMinuten(key, leeftijd),
                            opstelling: formaties[key].reduce(
                              (acc, pos) => ({
                                ...acc,
                                [pos]: ''
                              }),
                              {} as Record<string, string>
                            ),
                            wissels: [],
                            doelpunten: [],
                            aantekeningen: '',
                            themaBeoordelingen: {},
                            observaties: []
                          })), vasteKeeper?.id)
                      };
                      voegWedstrijdToe(newWedstrijd);
                      setFormatieModal(false);
                      setHuidigeWedstrijdId(newWedstrijd.id);
                      setHuidigScherm('wedstrijd');
                    }}
                    className="w-full p-4 border-2 border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-colors text-left"
                  >
                    <h4 className="font-bold">{getFormatieNaam(key)}</h4>
                    <p className="text-sm text-gray-600">{formaties[key].length} posities, 4 × {formatMin(getStandaardMinuten(key, leeftijd))} min</p>
                  </button>
                  </Fragment>
                ))}
              </div>
            </div>
            <div className="px-6 pb-6">
              <button
                onClick={() => setFormatieModal(false)}
                className="w-full px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors"
              >
                Annuleer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* KOPIEER MODAL */}
      {kopieerModal.open && kopieerModal.wedstrijd && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-sm w-full">
            <div className="p-6">
              <h3 className="text-xl font-bold mb-4">Kopieer Wedstrijd</h3>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Datum</label>
                  <input
                    type="date"
                    value={kopieerModal.datum}
                    onChange={(e) =>
                      setKopieerModal({ ...kopieerModal, datum: e.target.value })
                    }
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Tegenstander</label>
                  <input
                    type="text"
                    value={kopieerModal.tegenstander}
                    onChange={(e) =>
                      setKopieerModal({ ...kopieerModal, tegenstander: e.target.value })
                    }
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>
              </div>
            </div>
            <div className="px-6 pb-6 flex gap-2">
              <button
                onClick={bevestigKopieerWedstrijd}
                className="flex-1 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
              >
                Kopieer
              </button>
              <button
                onClick={() =>
                  setKopieerModal({
                    open: false,
                    wedstrijd: null,
                    datum: '',
                    tegenstander: ''
                  })
                }
                className="flex-1 px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors"
              >
                Annuleer
              </button>
            </div>
          </div>
        </div>
      )}
      <OpslagMelding status={opslagStatus} onOpnieuw={slaNuOp} />
    </Navigation>
  );
}

export default App;
