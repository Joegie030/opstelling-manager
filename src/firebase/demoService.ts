/**
 * Demo-modus: alles staat alleen in deze browsertab (sessionStorage), niets gaat naar Firebase.
 *
 * - Een demo begint altijd met hetzelfde standaard demoteam.
 * - "Demo afsluiten" wist alles; een tab sluiten ook, want sessionStorage verdwijnt dan.
 * - Herladen van de pagina houdt de demo vast, zodat een tester niet per ongeluk alles kwijtraakt.
 *
 * Demo-gegevens zijn te herkennen aan id's die met DEMO_PREFIX beginnen. firebaseService stuurt
 * alles met zo'n id hierheen, zodat demo-gegevens nooit in de echte database terechtkomen.
 */
import { Speler, Wedstrijd, Kwart, formaties, FormatieId, Doelpunt } from '../types';
import type { Coach, Team } from './firebaseLive';
import { getStandaardMinuten } from '../utils/speeltijd';
import { maakAutoOpstelling, pasAutoOpstellingToe } from '../utils/autoOpstelling';
import { naarDatum } from '../utils/uitslag';

export const DEMO_PREFIX = 'demo_';
const OPSLAG_SLEUTEL = 'joegie-demo';
const DEMO_COACH_UID = `${DEMO_PREFIX}coach`;
const DEMO_TEAM_ID = `${DEMO_PREFIX}team`;

interface DemoTeam {
  team: Team;
  spelers: Speler[];
  wedstrijden: Wedstrijd[];
}

interface DemoData {
  coach: Coach;
  teams: Record<string, DemoTeam>;
}

export const isDemoId = (id: string | null | undefined): boolean => !!id && id.startsWith(DEMO_PREFIX);

// ============================================
// OPSLAG
// ============================================

const lees = (): DemoData | null => {
  try {
    const tekst = sessionStorage.getItem(OPSLAG_SLEUTEL);
    return tekst ? (JSON.parse(tekst) as DemoData) : null;
  } catch {
    return null;
  }
};

const schrijf = (data: DemoData) => {
  sessionStorage.setItem(OPSLAG_SLEUTEL, JSON.stringify(data));
};

/** Kopie, zodat de app nooit het opgeslagen object zelf wijzigt. */
const kopie = <T>(waarde: T): T => JSON.parse(JSON.stringify(waarde));

export const isDemoActief = (): boolean => lees() !== null;

/**
 * Wijzig de demo-gegevens. Na afsluiten van de demo doet dit niets meer,
 * zodat een uitgestelde opslag de demo niet weer tot leven wekt.
 */
const wijzig = (aanpassing: (data: DemoData) => void) => {
  const data = lees();
  if (!data) return;
  aanpassing(data);
  schrijf(data);
  meldWedstrijden(data);
};

// ============================================
// LUISTERAARS
// ============================================

const coachLuisteraars = new Set<(coach: Coach | null) => void>();
const wedstrijdLuisteraars = new Set<{ teamId: string; callback: (w: Wedstrijd[]) => void }>();

const gesorteerd = (wedstrijden: Wedstrijd[]) => [...wedstrijden].sort((a, b) => b.datum.localeCompare(a.datum));

const meldWedstrijden = (data: DemoData | null) => {
  wedstrijdLuisteraars.forEach(({ teamId, callback }) => {
    callback(kopie(gesorteerd(data?.teams[teamId]?.wedstrijden || [])));
  });
};

/** Meldt de demo-coach direct (als de demo loopt) en bij starten of afsluiten van de demo. */
export const onDemoCoach = (callback: (coach: Coach | null) => void): (() => void) => {
  coachLuisteraars.add(callback);
  const data = lees();
  if (data) callback(kopie(data.coach));
  return () => coachLuisteraars.delete(callback);
};

// ============================================
// START EN EINDE
// ============================================

export const startDemo = () => {
  const data = maakDemoData(new Date());
  schrijf(data);
  coachLuisteraars.forEach(cb => cb(kopie(data.coach)));
};

/** Wist alle demo-gegevens: team, spelers, wedstrijden en daarmee ook de statistieken. */
export const stopDemo = () => {
  sessionStorage.removeItem(OPSLAG_SLEUTEL);
  meldWedstrijden(null);
  coachLuisteraars.forEach(cb => cb(null));
};

// ============================================
// ZELFDE FUNCTIES ALS firebaseLive
// ============================================

const teamVan = (teamId: string): DemoTeam | null => lees()?.teams[teamId] ?? null;

export const getTeam = async (teamId: string): Promise<Team | null> => {
  const t = teamVan(teamId);
  return t ? kopie(t.team) : null;
};

