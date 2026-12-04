import { Speler, Wedstrijd } from '../types';
import { getWisselMinuut } from './speeltijd';

/**
 * Berekent statistieken voor een specifieke wedstrijd
 * - Speeltijd per speler
 * - Keeper beurten per speler
 * - Wissel minuten
 */
export function berekenWedstrijdStats(
  wedstrijd: Wedstrijd,
  spelers: Speler[]
) {
  // 🔒 DEFENSIVE: Check if kwarten exists and is array
  if (!wedstrijd || !Array.isArray(wedstrijd.kwarten)) {
    console.warn('⚠️ berekenWedstrijdStats: wedstrijd.kwarten is undefined or not an array', { wedstrijd });
    return [];
  }

  const stats: Record<number, { naam: string; minuten: number; keeperBeurten: number; wisselMinuten: number }> = {};
  
  spelers.forEach(s => {
    stats[s.id] = { naam: s.naam, minuten: 0, keeperBeurten: 0, wisselMinuten: 0 };
  });

  wedstrijd.kwarten.forEach(kwart => {
    const spelersMetMinuten: Record<string, number> = {};
    
    Object.entries(kwart.opstelling).forEach(([pos, sid]) => {
      if (sid && stats[Number(sid)]) {
        const wissel = kwart.wissels?.find(w => w.positie === pos);
        const min = wissel && wissel.wisselSpelerId ? getWisselMinuut(kwart) : kwart.minuten;
        stats[Number(sid)].minuten += min;
        spelersMetMinuten[sid] = (spelersMetMinuten[sid] || 0) + min;
        if (pos === 'Keeper') stats[Number(sid)].keeperBeurten += 1;
      }
    });
    
    kwart.wissels?.forEach(w => {
      if (w.wisselSpelerId && stats[Number(w.wisselSpelerId)]) {
        stats[Number(w.wisselSpelerId)].minuten += getWisselMinuut(kwart);
        spelersMetMinuten[w.wisselSpelerId] = (spelersMetMinuten[w.wisselSpelerId] || 0) + getWisselMinuut(kwart);
        if (w.positie === 'Keeper') stats[Number(w.wisselSpelerId)].keeperBeurten += 1;
      }
    });
    
    spelers.forEach(s => {
      const gespeeld = spelersMetMinuten[s.id.toString()] || 0;
      const wissel = kwart.minuten - gespeeld;
      if (wissel > 0) stats[s.id].wisselMinuten += wissel;
    });
  });

  return Object.values(stats);
}

/**
 * Berekent totaal aantal keeper beurten per speler over alle wedstrijden
 */
export function berekenTotaalKeeperBeurten(
  wedstrijden: Wedstrijd[],
  spelers: Speler[]
) {
  // 🔒 DEFENSIVE: Check if wedstrijden is array
  if (!Array.isArray(wedstrijden)) {
    console.warn('⚠️ berekenTotaalKeeperBeurten: wedstrijden is not an array', { wedstrijden });
    const totaalKeeperTelling: Record<number, number> = {};
    spelers.forEach(s => { totaalKeeperTelling[s.id] = 0; });
    return totaalKeeperTelling;
  }

  const totaalKeeperTelling: Record<number, number> = {};
  spelers.forEach(s => { totaalKeeperTelling[s.id] = 0; });
  
  wedstrijden.forEach(w => {
    // 🔒 DEFENSIVE: Check if w.kwarten exists
    if (!Array.isArray(w.kwarten)) {
      console.warn('⚠️ berekenTotaalKeeperBeurten: w.kwarten is undefined or not an array', { w });
      return;
    }

    w.kwarten.forEach(kwart => {
      const keeperId = kwart.opstelling['Keeper'];
      if (keeperId) {
        totaalKeeperTelling[Number(keeperId)] = (totaalKeeperTelling[Number(keeperId)] || 0) + 1;
      }
      kwart.wissels?.forEach(wissel => {
        if (wissel.positie === 'Keeper' && wissel.wisselSpelerId) {
          totaalKeeperTelling[Number(wissel.wisselSpelerId)] = (totaalKeeperTelling[Number(wissel.wisselSpelerId)] || 0) + 1;
        }
      });
    });
  });
  
  return totaalKeeperTelling;
}

/**
 * Berekent gedetailleerde speelminuten per speler
 * - Regulaire minuten (volledige kwart)
 * - Wissel minuten (gedeeltelijke kwart)
 * - Bank minuten
 * - Totaal minuten
 * - Gemiddelde per wedstrijd
 */
