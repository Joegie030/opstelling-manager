import { Kwart } from '../types';

/** Is het doel leeg en speelt de vaste keeper in dit kwart ook nergens anders? */
export function kanVasteKeeperInDoel(kwart: Kwart, keeperId: number): boolean {
  const id = keeperId.toString();
  return (
    !kwart.opstelling['Keeper'] &&
    !Object.values(kwart.opstelling).includes(id) &&
    !kwart.wissels?.some(w => w.wisselSpelerId === id)
  );
}

/** Zet de vaste keeper in elk leeg doel. Eerder gemaakte keuzes blijven staan. */
export function vulVasteKeeperIn(kwarten: Kwart[], keeperId?: number): Kwart[] {
  if (keeperId === undefined) return kwarten;
  return kwarten.map(kwart =>
    kanVasteKeeperInDoel(kwart, keeperId)
      ? { ...kwart, opstelling: { ...kwart.opstelling, Keeper: keeperId.toString() } }
      : kwart
  );
}

/**
 * Zet een speler op een positie. Staat die speler al ergens anders in dit kwart,
 * dan ruilt hij van plek met de speler die op de gekozen positie stond.
 */
export function plaatsSpeler(
  opstelling: Record<string, string>,
  positie: string,
  spelerId: string
): Record<string, string> {
  const oudePositie = spelerId
    ? Object.keys(opstelling).find(pos => pos !== positie && opstelling[pos] === spelerId)
    : undefined;
  const nieuw = { ...opstelling, [positie]: spelerId };
  if (oudePositie) nieuw[oudePositie] = opstelling[positie] || '';
  return nieuw;
}