export const updateTeam = async (teamId: string, updates: Partial<Team>): Promise<void> => {
  wijzig(data => {
    const t = data.teams[teamId];
    if (t) t.team = { ...t.team, ...updates, updatedAt: new Date().toISOString() };
  });
};

export const getSpelers = async (teamId: string): Promise<Speler[]> => kopie(teamVan(teamId)?.spelers || []);

/** Zelfde gedrag als Firebase: opslaan voegt toe of werkt bij, verwijderen gaat apart. */
export const saveSpelers = async (teamId: string, spelers: Speler[]): Promise<void> => {
  wijzig(data => {
    const t = data.teams[teamId];
    if (!t) return;
    spelers.forEach(speler => {
      const schoon: Speler = { id: speler.id, naam: speler.naam, type: speler.type || 'vast' };
      if (speler.team) schoon.team = speler.team;
      const index = t.spelers.findIndex(s => s.id === speler.id);
      if (index >= 0) t.spelers[index] = { ...t.spelers[index], ...schoon };
      else t.spelers.push(schoon);
    });
  });
};

export const deleteSpeler = async (teamId: string, spelerId: string): Promise<void> => {
  wijzig(data => {
    const t = data.teams[teamId];
    if (t) t.spelers = t.spelers.filter(s => `speler_${s.id}` !== spelerId);
  });
};

export const getWedstrijden = async (teamId: string): Promise<Wedstrijd[]> =>
  kopie(gesorteerd(teamVan(teamId)?.wedstrijden || []));

export const onWedstrijdenChange = (teamId: string, callback: (wedstrijden: Wedstrijd[]) => void): (() => void) => {
  const luisteraar = { teamId, callback };
  wedstrijdLuisteraars.add(luisteraar);
  callback(kopie(gesorteerd(teamVan(teamId)?.wedstrijden || [])));
  return () => wedstrijdLuisteraars.delete(luisteraar);
};

export const saveWedstrijden = async (teamId: string, wedstrijden: Wedstrijd[]): Promise<void> => {
  wijzig(data => {
    const t = data.teams[teamId];
    if (!t) return;
    wedstrijden.forEach(w => {
      const nieuw = kopie({ ...w, updatedAt: new Date().toISOString() });
      const index = t.wedstrijden.findIndex(bestaand => bestaand.id === w.id);
      if (index >= 0) t.wedstrijden[index] = nieuw;
      else t.wedstrijden.push(nieuw);
    });
  });
};

export const deleteWedstrijd = async (teamId: string, wedstrijdId: string): Promise<void> => {
  wijzig(data => {
    const t = data.teams[teamId];
    if (t) t.wedstrijden = t.wedstrijden.filter(w => `wedstrijd_${w.id}` !== wedstrijdId);
  });
};

export const createTeam = async (_uid: string, clubNaam: string, teamNaam: string): Promise<string> => {
  const teamId = `${DEMO_PREFIX}team_${Date.now()}`;
  const now = new Date().toISOString();
  wijzig(data => {
    data.teams[teamId] = {
      team: { teamId, clubNaam, teamNaam, coaches: [data.coach.uid], createdAt: now, updatedAt: now },
      spelers: [],
      wedstrijden: []
    };
    data.coach.teamIds = [...data.coach.teamIds, teamId];
  });
  return teamId;
};

export const deleteTeam = async (_uid: string, teamId: string): Promise<void> => {
  wijzig(data => {
    delete data.teams[teamId];
    data.coach.teamIds = data.coach.teamIds.filter(id => id !== teamId);
  });
};

export const saveStandaardTeam = async (_uid: string, teamId: string): Promise<void> => {
  wijzig(data => { data.coach.standaardTeamId = teamId; });
};

export const getTeamCoaches = async (teamId: string): Promise<Coach[]> => {
  const data = lees();
  return data && data.teams[teamId] ? [kopie(data.coach)] : [];
};

export const NIET_IN_DEMO = 'Dit kan niet in de demo. Maak een eigen account aan om coaches uit te nodigen.';

// ============================================
// HET STANDAARD DEMOTEAM
// ============================================

const DEMO_SPELERS = ['Daan', 'Sem', 'Lucas', 'Noah', 'Finn', 'Levi', 'Mila', 'Saar', 'Julia'];
const FORMATIE: FormatieId = '6x6-vliegtuig';

const dagenVanaf = (vandaag: Date, dagen: number) => {
  const d = new Date(vandaag);
  d.setDate(d.getDate() + dagen);
  return naarDatum(d);
};

