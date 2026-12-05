import { Kwart, Wedstrijd } from '../types';

const MINUUT = 60_000;

/** Minuten op de klok. De klok stopt vanzelf als de speeltijd om is. */
export function getKlokMinuten({ klok, minuten }: Kwart, nu: number): number {
  if (!klok) return 0;
  const lopend = klok.gestartOp === null ? 0 : Math.max(nu - klok.gestartOp, 0);
  return Math.min((klok.verstrekenMs + lopend) / MINUUT, minuten);
}

/** De hoeveelste minuut er bezig is (de eerste is 1); onbekend als de klok niet is gestart of het kwart voorbij is. */
export function getSpeelminuut(wedstrijd: Wedstrijd, kwartIndex: number, nu: number): number | undefined {
  const kwart = wedstrijd.kwarten[kwartIndex];
  if (!kwart.klok || isAfgelopen(wedstrijd, kwartIndex)) return undefined;
  return Math.min(Math.floor(getKlokMinuten(kwart, nu)) + 1, Math.ceil(kwart.minuten));
}

export function isTijdOm(kwart: Kwart, nu: number): boolean {
  return !!kwart.klok && getKlokMinuten(kwart, nu) >= kwart.minuten;
}

export function isLaterKwartGestart(wedstrijd: Wedstrijd, kwartIndex: number): boolean {
  return wedstrijd.kwarten.some((k, i) => i > kwartIndex && k.klok);
}

/** Een kwart is voorbij als de coach het heeft afgesloten of een later kwart is gestart. */
export function isAfgelopen(wedstrijd: Wedstrijd, kwartIndex: number): boolean {
  return !!wedstrijd.kwarten[kwartIndex].klok?.beeindigd || isLaterKwartGestart(wedstrijd, kwartIndex);
}

const pauzeer = (kwart: Kwart, nu: number): Kwart =>
  kwart.klok && kwart.klok.gestartOp !== null
    ? { ...kwart, klok: { gestartOp: null, verstrekenMs: getKlokMinuten(kwart, nu) * MINUUT } }
    : kwart;

const wijzigKwart = (wedstrijd: Wedstrijd, kwartIndex: number, wijzig: (k: Kwart) => Kwart): Wedstrijd => ({
  ...wedstrijd,
  kwarten: wedstrijd.kwarten.map((k, i) => (i === kwartIndex ? wijzig(k) : k))
});

/** Start of hervat de klok van een kwart. Er loopt altijd maar één klok tegelijk. */
export function startKlok(wedstrijd: Wedstrijd, kwartIndex: number, nu: number): Wedstrijd {
  return {
    ...wedstrijd,
    kwarten: wedstrijd.kwarten.map((k, i) =>
      i === kwartIndex
        ? { ...k, klok: { gestartOp: nu, verstrekenMs: getKlokMinuten(k, nu) * MINUUT } }
        : pauzeer(k, nu)
    )
  };
}

export function pauzeerKlok(wedstrijd: Wedstrijd, kwartIndex: number, nu: number): Wedstrijd {
  return wijzigKwart(wedstrijd, kwartIndex, k => pauzeer(k, nu));
}

export function verzetKlok(wedstrijd: Wedstrijd, kwartIndex: number, minuten: number, nu: number): Wedstrijd {
  return wijzigKwart(wedstrijd, kwartIndex, k => {
    if (!k.klok) return k;
    const verstrekenMs = Math.max((getKlokMinuten(k, nu) + minuten) * MINUUT, 0);
    return { ...k, klok: { gestartOp: k.klok.gestartOp === null ? null : nu, verstrekenMs } };
  });
}

/** Sluit het kwart af. De speeltijd telt altijd als het hele kwart. */
export function beeindigKwart(wedstrijd: Wedstrijd, kwartIndex: number, nu: number): Wedstrijd {
  return wijzigKwart(wedstrijd, kwartIndex, k => {
    const { klok } = pauzeer(k, nu);
    return klok ? { ...k, klok: { ...klok, beeindigd: true } } : k;
  });
}

/** Open een afgesloten kwart weer, met de klok op pauze. */
export function heropenKwart(wedstrijd: Wedstrijd, kwartIndex: number): Wedstrijd {
  return wijzigKwart(wedstrijd, kwartIndex, k =>
    k.klok ? { ...k, klok: { gestartOp: null, verstrekenMs: k.klok.verstrekenMs } } : k
  );
}

export function wisKlok(wedstrijd: Wedstrijd, kwartIndex: number): Wedstrijd {
  return wijzigKwart(wedstrijd, kwartIndex, k => {
    const zonderKlok = { ...k };
    delete zonderKlok.klok;
    return zonderKlok;
  });
}

export function formatKlok(minuten: number): string {
  const seconden = Math.floor(Math.round(minuten * MINUUT) / 1000);
  return `${Math.floor(seconden / 60)}:${String(seconden % 60).padStart(2, '0')}`;
}

/**
 * Minuut in de hele wedstrijd, zoals op tv: de minuten van de eerdere kwarten
 * tellen mee. Minuut 6 van kwart 4 met kwarten van 15 minuten is dus 51'.
 */
export function getWedstrijdminuut(wedstrijd: Wedstrijd, kwartIndex: number, minuut: number): number {
  const eerder = wedstrijd.kwarten.slice(0, kwartIndex).reduce((som, k) => som + k.minuten, 0);
  // Minuut 1 is de eerste minuut na de start, ook als een kwart op een halve minuut eindigt
  return Math.floor(eerder + minuut - 1) + 1;
}
