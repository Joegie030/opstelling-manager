/**
 * Toegang tot de gegevens voor de hele app.
 *
 * De echte Firebase-code staat ongewijzigd in firebaseLive.ts. Dit bestand stuurt alleen
 * demo-gegevens (id's die met 'demo_' beginnen) naar demoService, dat alles in de browser
 * bewaart. Al het andere gaat precies zoals voorheen naar Firebase.
 */
import * as live from './firebaseLive';
import * as demo from './demoService';
import type { Coach } from './firebaseLive';
import { Speler, Wedstrijd, LeeftijdId } from '../types';

export * from './firebaseLive';
export { startDemo, isDemoActief } from './demoService';

const isDemo = demo.isDemoId;

// ============================================
// INLOGGEN
// ============================================

/** Meldt de ingelogde coach: de demo-coach zolang de demo loopt, anders de Firebase-gebruiker. */
export const getCurrentCoach = (callback: (coach: Coach | null) => void) => {
  const stopDemo = demo.onDemoCoach(callback);
  const stopLive = live.getCurrentCoach(coach => {
    if (!demo.isDemoActief()) callback(coach);
  });
  return () => {
    stopDemo();
    stopLive();
  };
};

/** In de demo: alles wissen. Anders gewoon uitloggen. */
export const logoutCoach = async (): Promise<void> => {
  if (demo.isDemoActief()) {
    demo.stopDemo();
    return;
  }
  return live.logoutCoach();
};

export const saveStandaardTeam = (uid: string, teamId: string) =>
  isDemo(uid) ? demo.saveStandaardTeam(uid, teamId) : live.saveStandaardTeam(uid, teamId);

// ============================================
// TEAM
// ============================================

export const getTeam = (teamId: string) => (isDemo(teamId) ? demo.getTeam(teamId) : live.getTeam(teamId));

export const updateTeam = (teamId: string, updates: Partial<live.Team>) =>
  isDemo(teamId) ? demo.updateTeam(teamId, updates) : live.updateTeam(teamId, updates);

export const saveVasteKeeper = (teamId: string, spelerId: number | null) =>
  isDemo(teamId) ? demo.updateTeam(teamId, { vasteKeeperId: spelerId }) : live.saveVasteKeeper(teamId, spelerId);

export const saveLeeftijd = (teamId: string, leeftijd: LeeftijdId | null) =>
  isDemo(teamId) ? demo.updateTeam(teamId, { leeftijd }) : live.saveLeeftijd(teamId, leeftijd);

export const saveAgendaUrl = (teamId: string, agendaUrl: string | null) =>
  isDemo(teamId) ? demo.updateTeam(teamId, { agendaUrl }) : live.saveAgendaUrl(teamId, agendaUrl);

export const updateTeamInfo = (teamId: string, clubNaam: string, teamNaam: string) =>
  isDemo(teamId) ? demo.updateTeam(teamId, { clubNaam, teamNaam }) : live.updateTeamInfo(teamId, clubNaam, teamNaam);

export const saveTeamInfo = updateTeamInfo;

export const createTeam = (uid: string, clubNaam: string, teamNaam: string) =>
  isDemo(uid) ? demo.createTeam(uid, clubNaam, teamNaam) : live.createTeam(uid, clubNaam, teamNaam);

export const deleteTeam = (uid: string, teamId: string) =>
  isDemo(teamId) ? demo.deleteTeam(uid, teamId) : live.deleteTeam(uid, teamId);

// ============================================
// SPELERS
// ============================================

export const getSpelers = (teamId: string) => (isDemo(teamId) ? demo.getSpelers(teamId) : live.getSpelers(teamId));

export const saveSpelers = (teamId: string, spelers: Speler[]) =>
  isDemo(teamId) ? demo.saveSpelers(teamId, spelers) : live.saveSpelers(teamId, spelers);

export const saveSpelersInBatch = saveSpelers;

export const deleteSpeler = (teamId: string, spelerId: string) =>
  isDemo(teamId) ? demo.deleteSpeler(teamId, spelerId) : live.deleteSpeler(teamId, spelerId);

// ============================================
// WEDSTRIJDEN
// ============================================

export const getWedstrijden = (
  teamId: string,
  type?: 'competitie' | 'oefenwedstrijd',
  sortOrder: 'asc' | 'desc' = 'desc'
) => (isDemo(teamId) ? demo.getWedstrijden(teamId) : live.getWedstrijden(teamId, type, sortOrder));

export const onWedstrijdenChange = (teamId: string, callback: (wedstrijden: Wedstrijd[]) => void) =>
  isDemo(teamId) ? demo.onWedstrijdenChange(teamId, callback) : live.onWedstrijdenChange(teamId, callback);

export const saveWedstrijden = (teamId: string, wedstrijden: Wedstrijd[]) =>
  isDemo(teamId) ? demo.saveWedstrijden(teamId, wedstrijden) : live.saveWedstrijden(teamId, wedstrijden);

export const saveWedstrijdenInBatch = saveWedstrijden;

export const deleteWedstrijd = (teamId: string, wedstrijdId: string) =>
  isDemo(teamId) ? demo.deleteWedstrijd(teamId, wedstrijdId) : live.deleteWedstrijd(teamId, wedstrijdId);

// ============================================
// COACHES EN UITNODIGINGEN (niet in de demo)
// ============================================

export const getTeamCoaches = (teamId: string) =>
  isDemo(teamId) ? demo.getTeamCoaches(teamId) : live.getTeamCoaches(teamId);

export const getPendingInvitesByTeam = (teamId: string) =>
  isDemo(teamId) ? Promise.resolve([]) : live.getPendingInvitesByTeam(teamId);

export const inviteCoach = (teamId: string, email: string, invitedByUid: string) =>
  isDemo(teamId) ? Promise.reject(new Error(demo.NIET_IN_DEMO)) : live.inviteCoach(teamId, email, invitedByUid);

export const removeCoachFromTeam = (teamId: string, coachUid: string, currentUserUid: string) =>
  isDemo(teamId)
    ? Promise.reject(new Error(demo.NIET_IN_DEMO))
    : live.removeCoachFromTeam(teamId, coachUid, currentUserUid);

export const getTeamData = async (teamId: string) => {
  if (!isDemo(teamId)) return live.getTeamData(teamId);
  const [team, spelers, wedstrijden] = await Promise.all([getTeam(teamId), getSpelers(teamId), getWedstrijden(teamId)]);
  return { spelers, wedstrijden, clubNaam: team?.clubNaam || 'Mijn Club', teamNaam: team?.teamNaam || 'Team A' };
};
