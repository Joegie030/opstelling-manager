import { Wedstrijd } from '../types';
import { getUitslag, isGespeeld, naarDatum } from './uitslag';

/** Een afspraak zoals die in het iCal-bestand staat. */
export interface IcalAfspraak {
  titel: string;
  omschrijving: string;
  locatie: string;
  datum: string;  // jjjj-mm-dd
  tijd: string;   // uu:mm, of leeg als er geen tijd bekend is
}

export interface Agenda {
  naam: string;
  afspraken: IcalAfspraak[];
}

/** Een afspraak die als wedstrijd van het eigen team is herkend. */
export interface GeplandeWedstrijd {
  datum: string;
  tijd: string;
  tegenstander: string;
  thuisUit: 'thuis' | 'uit';
  type?: Wedstrijd['type'];
  omschrijving: string;
  locatie: string;
}

const TIJDZONE = 'Europe/Amsterdam';

/** Maakt van een geplakte agendalink een https-adres, of null als het geen link is. */
export function leesAgendaUrl(invoer: string): string | null {
  try {
    const url = new URL(invoer.trim().replace(/^webcals?:\/\//i, 'https://'));
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

const zonderEscapes = (tekst: string) =>
  tekst.replace(/\\([\;,nN])/g, (_, teken) => (teken.toLowerCase() === 'n' ? ' ' : teken)).trim();

function leesMoment(waarde: string): { datum: string; tijd: string } | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(waarde.trim());
  if (!m) return null;
  const [, jaar, maand, dag, uur, minuut, , utc] = m;
  if (!uur) return { datum: `${jaar}-${maand}-${dag}`, tijd: '' };
  if (!utc) return { datum: `${jaar}-${maand}-${dag}`, tijd: `${uur}:${minuut}` };

  const delen = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIJDZONE, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
  }).formatToParts(new Date(`${jaar}-${maand}-${dag}T${uur}:${minuut}:00Z`));
  const deel = (soort: string) => delen.find(d => d.type === soort)?.value;
  return { datum: `${deel('year')}-${deel('month')}-${deel('day')}`, tijd: `${deel('hour')}:${deel('minute')}` };
}

/** Leest een iCal-bestand. Geeft null als het geen agenda is. */
export function leesIcal(tekst: string): Agenda | null {
  if (!/BEGIN:VCALENDAR/i.test(tekst)) return null;

  // Lange regels zijn afgebroken; het vervolg begint met een spatie of tab
  const regels = tekst.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const agenda: Agenda = { naam: '', afspraken: [] };
  const onderdelen: string[] = [];
  let velden: Record<string, string> = {};

  regels.forEach(regel => {
    const m = /^([A-Za-z0-9-]+)(?:;(?:"[^"]*"|[^":])*)?:(.*)$/.exec(regel);
    if (!m) return;
    const veld = m[1].toUpperCase();
    const waarde = m[2];

    if (veld === 'BEGIN') {
      onderdelen.push(waarde.trim().toUpperCase());
      if (waarde.trim().toUpperCase() === 'VEVENT') velden = {};
      return;
    }
    if (veld === 'END') {
      if (onderdelen.pop() !== 'VEVENT') return;
      const moment = leesMoment(velden.DTSTART || '');
      if (moment && velden.SUMMARY && velden.STATUS?.trim().toUpperCase() !== 'CANCELLED') {
        agenda.afspraken.push({
          ...moment,
          titel: zonderEscapes(velden.SUMMARY),
          omschrijving: zonderEscapes(velden.DESCRIPTION || ''),
          locatie: zonderEscapes(velden.LOCATION || '')
        });
      }
      return;
    }
    const huidig = onderdelen[onderdelen.length - 1];
    if (huidig === 'VEVENT') velden[veld] = waarde;
    if (huidig === 'VCALENDAR' && veld === 'X-WR-CALNAME') {
      agenda.naam = zonderEscapes(waarde).replace(/^voetbal\.nl\s*-\s*/i, '');
    }
  });
  return agenda;
}

/**
 * Haalt tegenstander en thuis/uit uit een titel als "PVCV O11-3-Sporting '70 O11-1".
 * Teamnamen bevatten zelf ook streepjes, dus we zoeken de eigen naam aan het begin of eind.
 */
