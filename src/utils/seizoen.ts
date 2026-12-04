import { ALLE_THEMAS, formaties, Speler, Wedstrijd } from '../types';
import { getKwartFormatie, getVeldType } from './formaties';
import { getUitslag, isGespeeld, Uitslag } from './uitslag';
import { getGespeeldeMinuten, getGespeeldePosities } from './wissels';

export interface PositieTelling {
  positie: string;
  kwarten: number;
  gewonnen: number;
}

export interface SpelerSeizoen {
  id: number;
  naam: string;
  wedstrijden: number;
  minuten: number;
  percentage: number;  // Van de speeltijd in wedstrijden waarin de speler meedeed
  keeper: number;      // Aantal kwarten op doel
  doelpunten: number;
  posities: PositieTelling[];
  nogNiet: string[];   // Posities waar de speler nog niet heeft gestaan
}

/** Gespeelde wedstrijden, nieuwste eerst. Komende en afgelaste wedstrijden tellen nergens in mee. */
export function getGespeeldeWedstrijden(wedstrijden: Wedstrijd[], nu = new Date()): Wedstrijd[] {
  return wedstrijden
    .filter(w => !w.isAfgelast && isGespeeld(w, nu))
    .sort((a, b) => `${b.datum} ${b.tijd || ''}`.localeCompare(`${a.datum} ${a.tijd || ''}`));
}

const telDoelpunten = (wedstrijd: Wedstrijd, kwartIndex: number) => {
  const doelpunten = wedstrijd.kwarten[kwartIndex]?.doelpunten || [];
  const eigen = doelpunten.filter(d => d.type === 'eigen').length;
  return { eigen, tegen: doelpunten.length - eigen };
};

/** Alle posities op het speelveld van de laatste wedstrijd, in de formaties die het team daarop speelde. */
function getTeamPosities(gespeeld: Wedstrijd[]): string[] {
  if (gespeeld.length === 0) return [];
  const gebruikt = gespeeld.flatMap(w => w.kwarten.map(k => getKwartFormatie(w, k)));
  const veld = getVeldType(gebruikt[0]);
  return [...new Set(gebruikt.filter(f => getVeldType(f) === veld).flatMap(f => formaties[f]))];
}

/** Het seizoen per speler; wie naar verhouding het minst speelde staat bovenaan. */
export function getSpelersSeizoen(gespeeld: Wedstrijd[], spelers: Speler[]): SpelerSeizoen[] {
  const teamPosities = getTeamPosities(gespeeld);

  return spelers
    .map(({ id, naam }) => {
      const sleutel = String(id);
      const posities = new Map<string, PositieTelling>();
      let wedstrijden = 0, minuten = 0, mogelijk = 0, doelpunten = 0;

      gespeeld.forEach(w => {
        let inWedstrijd = 0;
        w.kwarten.forEach((kwart, i) => {
          inWedstrijd += getGespeeldeMinuten(kwart)[sleutel] || 0;
          doelpunten += (kwart.doelpunten || []).filter(d => d.type === 'eigen' && d.spelerId === id).length;

          const { eigen, tegen } = telDoelpunten(w, i);
          getGespeeldePosities(kwart).filter(p => p.spelerId === sleutel).forEach(({ positie }) => {
            const telling = posities.get(positie) ?? { positie, kwarten: 0, gewonnen: 0 };
            telling.kwarten += 1;
            if (eigen > tegen) telling.gewonnen += 1;
            posities.set(positie, telling);
          });
        });
        if (inWedstrijd === 0) return;
        wedstrijden += 1;
        minuten += inWedstrijd;
        mogelijk += w.kwarten.reduce((som, k) => som + k.minuten, 0);
      });

      return {
        id,
        naam,
        wedstrijden,
        minuten,
        percentage: mogelijk > 0 ? Math.round((minuten / mogelijk) * 100) : 0,
        keeper: posities.get('Keeper')?.kwarten ?? 0,
        doelpunten,
        posities: [...posities.values()].sort((a, b) => b.kwarten - a.kwarten || b.gewonnen - a.gewonnen),
        nogNiet: teamPosities.filter(p => !posities.has(p))
      };
    })
    .sort((a, b) => a.percentage - b.percentage || a.naam.localeCompare(b.naam));
}

export interface Balans {
  gewonnen: number;
  gelijk: number;
  verloren: number;
  voor: number;
  tegen: number;
}

/** Resultaten van alle wedstrijden waarvan de uitslag bekend is. */
export function getBalans(wedstrijden: Wedstrijd[]): Balans {
  const uitslagen = wedstrijden.map(getUitslag).filter((u): u is Uitslag => u !== null);
  return {
    gewonnen: uitslagen.filter(u => u.eigen > u.tegen).length,
    gelijk: uitslagen.filter(u => u.eigen === u.tegen).length,
    verloren: uitslagen.filter(u => u.eigen < u.tegen).length,
    voor: uitslagen.reduce((som, u) => som + u.eigen, 0),
    tegen: uitslagen.reduce((som, u) => som + u.tegen, 0)
  };
}

/** Doelpunten voor en tegen, per kwart opgeteld over alle wedstrijden. */
export function getDoelpuntenPerKwart(wedstrijden: Wedstrijd[]): { eigen: number; tegen: number }[] {
  const aantalKwarten = Math.max(0, ...wedstrijden.map(w => w.kwarten.length));
  return Array.from({ length: aantalKwarten }, (_, i) => {
    const perWedstrijd = wedstrijden.map(w => telDoelpunten(w, i));
    return {
      eigen: perWedstrijd.reduce((som, d) => som + d.eigen, 0),
      tegen: perWedstrijd.reduce((som, d) => som + d.tegen, 0)
    };
  });
}

/** Per beoordeeld wedstrijdthema hoe vaak het goed ging of beter kon; wat het vaakst beter kan staat bovenaan. */
export function telThemas(wedstrijden: Wedstrijd[]): { label: string; goed: number; beter: number }[] {
  const kwarten = wedstrijden.flatMap(w => w.kwarten);
  const tel = (id: string, oordeel: string) => kwarten.filter(k => k.themaBeoordelingen?.[id] === oordeel).length;
  return ALLE_THEMAS.map(t => ({ label: t.label, goed: tel(t.id, 'goed'), beter: tel(t.id, 'beter') }))
    .filter(t => t.goed + t.beter > 0)
    .sort((a, b) => b.beter - a.beter || a.goed - b.goed);
}
