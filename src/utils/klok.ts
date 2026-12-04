import { Klok, Kwart, Wedstrijd } from '../types';

const MINUUT = 60_000;
// Loopt de klok zo lang door na het einde, dan is hij vergeten
const UITLOOP_MINUTEN = 10;

/** Minuten op de klok; kan verder lopen dan de speeltijd. */
export function getKlokMinuten(klok: Klok | undefined, nu: number): number {
  if (!klok) return 0;
  const lopend = klok.gestartOp === null ? 0 : Math.max(nu - klok.gestartOp, 0);
  return (klok.verstrekenMs + lopend) / MINUUT;
}

/** Een kwart is voorbij als een later kwart is gestart, of als de klok is blijven lopen. */
export function isAfgelopen(wedstrijd: Wedstrijd, kwartIndex: number, nu: number): boolean {
  const kwart = wedstrijd.kwarten[kwartIndex];
  return (
    wedstrijd.kwarten.some((k, i) => i > kwartIndex && k.klok) ||
    getKlokMinuten(kwart.klok, nu) > kwart.minuten + UITLOOP_MINUTEN
  );
}

const pauzeer = (kwart: Kwart, nu: number): Kwart =>
  kwart.klok && kwart.klok.gestartOp !== null
    ? { ...kwart, klok: { gestartOp: null, verstrekenMs: getKlokMinuten(kwart.klok, nu) * MINUUT } }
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
        ? { ...k, klok: { gestartOp: nu, verstrekenMs: getKlokMinuten(k.klok, nu) * MINUUT } }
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
    const verstrekenMs = Math.max((getKlokMinuten(k.klok, nu) + minuten) * MINUUT, 0);
    return { ...k, klok: { gestartOp: k.klok.gestartOp === null ? null : nu, verstrekenMs } };
  });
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
