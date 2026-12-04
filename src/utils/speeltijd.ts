import { FormatieId, Kwart, LeeftijdId, VeldType } from '../types';
import { getVeldType } from './formaties';

/** Speelveld en speeltijd per leeftijd, voor wedstrijden van vier kwarten. */
export const LEEFTIJDEN: Record<LeeftijdId, { veld: VeldType; minutenPerKwart: number }> = {
  O8: { veld: '6x6', minutenPerKwart: 10 },
  O9: { veld: '6x6', minutenPerKwart: 10 },
  O10: { veld: '6x6', minutenPerKwart: 12.5 },
  O11: { veld: '8x8', minutenPerKwart: 15 },
  O12: { veld: '8x8', minutenPerKwart: 15 }
};

const MINUTEN_PER_VELD: Record<VeldType, number> = { '6x6': 12.5, '8x8': 15 };

const MAX_MINUTEN_PER_KWART = 60;

/** Standaard speeltijd: die van de leeftijd, tenzij op een ander speelveld wordt gespeeld. */
export function getStandaardMinuten(formatie: FormatieId, leeftijd: LeeftijdId | null): number {
  const veld = getVeldType(formatie);
  if (leeftijd && LEEFTIJDEN[leeftijd].veld === veld) return LEEFTIJDEN[leeftijd].minutenPerKwart;
  return MINUTEN_PER_VELD[veld];
}

/** Wissels vinden halverwege het kwart plaats. */
export function getWisselMinuut(kwart: Kwart): number {
  return kwart.minuten / 2;
}

/** Leest ingevoerde minuten, met komma of punt en in stappen van een halve minuut. */
export function leesMinuten(invoer: string): number | null {
  const tekst = invoer.trim().replace(',', '.');
  if (!tekst) return null;
  const minuten = Number(tekst);
  const geldig = minuten > 0 && minuten <= MAX_MINUTEN_PER_KWART && Number.isInteger(minuten * 2);
  return geldig ? minuten : null;
}

export function formatMin(minuten: number): string {
  return minuten.toLocaleString('nl-NL', { maximumFractionDigits: 2 });
}
