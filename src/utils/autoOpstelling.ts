import { formaties, Kwart, Speler, Wedstrijd, Wissel } from '../types';
import { getKwartFormatie } from './formaties';
import { getGespeeldeWedstrijden } from './seizoen';
import { getWisselMinuut } from './speeltijd';
import { getGespeeldeMinuten, getGespeeldePosities, getKeepers, speelKwart } from './wissels';

/**
 * Automatische opstelling van één kwart.
 *
 * 1. Wie speelt: wie in deze wedstrijd de minste minuten heeft (andere kwarten, gespeeld of gepland).
 *    Gelijk? Dan eerst wie vorig kwart op de bank zat, dan wie dit seizoen relatief het minst speelde.
 * 2. Keeper: de vaste keeper, anders wie deze wedstrijd nog niet op doel stond en ervaring heeft,
 *    met het minste aantal keeperbeurten dit seizoen.
 * 3. Posities: de verdeling waarbij spelers zo veel mogelijk staan waar ze eerder het meest stonden.
 *    Een plek in dezelfde linie of aan dezelfde kant telt half of een kwart mee, zodat dat ook werkt
 *    bij een andere formatie.
 * 4. Optioneel: wie op de bank blijft, komt halverwege erin voor de veldspeler met de meeste minuten.
 *
 * Plekken in `vast` blijven staan.
 */

export interface AutoInvoer {
  wedstrijd: Wedstrijd;
  kwartIndex: number;
  spelers: Speler[];
  wedstrijden: Wedstrijd[];
  vasteKeeperId?: number;
  /** Deze plekken laat de automaat staan. */
  vast?: Record<string, string>;
  /** Plan wissels halverwege voor wie anders het hele kwart op de bank zit. */
  metWissels?: boolean;
  /** 0 = de beste opstelling; hoger = een andere suggestie. */
  variant?: number;
}

export interface AutoResultaat {
  opstelling: Record<string, string>;
  wissels: Wissel[];
  uitleg: string[];
}

type Linie = 'K' | 'A' | 'M' | 'V';
type Kant = 'L' | 'C' | 'R';

export function getLinie(positie: string): Linie {
  const p = positie.toLowerCase();
  if (p === 'keeper') return 'K';
  if (p.includes('achter')) return 'A';
  if (p.includes('voor') || p === 'spits') return 'V';
  return 'M';  // Midden, en Links/Rechts in het vliegtuig
}

export function getKant(positie: string): Kant {
  if (positie.startsWith('Links')) return 'L';
  if (positie.startsWith('Rechts')) return 'R';
  return 'C';
}

/** Per speler: welk deel van de tijd op het veld (zonder keeper) stond die op elke positie, linie en kant. */
export function getPositieProfielen(gespeeld: Wedstrijd[]) {
  const profielen: Record<string, { posities: Record<string, number>; linies: Record<string, number>; kanten: Record<string, number>; totaal: number }> = {};

  gespeeld.forEach((wedstrijd, i) => {
    const gewicht = 1 / (1 + i * 0.1);  // Recente wedstrijden tellen zwaarder
    wedstrijd.kwarten.forEach(kwart => {
      speelKwart(kwart).periodes.forEach(({ spelerId, positie, van, tot }) => {
        if (positie === 'Keeper') return;
        const p = (profielen[spelerId] ??= { posities: {}, linies: {}, kanten: {}, totaal: 0 });
        const m = (tot - van) * gewicht;
        p.posities[positie] = (p.posities[positie] || 0) + m;
        p.linies[getLinie(positie)] = (p.linies[getLinie(positie)] || 0) + m;
        p.kanten[getKant(positie)] = (p.kanten[getKant(positie)] || 0) + m;
        p.totaal += m;
      });
    });
  });

  const score = (spelerId: string, positie: string): number => {
    const p = profielen[spelerId];
    if (!p || p.totaal === 0) return 0;
    return (
      (p.posities[positie] || 0) / p.totaal +
      (0.5 * (p.linies[getLinie(positie)] || 0)) / p.totaal +
      (0.25 * (p.kanten[getKant(positie)] || 0)) / p.totaal
    );
  };
  const meestePositie = (spelerId: string): string | null => {
    const p = profielen[spelerId];
    if (!p) return null;
    return Object.entries(p.posities).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  };
  return { score, meestePositie };
}