export function berekenSpeelminutenDetail(
  wedstrijden: Wedstrijd[],
  spelers: Speler[]
) {
  // 🔒 DEFENSIVE: Check if wedstrijden is array
  if (!Array.isArray(wedstrijden)) {
    console.warn('⚠️ berekenSpeelminutenDetail: wedstrijden is not an array', { wedstrijden });
    return [];
  }

  interface DetailStats {
    [key: number]: {
      naam: string;
      regeliarMinuten: number;
      wisselMinuten: number;
      bankMinuten: number;
      totaalMinuten: number;
      gemiddeldePerWedstrijd: number;
      wedstrijden: number;
      mogelijkeMinuten: number;  // Duur van alle wedstrijden waarin de speler meedeed
    }
  }

  const stats: DetailStats = {};
  spelers.forEach(s => {
    stats[s.id] = { 
      naam: s.naam,
      regeliarMinuten: 0,
      wisselMinuten: 0,
      bankMinuten: 0,
      totaalMinuten: 0,
      gemiddeldePerWedstrijd: 0,
      wedstrijden: 0,
      mogelijkeMinuten: 0
    };
  });

  wedstrijden.forEach(wed => {
    // 🔒 DEFENSIVE: Check if wed.kwarten exists
    if (!Array.isArray(wed.kwarten)) {
      console.warn('⚠️ berekenSpeelminutenDetail: wed.kwarten is undefined or not an array', { wed });
      return;
    }

    wed.kwarten.forEach(kwart => {
      const minutesPerKwart = kwart.minuten;
      const spelersThisKwart: Record<number, number> = {};

      Object.entries(kwart.opstelling).forEach(([pos, sid]) => {
        if (sid && stats[Number(sid)]) {
          const wissel = kwart.wissels?.find(w => w.positie === pos);
          if (wissel && wissel.wisselSpelerId) {
            stats[Number(sid)].regeliarMinuten += getWisselMinuut(kwart);
            spelersThisKwart[Number(sid)] = getWisselMinuut(kwart);
          } else {
            stats[Number(sid)].regeliarMinuten += minutesPerKwart;
            spelersThisKwart[Number(sid)] = minutesPerKwart;
          }
        }
      });

      kwart.wissels?.forEach(w => {
        if (w.wisselSpelerId && stats[Number(w.wisselSpelerId)]) {
          const minuten = getWisselMinuut(kwart);
          stats[Number(w.wisselSpelerId)].wisselMinuten += minuten;
          spelersThisKwart[Number(w.wisselSpelerId)] = (spelersThisKwart[Number(w.wisselSpelerId)] || 0) + minuten;
        }
      });

      spelers.forEach(s => {
        const gespeeld = spelersThisKwart[s.id] || 0;
        const bank = minutesPerKwart - gespeeld;
        if (bank > 0) {
          stats[s.id].bankMinuten += bank;
        }
      });
    });
  });

  wedstrijden.forEach(wed => {
    const spelersInWed = new Set<number>();
    const wedstrijdDuur = wed.kwarten.reduce((som, k) => som + k.minuten, 0);
    wed.kwarten.forEach(k => {
      Object.values(k.opstelling).forEach(sid => {
        if (sid) spelersInWed.add(Number(sid));
      });
      k.wissels?.forEach(w => {
        if (w.wisselSpelerId) spelersInWed.add(Number(w.wisselSpelerId));
      });
    });
    spelersInWed.forEach(sid => {
      if (stats[sid]) {
        stats[sid].wedstrijden += 1;
        stats[sid].mogelijkeMinuten += wedstrijdDuur;
      }
    });
  });

  Object.values(stats).forEach(stat => {
    stat.totaalMinuten = stat.regeliarMinuten + stat.wisselMinuten;
    stat.gemiddeldePerWedstrijd = stat.wedstrijden > 0 ? Math.round(stat.totaalMinuten / stat.wedstrijden * 10) / 10 : 0;
  });

  return Object.values(stats);
}

/**
 * Berekent team prestaties over alle wedstrijden
 * - Totaal doelpunten (voor en tegen)
 * - Doelsaldo
 * - Gewonnen/verloren/gelijkspel
 * - Winst percentage
 */
export function berekenTeamPrestaties(wedstrijden: Wedstrijd[]) {
  let totaalEigenDoelpunten = 0;
  let totaalTegenstanderDoelpunten = 0;
  let gewonnen = 0;
  let gelijkspel = 0;
  let verloren = 0;
  
  wedstrijden.forEach(wed => {
    let eigenDoelpunten = 0;
    let tegenstanderDoelpunten = 0;
    
    wed.kwarten.forEach(kwart => {
      if (kwart.doelpunten) {
        kwart.doelpunten.forEach(doelpunt => {
          if (doelpunt.type === 'eigen') {
            eigenDoelpunten++;
            totaalEigenDoelpunten++;
          } else {
            tegenstanderDoelpunten++;
            totaalTegenstanderDoelpunten++;
          }
        });
      }
    });
    
    if (eigenDoelpunten > tegenstanderDoelpunten) {
      gewonnen++;
    } else if (eigenDoelpunten < tegenstanderDoelpunten) {
      verloren++;
    } else if (eigenDoelpunten > 0 || tegenstanderDoelpunten > 0) {
      gelijkspel++;
    }
  });
  
  const totaalWedstrijden = gewonnen + gelijkspel + verloren;
  const winstPercentage = totaalWedstrijden > 0 ? Math.round((gewonnen / totaalWedstrijden) * 100) : 0;
  const doelsaldo = totaalEigenDoelpunten - totaalTegenstanderDoelpunten;
  
  return {
    totaalEigenDoelpunten,
    totaalTegenstanderDoelpunten,
    doelsaldo,
    gewonnen,
    gelijkspel,
    verloren,
    totaalWedstrijden,
    winstPercentage
  };
}

/**
 * Berekent topscorers over alle wedstrijden
 */
export function berekenTopscorers(
  wedstrijden: Wedstrijd[],
  spelers: Speler[]
) {
  const scorers: Record<number, { naam: string; doelpunten: number }> = {};
  
  spelers.forEach(s => {
    scorers[s.id] = { naam: s.naam, doelpunten: 0 };
  });
  
  wedstrijden.forEach(wed => {
    wed.kwarten.forEach(kwart => {
      if (kwart.doelpunten) {
        kwart.doelpunten.forEach(doelpunt => {
          if (doelpunt.type === 'eigen' && doelpunt.spelerId && scorers[doelpunt.spelerId]) {
            scorers[doelpunt.spelerId].doelpunten++;
          }
        });
      }
    });
  });
  
  return Object.values(scorers)
    .filter(s => s.doelpunten > 0)
    .sort((a, b) => b.doelpunten - a.doelpunten);
}