const legeKwarten = (): Kwart[] =>
  [1, 2, 3, 4].map(nummer => ({
    nummer,
    minuten: getStandaardMinuten(FORMATIE, 'O10'),
    opstelling: Object.fromEntries(formaties[FORMATIE].map(pos => [pos, ''])),
    wissels: [],
    doelpunten: [],
    aantekeningen: '',
    themaBeoordelingen: {},
    observaties: []
  }));

/** Vult alle kwarten met de automatische opstelling, zoals een coach dat ook kan doen. */
const vulOpstellingen = (wedstrijd: Wedstrijd, spelers: Speler[], eerder: Wedstrijd[]): Wedstrijd => {
  let w = wedstrijd;
  w.kwarten.forEach((_, kwartIndex) => {
    const resultaat = maakAutoOpstelling({ wedstrijd: w, kwartIndex, spelers, wedstrijden: eerder, metWissels: true });
    w = { ...w, kwarten: w.kwarten.map((k, i) => (i === kwartIndex ? pasAutoOpstellingToe(k, resultaat) : k)) };
  });
  return w;
};

/** Doelpunten per kwart: [eigen, tegen]. De scorers komen uit de veldspelers van dat kwart. */
const zetDoelpunten = (wedstrijd: Wedstrijd, perKwart: [number, number][]): Wedstrijd => {
  let teller = 0;
  return {
    ...wedstrijd,
    kwarten: wedstrijd.kwarten.map((kwart, i) => {
      const [eigen, tegen] = perKwart[i] || [0, 0];
      const veld = Object.entries(kwart.opstelling)
        .filter(([pos, id]) => pos !== 'Keeper' && id)
        .map(([, id]) => Number(id));
      const doelpunten: Doelpunt[] = [];
      for (let n = 0; n < eigen; n++) {
        teller++;
        const spelerId = veld[(teller * 3) % veld.length];
        const assistId = veld[(teller * 3 + 1) % veld.length];
        doelpunten.push({ id: wedstrijd.id + teller, type: 'eigen', spelerId, ...(n % 2 === 0 && { assistId }) });
      }
      for (let n = 0; n < tegen; n++) {
        teller++;
        doelpunten.push({ id: wedstrijd.id + teller, type: 'tegenstander' });
      }
      return { ...kwart, doelpunten };
    })
  };
};

export const maakDemoData = (vandaag: Date): DemoData => {
  const now = vandaag.toISOString();
  const basisId = vandaag.getTime();
  const spelers: Speler[] = DEMO_SPELERS.map((naam, i) => ({ id: basisId + i, naam, type: 'vast' }));

  const nieuweWedstrijd = (n: number, dagen: number, tegenstander: string, thuisUit: 'thuis' | 'uit'): Wedstrijd => ({
    id: basisId + 1000 * n,
    datum: dagenVanaf(vandaag, dagen),
    tijd: '09:30',
    tegenstander,
    thuisUit,
    type: 'competitie',
    formatie: FORMATIE,
    afwezigeSpelers: [],
    notities: '',
    themas: [],
    isAfgelast: false,
    kwarten: legeKwarten()
  });

  // Twee gespeelde wedstrijden, zodat de statistieken meteen iets laten zien
  const eerste = zetDoelpunten(
    { ...vulOpstellingen(nieuweWedstrijd(1, -14, 'VV Voorbeeld JO10-2', 'thuis'), spelers, []), afgerond: true },
    [[1, 0], [0, 1], [2, 0], [1, 1]]
  );
  const tweede = zetDoelpunten(
    {
      ...vulOpstellingen(
        { ...nieuweWedstrijd(2, -7, 'SV Testdorp JO10-1', 'uit'), afwezigeSpelers: [spelers[8].id] },
        spelers,
        [eerste]
      ),
      afgerond: true
    },
    [[0, 1], [1, 0], [0, 0], [1, 2]]
  );
  // En een komende wedstrijd om zelf een opstelling voor te maken
  const komend = nieuweWedstrijd(3, 4, 'FC Oefenstad JO10-3', 'thuis');

  const team: Team = {
    teamId: DEMO_TEAM_ID,
    clubNaam: 'Demo FC',
    teamNaam: 'JO10-1',
    coaches: [DEMO_COACH_UID],
    leeftijd: 'O10',
    vasteKeeperId: null,
    agendaUrl: null,
    createdAt: now,
    updatedAt: now
  };

  const coach: Coach = {
    uid: DEMO_COACH_UID,
    email: 'demo@voorbeeld.nl',
    naam: 'Demo coach',
    teamIds: [DEMO_TEAM_ID],
    standaardTeamId: DEMO_TEAM_ID,
    rol: 'admin',
    createdAt: now
  };

  return { coach, teams: { [DEMO_TEAM_ID]: { team, spelers, wedstrijden: [eerste, tweede, komend] } } };
};