function leesTitel(titel: string, eigenNamen: string[]): Pick<GeplandeWedstrijd, 'tegenstander' | 'thuisUit'> | null {
  const klein = titel.toLowerCase();
  for (const eigen of eigenNamen.map(n => n.trim().toLowerCase()).filter(Boolean)) {
    if (klein.startsWith(eigen)) {
      const rest = /^\s*[-–]\s*(.+)$/.exec(titel.slice(eigen.length));
      if (rest) return { tegenstander: rest[1].trim(), thuisUit: 'thuis' };
    }
    if (klein.endsWith(eigen)) {
      const rest = /^(.+?)\s*[-–]\s*$/.exec(titel.slice(0, titel.length - eigen.length));
      if (rest) return { tegenstander: rest[1].trim(), thuisUit: 'uit' };
    }
  }
  return null;
}

function leesType(omschrijving: string): Wedstrijd['type'] {
  if (/oefen|vriendschappelijk/i.test(omschrijving)) return 'oefenwedstrijd';
  if (/klasse|divisie|competitie|fase|poule/i.test(omschrijving)) return 'competitie';
  return undefined;
}

/** De wedstrijden van het eigen team, op volgorde van tijd. Andere afspraken vallen weg. */
export function getGeplandeWedstrijden(agenda: Agenda, clubNaam: string, teamNaam: string): GeplandeWedstrijd[] {
  const eigenNamen = [agenda.naam, `${clubNaam} ${teamNaam}`, teamNaam];
  return agenda.afspraken
    .flatMap(({ titel, ...rest }) => {
      const gevonden = leesTitel(titel, eigenNamen);
      return gevonden ? [{ ...rest, ...gevonden, type: leesType(rest.omschrijving) }] : [];
    })
    .sort((a, b) => `${a.datum} ${a.tijd}`.localeCompare(`${b.datum} ${b.tijd}`));
}

const kaal = (naam: string) =>
  (naam || '').normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');

function lijktOp(a: string, b: string): boolean {
  const [x, y] = [kaal(a), kaal(b)];
  if (!x || !y) return false;
  return x === y || (Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x)));
}

// Zo lang na de oude datum kan een niet-gespeelde wedstrijd nog de verplaatste zijn
const VERPLAATST_DAGEN = 45;

/**
 * Zoekt bij elke geplande wedstrijd de wedstrijd die al in de app staat.
 * Eerst op datum en tegenstander; daarna, voor verplaatste wedstrijden, op tegenstander en thuis/uit.
 */
export function koppelAgenda(
  gepland: GeplandeWedstrijd[],
  wedstrijden: Wedstrijd[],
  nu = new Date()
): { nieuw: GeplandeWedstrijd[]; bijWedstrijd: Map<number, GeplandeWedstrijd> } {
  const bijWedstrijd = new Map<number, GeplandeWedstrijd>();
  const koppel = (over: GeplandeWedstrijd[], past: (g: GeplandeWedstrijd, w: Wedstrijd) => boolean) =>
    over.filter(g => {
      const gevonden = wedstrijden.find(w => !bijWedstrijd.has(w.id) && past(g, w));
      if (gevonden) bijWedstrijd.set(gevonden.id, g);
      return !gevonden;
    });

  const kanVerplaatstZijn = (g: GeplandeWedstrijd, w: Wedstrijd) => {
    if (w.kwarten?.some(k => k.klok) || getUitslag(w)) return false;
    const dagen = (Date.parse(g.datum) - Date.parse(w.datum)) / 86_400_000;
    return !isGespeeld(w, nu) || dagen <= VERPLAATST_DAGEN;
  };

  const zonderDatum = koppel(gepland, (g, w) => g.datum === w.datum && lijktOp(g.tegenstander, w.tegenstander));
  const zonderWedstrijd = koppel(zonderDatum, (g, w) =>
    kaal(g.tegenstander) === kaal(w.tegenstander) && g.thuisUit === (w.thuisUit || 'thuis') && kanVerplaatstZijn(g, w)
  );

  const vandaag = naarDatum(nu);
  return { nieuw: zonderWedstrijd.filter(g => g.datum >= vandaag), bijWedstrijd };
}

/** Wijkt de datum of tijd in de app af van de agenda? Een wedstrijd die al begonnen is, laten we met rust. */
export function isGewijzigdInAgenda(wedstrijd: Wedstrijd, gepland: GeplandeWedstrijd): boolean {
  if (wedstrijd.kwarten?.some(k => k.klok) || getUitslag(wedstrijd)) return false;
  return gepland.datum !== wedstrijd.datum || (!!gepland.tijd && gepland.tijd !== (wedstrijd.tijd || ''));
}