/** Voorspelbaar toeval, zodat dezelfde variant dezelfde suggestie geeft. */
function maakToeval(seed: number) {
  let a = seed * 2654435761;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Beste verdeling van spelers over posities (alle mogelijkheden; bij 7 spelers zijn dat er 5040). */
function verdeel(spelerIds: string[], posities: string[], score: (s: string, p: string) => number): Record<string, string> {
  let beste: string[] = [];
  let besteScore = -Infinity;
  const gekozen: string[] = [];
  const gebruikt = new Set<number>();

  const probeer = (som: number) => {
    const i = gekozen.length;
    if (i === posities.length || i === spelerIds.length) {
      if (som > besteScore) { besteScore = som; beste = [...gekozen]; }
      return;
    }
    for (let s = 0; s < spelerIds.length; s++) {
      if (gebruikt.has(s)) continue;
      gebruikt.add(s); gekozen.push(spelerIds[s]);
      probeer(som + score(spelerIds[s], posities[i]));
      gekozen.pop(); gebruikt.delete(s);
    }
  };
  probeer(0);
  return Object.fromEntries(posities.map((p, i) => [p, beste[i] || '']));
}

export function maakAutoOpstelling({
  wedstrijd,
  kwartIndex,
  spelers,
  wedstrijden,
  vasteKeeperId,
  vast = {},
  metWissels = false,
  variant = 0
}: AutoInvoer): AutoResultaat {
  const kwart = wedstrijd.kwarten[kwartIndex];
  const posities = formaties[getKwartFormatie(wedstrijd, kwart)];
  const toeval = maakToeval(variant + 1);
  const ruis = () => (variant > 0 ? toeval() : 0);
  const naam = (id: string) => spelers.find(s => s.id.toString() === id)?.naam || '?';
  const uitleg: string[] = [];

  const beschikbaar = spelers.filter(s => !wedstrijd.afwezigeSpelers?.includes(s.id)).map(s => s.id.toString());
  const vasteSpelers = new Set(spelers.filter(s => s.type !== 'gast').map(s => s.id.toString()));

  // Speeltijd en keeperbeurten in deze wedstrijd, uit de andere kwarten
  const andere = wedstrijd.kwarten.filter((_, i) => i !== kwartIndex);
  const minuten: Record<string, number> = {};
  andere.forEach(k => Object.entries(getGespeeldeMinuten(k)).forEach(([id, m]) => { minuten[id] = (minuten[id] || 0) + m; }));
  const keeperDezeWedstrijd = new Set(andere.flatMap(k => getKeepers(k)));
  const vorig = wedstrijd.kwarten[kwartIndex - 1];
  const vorigeMinuten = vorig ? getGespeeldeMinuten(vorig) : null;
  const zatVorigKwartOpBank = (id: string) => !!vorigeMinuten && !vorigeMinuten[id];
  const vorigeKeepers = vorig ? new Set(getKeepers(vorig)) : new Set<string>();
  const veldIn = (k: Kwart | undefined) =>
    new Set(k ? getGespeeldePosities(k).filter(p => p.positie !== 'Keeper').map(p => p.spelerId) : []);
  const veldVorig = veldIn(vorig);
  // Een keeper speelt het kwart ervoor of erna ook in het veld (behalve de vaste keeper)
  const veldVoorVorig = veldIn(wedstrijd.kwarten[kwartIndex - 2]);
  const moetVeldspelen = new Set(
    [...vorigeKeepers].filter(id => id !== vasteKeeperId?.toString() && !veldVoorVorig.has(id))
  );

  // Het seizoen tot deze wedstrijd
  const historie = getGespeeldeWedstrijden(wedstrijden).filter(w => w.id !== wedstrijd.id && w.datum <= wedstrijd.datum);
  const seizoenMinuten: Record<string, number> = {};
  const seizoenMogelijk: Record<string, number> = {};
  const seizoenKeeper: Record<string, number> = {};
  historie.forEach(w => {
    const duur = w.kwarten.reduce((som, k) => som + k.minuten, 0);
    const mee = new Set<string>();
    w.kwarten.forEach(k => {
      Object.entries(getGespeeldeMinuten(k)).forEach(([id, m]) => { seizoenMinuten[id] = (seizoenMinuten[id] || 0) + m; mee.add(id); });
      getKeepers(k).forEach(id => { seizoenKeeper[id] = (seizoenKeeper[id] || 0) + 1; });
    });
    mee.forEach(id => { seizoenMogelijk[id] = (seizoenMogelijk[id] || 0) + duur; });
  });
  const percentages = beschikbaar.filter(id => vasteSpelers.has(id) && seizoenMogelijk[id]).map(id => seizoenMinuten[id] / seizoenMogelijk[id]);
  const gemiddeld = percentages.length ? percentages.reduce((a, b) => a + b, 0) / percentages.length : 0.5;
  // Gastspelers hebben geen eigen seizoen: die tellen als gemiddeld
  const seizoenPct = (id: string) =>
    vasteSpelers.has(id) && seizoenMogelijk[id] ? seizoenMinuten[id] / seizoenMogelijk[id] : gemiddeld;

  const { score: positieScore, meestePositie } = getPositieProfielen(historie);

  // Vaste plekken, alleen met spelers die er zijn
  const opstelling: Record<string, string> = Object.fromEntries(posities.map(p => [p, '']));
  Object.entries(vast).forEach(([p, id]) => { if (p in opstelling && id && beschikbaar.includes(id)) opstelling[p] = id; });
  const bezet = new Set(Object.values(opstelling).filter(Boolean));

  // Vaste keeper in het doel
  if (!opstelling.Keeper && vasteKeeperId !== undefined) {
    const id = vasteKeeperId.toString();
    if (beschikbaar.includes(id) && !bezet.has(id)) { opstelling.Keeper = id; bezet.add(id); uitleg.push(`🧤 ${naam(id)} op doel (vaste keeper)`); }
  }

  // 1. Wie speelt
  const vrij = posities.filter(p => !opstelling[p]);
  const kandidaten = beschikbaar.filter(id => !bezet.has(id));
  const prioriteit = kandidaten
    .map(id => ({ id, moet: moetVeldspelen.has(id) ? 0 : 1, m: minuten[id] || 0, bank: zatVorigKwartOpBank(id) ? 0 : 1, pct: seizoenPct(id), r: ruis() }))
    .sort((a, b) => a.moet - b.moet || a.m - b.m || a.bank - b.bank || a.pct - b.pct || a.r - b.r);
  const spelen = prioriteit.slice(0, vrij.length).map(p => p.id);
  const opBank = prioriteit.slice(vrij.length).map(p => p.id);

  // 2. Keeper
  if (!opstelling.Keeper && spelen.length) {
    const keeper = [...spelen]
      .filter(id => !moetVeldspelen.has(id) || spelen.length === 1)
      .map(id => ({
        id,
        dezeWedstrijd: keeperDezeWedstrijd.has(id) ? 1 : 0,
        vorige: vorigeKeepers.has(id) ? 1 : 0,
        // Zonder veldspel in het vorige kwart moet dat in het volgende, en dat bestaat niet altijd
        veld: veldVorig.has(id) || !vorig ? 0 : 1,
        ervaring: seizoenKeeper[id] ? 0 : 1,
        beurten: seizoenKeeper[id] || 0,
        r: ruis()
      }))
      .sort((a, b) => a.dezeWedstrijd - b.dezeWedstrijd || a.vorige - b.vorige || a.veld - b.veld || a.ervaring - b.ervaring || a.beurten - b.beurten || a.r - b.r)[0].id;
    opstelling.Keeper = keeper;
    spelen.splice(spelen.indexOf(keeper), 1);
    uitleg.push(`🧤 ${naam(keeper)} op doel (${seizoenKeeper[keeper] || 0}× keeper dit seizoen)`);
  }

  // 3. Posities
  const veldPosities = posities.filter(p => !opstelling[p]);
  const ruisPerPaar: Record<string, number> = {};
  const score = (id: string, p: string) => positieScore(id, p) + (variant > 0 ? (ruisPerPaar[`${id}/${p}`] ??= toeval() * 0.4) : 0);
  Object.assign(opstelling, verdeel(spelen, veldPosities, score));
  spelen.forEach(id => {
    const positie = Object.keys(opstelling).find(p => opstelling[p] === id)!;
    const meest = meestePositie(id);
    if (meest === positie) uitleg.push(`📍 ${naam(id)} op ${positie.toLowerCase()}: daar stond die het meest`);
  });

  // 4. Bank en wissels halverwege
  const wissels: Wissel[] = [];
  if (opBank.length) {
    const halve = getWisselMinuut(kwart);
    if (metWissels) {
      const vastIds = new Set(Object.values(vast));
      const eruitKandidaten = Object.entries(opstelling)
        .filter(([p, id]) => p !== 'Keeper' && id && !vastIds.has(id))
        .map(([p, id]) => ({ p, id, m: minuten[id] || 0, r: ruis() }))
        .sort((a, b) => b.m - a.m || a.r - b.r);
      opBank.forEach(inId => {
        if (!eruitKandidaten.length) return;
        // Van de spelers met de meeste minuten: de plek die het best bij de invaller past
        const topM = eruitKandidaten[0].m;
        const top = eruitKandidaten.filter(k => k.m === topM);
        const keus = top.sort((a, b) => positieScore(inId, b.p) - positieScore(inId, a.p))[0];
        eruitKandidaten.splice(eruitKandidaten.indexOf(keus), 1);
        wissels.push({ id: wissels.length + 1, positie: keus.p, wisselSpelerId: inId });
        uitleg.push(`🔄 ${naam(inId)} halverwege (na ${halve} min) voor ${naam(keus.id)}`);
      });
    }
    const blijftOpBank = opBank.filter(id => !wissels.some(w => w.wisselSpelerId === id));
    if (blijftOpBank.length) {
      uitleg.unshift(`🪑 Bank: ${blijftOpBank.map(id => `${naam(id)} (${Math.round(minuten[id] || 0)} min)`).join(', ')}`);
    }
  }

  return { opstelling, wissels, uitleg };
}

/** Het kwart met de automatische opstelling erin. Wissels van dit kwart worden vervangen. */
export function pasAutoOpstellingToe(kwart: Kwart, resultaat: AutoResultaat): Kwart {
  return { ...kwart, opstelling: resultaat.opstelling, wissels: resultaat.wissels };
}

export interface AutoWedstrijdResultaat {
  kwarten: Kwart[];
  /** Per kwart dat is ingevuld: kwartnummer en uitleg. */
  uitleg: { nummer: number; regels: string[] }[];
  /** Per kwart de plekken die bleven staan, voor een volgende suggestie. */
  vast: Record<number, Record<string, string>>;
}

/** Plekken die de coach al vulde: bij een half gevuld kwart blijven die staan, een vol kwart wordt opnieuw gemaakt. */
export function getVastePlekken(kwart: Kwart): Record<string, string> {
  const gevuld = Object.entries(kwart.opstelling).filter(([, id]) => id);
  return gevuld.length < Object.keys(kwart.opstelling).length ? Object.fromEntries(gevuld) : {};
}

/**
 * Vul alle kwarten die nog niet zijn begonnen, één voor één. Zo telt de speeltijd van het
 * vorige kwart mee bij het volgende. Kwarten met de klok gestart blijven zoals ze zijn.
 */
export function maakAutoWedstrijd(
  invoer: Omit<AutoInvoer, 'kwartIndex' | 'vast'> & { vast?: Record<number, Record<string, string>> }
): AutoWedstrijdResultaat {
  const { wedstrijd, variant = 0 } = invoer;
  const open = wedstrijd.kwarten.flatMap((k, i) => (k.klok ? [] : [i]));
  const vast = invoer.vast ?? Object.fromEntries(open.map(i => [i, getVastePlekken(wedstrijd.kwarten[i])]));

  // Eerst alles leeg (behalve de vaste plekken), zodat oude invulling van latere kwarten niet meetelt
  let kwarten = wedstrijd.kwarten.map((k, i) =>
    open.includes(i)
      ? { ...k, opstelling: Object.fromEntries(Object.keys(k.opstelling).map(p => [p, vast[i]?.[p] || ''])), wissels: [] }
      : k
  );

  const uitleg: AutoWedstrijdResultaat['uitleg'] = [];
  open.forEach(i => {
    const resultaat = maakAutoOpstelling({ ...invoer, wedstrijd: { ...wedstrijd, kwarten }, kwartIndex: i, vast: vast[i], variant: variant === 0 ? 0 : variant * 10 + i });
    kwarten = kwarten.map((k, j) => (j === i ? pasAutoOpstellingToe(k, resultaat) : k));
    uitleg.push({ nummer: kwarten[i].nummer, regels: resultaat.uitleg });
  });
  return { kwarten, uitleg, vast };
}
