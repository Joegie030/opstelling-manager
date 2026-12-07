import { useState } from 'react';
import { ArrowLeft, X, Trash2, ChevronDown, ChevronUp, ClipboardList, Flag, Play, RotateCcw } from 'lucide-react';
import { Speler, Wedstrijd, Doelpunt, FormatieId, ALLE_THEMAS, formaties } from '../types';
import Doelpunten from '../components/Doelpunten';
import { WedstrijdProvider } from '../components/WedstrijdContext';
import { WedstrijdHeader } from '../components/WedstrijdHeader';
import { WedstrijdSamenvatting } from '../components/WedstrijdSamenvatting';
import KwartObservaties from '../components/KwartObservaties';
import KwartVeld from '../components/KwartVeld';
import { getKwartFormatie } from '../utils/formaties';
import { isAfgelopen } from '../utils/klok';
import { getActiefKwart, getWedstrijdFase, heropenWedstrijd, rondWedstrijdAf } from '../utils/fase';
import { startKlok } from '../utils/klok';
import { isGespeeld } from '../utils/uitslag';
import WedstrijdDelen from '../components/WedstrijdDelen';
import { getKeepers, speelKwart } from '../utils/wissels';
import { formatMin, getWisselMinuut } from '../utils/speeltijd';
import { kanVasteKeeperInDoel, plaatsSpeler } from '../utils/keeper';
import { berekenWedstrijdStats, berekenTotaalKeeperBeurten } from '../utils/calculations';

interface Props {
  wedstrijd: Wedstrijd;
  wedstrijden: Wedstrijd[];
  spelers: Speler[];
  vasteKeeper?: Speler;
  standaardMinuten: number;
  clubNaam: string;
  teamNaam: string;
  onUpdateDatum: (datum: string) => void;
  onUpdateTegenstander: (tegenstander: string) => void;
  onUpdateThuisUit: (thuisUit: 'thuis' | 'uit') => void;
  onUpdateWedstrijdType: (type: 'competitie' | 'oefenwedstrijd' | '') => void;
  onToggleAfwezig: (spelerId: number) => void;
  onUpdateOpstelling: (kwartIndex: number, positie: string, spelerId: string) => void;
  onUpdateKwartOpstelling: (kwartIndex: number, opstelling: Record<string, string>) => void;
  onUpdateSpeeltijd: (minuten: number) => void;
  onUpdateKwartFormatie: (kwartIndex: number, formatie: FormatieId) => void;
  onPasWedstrijdAan: (wijzig: (w: Wedstrijd) => Wedstrijd) => void;
  onUpdateWissel: (kwartIndex: number, wisselIndex: number, veld: 'positie' | 'wisselSpelerId', waarde: string) => void;
  onVoegDoelpuntToe: (kwartIndex: number, doelpunt: Omit<Doelpunt, 'id'>) => void;
  onVerwijderDoelpunt: (kwartIndex: number, doelpuntId: number) => void;
  onUpdateWedstrijdNotities: (notities: string) => void;
  onUpdateWedstrijdThemas: (themas: string[]) => void;
  onUpdateKwartThemaBeoordeling: (kwartIndex: number, themaId: string, beoordeling: 'goed' | 'beter' | null) => void;
  onUpdateKwartObservaties: (kwartIndex: number, observaties: string[]) => void;
  /** Naar het scherm voor langs de lijn. */
  onNaarLive: () => void;
  onSluiten: () => void;
}

export default function WedstrijdOpstelling({
  wedstrijd,
  wedstrijden,
  spelers,
  vasteKeeper,
  standaardMinuten,
  clubNaam,
  teamNaam,
  onUpdateDatum,
  onUpdateTegenstander,
  onUpdateThuisUit,
  onUpdateWedstrijdType,
  onToggleAfwezig,
  onUpdateOpstelling,
  onUpdateKwartOpstelling,
  onUpdateSpeeltijd,
  onUpdateKwartFormatie,
  onUpdateWissel,
  onPasWedstrijdAan,
  onVoegDoelpuntToe,
  onVerwijderDoelpunt,
  onUpdateWedstrijdNotities,
  onUpdateWedstrijdThemas,
  onUpdateKwartThemaBeoordeling,
  onUpdateKwartObservaties,
  onNaarLive,
  onSluiten
}: Props) {
  
  // Open het kwart dat bezig is of hierna komt, zodat je langs de lijn meteen verder kunt
  const [actiefKwart, setActiefKwart] = useState(() => getActiefKwart(wedstrijd));
  // Geldt voor alle kwarten: wat je openklapt, blijft open als je van kwart wisselt
  const [evaluatieOpen, setEvaluatieOpen] = useState(false);
  const [delenOpen, setDelenOpen] = useState(false);
  const fase = getWedstrijdFase(wedstrijd);

  const startWedstrijd = () => {
    onPasWedstrijdAan(w => startKlok(w, 0, Date.now()));
    onNaarLive();
  };

  const rondAf = () => {
    if (!window.confirm('Wedstrijd afronden? De stand wordt de eindstand.')) return;
    onPasWedstrijdAan(w => rondWedstrijdAf(w, Date.now()));
    setDelenOpen(true);
  };
  const [regelchecksOpen, setRegelchecksOpen] = useState(false);
  const [selectieModal, setSelectieModal] = useState<{ open: boolean; kwartIndex: number; positie: string }>({ open: false, kwartIndex: 0, positie: '' });
  
  // 🛡️ DEFENSIVE: Log callbacks at mount
  console.log('🟦 WedstrijdOpstelling mounted with props:', {
    wedstrijdId: wedstrijd?.id,
    kwartenLength: wedstrijd?.kwarten?.length,
    onVoegDoelpuntToeType: typeof onVoegDoelpuntToe,
    onVerwijderDoelpuntType: typeof onVerwijderDoelpunt,
    callbacksAreValid: {
      voegDoelpuntToe: typeof onVoegDoelpuntToe === 'function',
      verwijderDoelpunt: typeof onVerwijderDoelpunt === 'function'
    }
  });
  
  const getGebruikteSpelers = (kwartIndex: number) => {
    const gebruikt = new Set<string>();
    Object.values(wedstrijd.kwarten[kwartIndex].opstelling).forEach(sid => {
      if (sid) gebruikt.add(sid);
    });
    return gebruikt;
  };

  const getKeeperSpelers = () => {
    const keepers = new Set<string>();
    wedstrijd.kwarten.forEach(kwart => {
      const keeperId = kwart.opstelling['Keeper'];
      if (keeperId) keepers.add(keeperId);
    });
    return keepers;
  };

  const getKeeperBeurtenInWedstrijd = () => {
    const keeperTeller: Record<number, number> = {};
    spelers.forEach(s => { keeperTeller[s.id] = 0; });
    
    wedstrijd.kwarten.forEach(kwart => {
      getKeepers(kwart).forEach(keeperId => {
        keeperTeller[Number(keeperId)] = (keeperTeller[Number(keeperId)] || 0) + 1;
      });
    });
    
    return keeperTeller;
  };

  const getWisselBeurten = () => {
    const teller: Record<number, number> = {};
    spelers.forEach(s => { teller[s.id] = 0; });
    wedstrijd.kwarten.forEach(kwart => {
      const spelersInKwart = new Set<string>();
      Object.values(kwart.opstelling).forEach(sid => { if (sid) spelersInKwart.add(sid); });
      spelers.forEach(s => {
        if (!spelersInKwart.has(s.id.toString())) teller[s.id] += 1;
      });
    });
    return teller;
  };

  const getBeschikbareSpelers = (kwartIndex: number, huidigePositie: string) => {
    console.log('🔵 getBeschikbareSpelers called:', { kwartIndex, huidigePositie });
    
    // 🛡️ DEFENSIVE: Check wedstrijden parameter
    if (!Array.isArray(wedstrijden)) {
      console.warn('⚠️ getBeschikbareSpelers: wedstrijden is not an array', { wedstrijden });
      wedstrijden = []; // Fallback to empty array
    }
    
    // 🛡️ DEFENSIVE: Check spelers parameter
    if (!Array.isArray(spelers)) {
      console.warn('⚠️ getBeschikbareSpelers: spelers is not an array', { spelers });
      return []; // Geen spelers beschikbaar
    }
    
    console.log('📊 wedstrijd data:', { 
      formatie: wedstrijd.formatie, 
      kwartenLength: wedstrijd.kwarten?.length,
      kwartenExists: !!wedstrijd.kwarten,
      kwartenIsArray: Array.isArray(wedstrijd.kwarten)
    });

    const gebruikt = getGebruikteSpelers(kwartIndex);
    const huidigeSid = wedstrijd.kwarten[kwartIndex].opstelling[huidigePositie];
    const keepers = getKeeperSpelers();
    const wisselBeurten = getWisselBeurten();
    const keeperBeurten = getKeeperBeurtenInWedstrijd();
    
    console.log('🧮 berekenTotaalKeeperBeurten called with:', { 
      wedstrijdenLength: wedstrijden.length,
      spelersLength: spelers.length
    });
    const totaalKeeperBeurten = berekenTotaalKeeperBeurten(wedstrijden, spelers);
    console.log('✅ berekenTotaalKeeperBeurten returned:', totaalKeeperBeurten);

    console.log('🧮 berekenWedstrijdStats called with:', { 
      wedstrijdId: wedstrijd.id,
      kwartenLength: wedstrijd.kwarten?.length,
      spelersLength: spelers.length
    });
    const stats = berekenWedstrijdStats(wedstrijd, spelers);
    console.log('✅ berekenWedstrijdStats returned:', { 
      statsLength: stats.length,
      stats 
    });

    const isKeeperPositie = huidigePositie === 'Keeper';
    const afwezigeSpelers = wedstrijd.afwezigeSpelers || [];
    
    const beschikbareSpelers = spelers.filter(s => 
      !afwezigeSpelers.includes(s.id) || s.id.toString() === huidigeSid
    );
    
    const spelersMetInfo = beschikbareSpelers.map(s => {
      const spelerStats = stats.find(stat => stat.naam === s.naam);
      return {
        ...s,
        isGebruikt: gebruikt.has(s.id.toString()) && s.id.toString() !== huidigeSid,
        isKeeper: keepers.has(s.id.toString()),
        aantalWissel: wisselBeurten[s.id] || 0,
        minutenGespeeld: spelerStats?.minuten || 0,
        keeperBeurten: totaalKeeperBeurten[s.id] || 0,
        keeperBeurtenDezeWedstrijd: keeperBeurten[s.id] || 0,
        isAfwezig: afwezigeSpelers.includes(s.id)
      };
    });
    
    if (isKeeperPositie) {
      return spelersMetInfo.sort((a, b) => {
        // De vaste keeper staat altijd bovenaan
        if (a.id === vasteKeeper?.id) return -1;
        if (b.id === vasteKeeper?.id) return 1;
        if (a.isGebruikt !== b.isGebruikt) {
          return a.isGebruikt ? 1 : -1;
        }
        if (!a.isGebruikt && !b.isGebruikt) {
          if (a.keeperBeurtenDezeWedstrijd !== b.keeperBeurtenDezeWedstrijd) {
            return a.keeperBeurtenDezeWedstrijd - b.keeperBeurtenDezeWedstrijd;
          }
          if (a.keeperBeurten !== b.keeperBeurten) {
            return a.keeperBeurten - b.keeperBeurten;
          }
          return a.naam.localeCompare(b.naam);
        }
        return 0;
      });
    }
    
    if (kwartIndex > 0) {
      return spelersMetInfo.sort((a, b) => {
        if (a.isGebruikt !== b.isGebruikt) {
          return a.isGebruikt ? 1 : -1;
        }
        if (!a.isGebruikt && !b.isGebruikt) {
          return a.minutenGespeeld - b.minutenGespeeld;
        }
        return 0;
      });
    }
    
    return spelersMetInfo.sort((a, b) => {
      if (a.isGebruikt !== b.isGebruikt) {
        return a.isGebruikt ? 1 : -1;
      }
      return a.naam.localeCompare(b.naam);
    });
  };

  const checkKwartRegels = (kwartIndex: number) => {
    const waarschuwingen: string[] = [];
    const kwart = wedstrijd.kwarten[kwartIndex];
    const afwezigeSpelerIds = wedstrijd.afwezigeSpelers || [];
    
    const beschikbareSpelers = spelers.filter(s => !afwezigeSpelerIds.includes(s.id));
    
    const speeltInKwart = (spelerIdStr: string, kwartObj: typeof kwart) =>
      speelKwart(kwartObj).periodes.some(p => p.spelerId === spelerIdStr);

    const speeltAlsVeldspeler = (spelerIdStr: string, kwartObj: typeof kwart) =>
      speeltInKwart(spelerIdStr, kwartObj) && !getKeepers(kwartObj).includes(spelerIdStr);

    const keeperIds = getKeepers(kwart);
    const invallers = new Set(speelKwart(kwart).periodes.filter(p => p.isInvaller).map(p => p.spelerId));

    keeperIds.forEach(kId => {
      if (!kId || afwezigeSpelerIds.includes(Number(kId))) return;
      // Een vaste keeper hoeft niet af te wisselen met een veldpositie
      if (Number(kId) === vasteKeeper?.id) return;
      const keeperNaam = spelers.find(s => s.id.toString() === kId)?.naam;
      if (!keeperNaam) return;
      
      const vorigKwart = kwartIndex > 0 ? wedstrijd.kwarten[kwartIndex - 1] : null;
      const volgendKwart = kwartIndex < 3 ? wedstrijd.kwarten[kwartIndex + 1] : null;
      const speeltAlsVeldspelerInVorig = vorigKwart && speeltAlsVeldspeler(kId, vorigKwart);
      const speeltAlsVeldspelerInVolgend = volgendKwart && speeltAlsVeldspeler(kId, volgendKwart);
      
      if (!speeltAlsVeldspelerInVorig && !speeltAlsVeldspelerInVolgend) {
        waarschuwingen.push(`🧤 ${keeperNaam}: Was/wordt keeper in vorige/volgende kwart`);
      }
    });
    
    if (kwartIndex < wedstrijd.kwarten.length - 1) {
      const volgendKwart = wedstrijd.kwarten[kwartIndex + 1];
      beschikbareSpelers.forEach(speler => {
        const speeltDitKwart = speeltInKwart(speler.id.toString(), kwart);
        const speeltVolgendKwart = speeltInKwart(speler.id.toString(), volgendKwart);
        if (!speeltDitKwart && !speeltVolgendKwart) {
          waarschuwingen.push(`⏸️ ${speler.naam} zit 2 kwarten op de bank (dit kwart + kwart ${kwartIndex + 2})`);
        }
      });
    }
    
    beschikbareSpelers.forEach(speler => {
      
      if (invallers.has(speler.id.toString()) && kwartIndex < wedstrijd.kwarten.length - 1) {
        const volgendKwart = wedstrijd.kwarten[kwartIndex + 1];
        const speeltVolgendKwart = speeltInKwart(speler.id.toString(), volgendKwart);
        
        if (!speeltVolgendKwart) {
          waarschuwingen.push(`📤 ${speler.naam} valt in maar zit daarna weer op de bank (kwart ${kwartIndex + 2})`);
        }
      }
    });
    
    return waarschuwingen;
  };

  const stats = berekenWedstrijdStats(wedstrijd, spelers);

  const getAfwezigeSpelersInOpstelling = () => {
    const afwezigeIds = wedstrijd.afwezigeSpelers || [];
    if (afwezigeIds.length === 0) return [];
    
    const afwezigeInOpstelling: { speler: Speler; kwarten: { kwart: number; posities: string[] }[] }[] = [];
    
    afwezigeIds.forEach(afwezigId => {
      const speler = spelers.find(s => s.id === afwezigId);
      if (!speler) return;
      
      const kwarten: { kwart: number; posities: string[] }[] = [];
      
      wedstrijd.kwarten.forEach((kwart, kwartIndex) => {
        const posities: string[] = [];
        
        Object.entries(kwart.opstelling).forEach(([positie, spelerId]) => {
          if (spelerId === afwezigId.toString()) {
            posities.push(positie);
          }
        });
        
        kwart.wissels?.forEach(wissel => {
          if (wissel.wisselSpelerId === afwezigId.toString()) {
            posities.push(`Wissel naar ${wissel.positie}`);
          }
        });
        
        if (posities.length > 0) {
          kwarten.push({ kwart: kwartIndex + 1, posities });
        }
      });
      
      if (kwarten.length > 0) {
        afwezigeInOpstelling.push({ speler, kwarten });
      }
    });
    
    return afwezigeInOpstelling;
  };

  const verwijderAfwezigeUitOpstelling = () => {
    const afwezigeIds = wedstrijd.afwezigeSpelers || [];
    if (afwezigeIds.length === 0) return;
    
    wedstrijd.kwarten.forEach((kwart, kwartIndex) => {
      Object.entries(kwart.opstelling).forEach(([positie, spelerId]) => {
        if (afwezigeIds.includes(Number(spelerId))) {
          onUpdateOpstelling(kwartIndex, positie, '');
        }
      });
      
      kwart.wissels?.forEach((wissel, wisselIndex) => {
        if (afwezigeIds.includes(Number(wissel.wisselSpelerId))) {
          onUpdateWissel(kwartIndex, wisselIndex, 'wisselSpelerId', '');
        }
      });
    });
  };

  const afwezigeInOpstelling = getAfwezigeSpelersInOpstelling();

  // Kwarten met een leeg doel waarin de vaste keeper beschikbaar is
  const kwartenVoorVasteKeeper =
    vasteKeeper && !wedstrijd.afwezigeSpelers?.includes(vasteKeeper.id)
      ? wedstrijd.kwarten.flatMap((kwart, i) => (kanVasteKeeperInDoel(kwart, vasteKeeper.id) ? [i] : []))
      : [];

  const openSelectieModal = (kwartIndex: number, positie: string) => {
    setSelectieModal({ open: true, kwartIndex, positie });
  };

  const sluitSelectieModal = () => {
    setSelectieModal({ open: false, kwartIndex: 0, positie: '' });
  };

  // 🛡️ DEFENSIVE: Safe handlers for doelpunten
  const handleVoegDoelpuntToe = (kwartIdx: number, doelpunt: Omit<Doelpunt, 'id'>) => {
    try {
      console.log('📍 handleVoegDoelpuntToe called:', { kwartIdx, doelpunt });
      if (typeof onVoegDoelpuntToe !== 'function') {
        console.error('❌ ERROR: onVoegDoelpuntToe is not a function!', { onVoegDoelpuntToe });
        alert('⚠️ Fout: Parent component callback niet beschikbaar');
        return;
      }
      onVoegDoelpuntToe(kwartIdx, doelpunt);
      console.log('✅ Doelpunt toegevoegd');
    } catch (error) {
      console.error('❌ ERROR in handleVoegDoelpuntToe:', error);
      alert(`⚠️ Fout bij toevoegen doelpunt: ${error instanceof Error ? error.message : 'Onbekende fout'}`);
    }
  };

  const handleVerwijderDoelpunt = (kwartIdx: number, doelpuntId: number) => {
    try {
      console.log('📍 handleVerwijderDoelpunt called:', { kwartIdx, doelpuntId });
      if (typeof onVerwijderDoelpunt !== 'function') {
        console.error('❌ ERROR: onVerwijderDoelpunt is not a function!', { onVerwijderDoelpunt });
        alert('⚠️ Fout: Parent component callback niet beschikbaar');
        return;
      }
      onVerwijderDoelpunt(kwartIdx, doelpuntId);
      console.log('✅ Doelpunt verwijderd');
    } catch (error) {
      console.error('❌ ERROR in handleVerwijderDoelpunt:', error);
      alert(`⚠️ Fout bij verwijderen doelpunt: ${error instanceof Error ? error.message : 'Onbekende fout'}`);
    }
  };

  const selecteerSpeler = (spelerId: string) => {
    // Update opstelling met de geselecteerde speler
    const huidigeOpstelling = wedstrijd.kwarten[selectieModal.kwartIndex].opstelling;
    const nieuweOpstelling = plaatsSpeler(huidigeOpstelling, selectieModal.positie, spelerId);
    onUpdateKwartOpstelling(selectieModal.kwartIndex, nieuweOpstelling);
    sluitSelectieModal();
  };

  const berekenEindstand = () => {
    let eigenDoelpunten = 0;
    let tegenstanderDoelpunten = 0;
    const doelpuntenmakers: Record<number, { naam: string; goals: number }> = {};
    
    wedstrijd.kwarten.forEach(kwart => {
      if (kwart.doelpunten) {
        kwart.doelpunten.forEach(doelpunt => {
          if (doelpunt.type === 'eigen') {
            eigenDoelpunten++;
            if (doelpunt.spelerId) {
              if (!doelpuntenmakers[doelpunt.spelerId]) {
                const speler = spelers.find(s => s.id === doelpunt.spelerId);
                doelpuntenmakers[doelpunt.spelerId] = {
                  naam: speler?.naam || 'Onbekend',
                  goals: 0
                };
              }
              doelpuntenmakers[doelpunt.spelerId].goals++;
            }
          } else {
            tegenstanderDoelpunten++;
          }
        });
      }
    });
    
    const doelpuntenmakersList = Object.values(doelpuntenmakers).sort((a, b) => b.goals - a.goals);
    
    return {
      eigenDoelpunten,
      tegenstanderDoelpunten,
      doelpuntenmakers: doelpuntenmakersList,
      resultaat: eigenDoelpunten > tegenstanderDoelpunten ? 'gewonnen' :
                 eigenDoelpunten < tegenstanderDoelpunten ? 'verloren' : 'gelijkspel'
    };
  };

  const contextValue = {
    standaardMinuten,
    onUpdateSpeeltijd,
    wedstrijd,
    wedstrijden,
    spelers,
    clubNaam,
    teamNaam,
    onUpdateDatum,
    onUpdateTijd: (tijd: string) => onPasWedstrijdAan(w => ({ ...w, tijd })),
    onUpdateTegenstander,
    onUpdateThuisUit,
    onUpdateWedstrijdType,
    onToggleAfwezig,
    onUpdateOpstelling,
    onVoegDoelpuntToe,
    onVerwijderDoelpunt,
    onUpdateWedstrijdNotities,
    onUpdateWedstrijdThemas,
    onUpdateKwartThemaBeoordeling,
    onUpdateKwartObservaties,
    onSluiten,
  };

  return (
    <WedstrijdProvider value={contextValue}>
      <div className="space-y-2 sm:space-y-6">
        <WedstrijdHeader 
          afwezigeInOpstelling={afwezigeInOpstelling}
          verwijderAfwezigeUitOpstelling={verwijderAfwezigeUitOpstelling}
        />

        {/* FASE: van voorbereiden naar langs de lijn, en afronden */}
        {fase === 'voorbereiding' && !isGespeeld(wedstrijd) && (
          <button
            onClick={startWedstrijd}
            className="w-full px-4 py-4 bg-green-600 text-white rounded-xl hover:bg-green-700 font-bold text-base flex items-center justify-center gap-2 shadow-sm"
          >
            <Play className="w-5 h-5" />Start wedstrijd
          </button>
        )}
        {(fase === 'live' || fase === 'rust') && (
          <button
            onClick={onNaarLive}
            className="w-full px-4 py-4 bg-green-600 text-white rounded-xl hover:bg-green-700 font-bold text-base flex items-center justify-center gap-2 shadow-sm"
          >
            <span aria-hidden>●</span>Wedstrijd is bezig – naar live
          </button>
        )}

        {vasteKeeper && kwartenVoorVasteKeeper.length > 0 && (
          <button
            onClick={() => kwartenVoorVasteKeeper.forEach(i => onUpdateOpstelling(i, 'Keeper', vasteKeeper.id.toString()))}
            className="w-full px-4 py-3 bg-yellow-50 border border-yellow-300 text-gray-800 rounded-xl hover:bg-yellow-100 transition-colors text-sm font-semibold"
          >
            🧤 Zet {vasteKeeper.naam} in het doel (kwart {kwartenVoorVasteKeeper.map(i => i + 1).join(', ')})
          </button>
        )}

        {/* KWART KIEZEN */}
        <div role="group" aria-label="Kies een kwart" className="flex gap-2">
          {wedstrijd.kwarten.map((kwart, i) => {
            const aantalWaarschuwingen = checkKwartRegels(i).length;
            const posities = formaties[getKwartFormatie(wedstrijd, kwart)];
            const ingevuld = posities.filter(positie => kwart.opstelling[positie]).length;
            const isBezig = !!kwart.klok && !isAfgelopen(wedstrijd, i);
            const tekens = [
              isBezig && '⏱️',
              ingevuld < posities.length && `${ingevuld}/${posities.length}`,
              aantalWaarschuwingen > 0 && `⚠️ ${aantalWaarschuwingen}`
            ].filter(Boolean).join(' · ');
            return (
              <button
                key={i}
                onClick={() => setActiefKwart(i)}
                aria-pressed={i === actiefKwart}
                className={`flex-1 min-w-0 px-1 py-1 sm:py-2 rounded-lg border font-bold text-sm sm:text-base transition-colors ${
                  i === actiefKwart
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-white border-gray-200 text-gray-800 hover:bg-gray-50'
                }`}
              >
                Kwart {kwart.nummer}
                <span className={`block text-xs font-medium ${i === actiefKwart ? 'text-blue-100' : 'text-gray-500'}`}>
                  {tekens || '✓'}
                </span>
              </button>
            );
          })}
        </div>

        {wedstrijd.kwarten.map((kwart, kwartIndex) => {
          if (kwartIndex !== actiefKwart) return null;
          return (
            <div key={kwartIndex} className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
              <KwartVeld
                key={kwartIndex}
                wedstrijd={wedstrijd}
                kwartIndex={kwartIndex}
                spelers={spelers}
                wedstrijden={wedstrijden}
                vasteKeeperId={vasteKeeper?.id}
                onPasWedstrijdAan={onPasWedstrijdAan}
                onUpdateKwartFormatie={onUpdateKwartFormatie}
                onKiesUitLijst={(positie) => openSelectieModal(kwartIndex, positie)}
                onNaarVolgendKwart={() => setActiefKwart(kwartIndex + 1)}
                modus="voorbereiden"
              >
                {/* Vóór de wedstrijd valt er niets te scoren; achteraf invoeren kan wel */}
                {(fase !== 'voorbereiding' || isGespeeld(wedstrijd)) && (
                <Doelpunten
                  teamNaam={teamNaam}
                  kwartIndex={kwartIndex}
                  wedstrijd={wedstrijd}
                  spelers={spelers}
                  onVoegDoelpuntToe={handleVoegDoelpuntToe}
                  onVerwijderDoelpunt={handleVerwijderDoelpunt}
                />
                )}
              </KwartVeld>

              <div className="px-2 pb-2 sm:px-4 sm:pb-4 space-y-3 sm:space-y-4 bg-white">
              <div className="border border-gray-200 rounded-xl overflow-hidden">
                <button
                  onClick={() => setEvaluatieOpen(!evaluatieOpen)}
                  className="w-full px-3 py-2 flex items-center justify-between hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-gray-500" />
                    <span className="text-sm font-semibold text-gray-800">
                      Evaluatie kwart {kwart.nummer}
                    </span>
                  </div>
                  {evaluatieOpen ? (
                    <ChevronUp className="w-5 h-5 text-gray-600" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-gray-600" />
                  )}
                </button>
                
                {evaluatieOpen && (
                  <div className="px-3 py-4 border-t border-gray-200 bg-white space-y-3 sm:space-y-4">
                    {wedstrijd.themas && wedstrijd.themas.length > 0 ? (
                      <div className="space-y-3">
                        <p className="text-xs text-gray-600">
                          🎯 Beoordeel de wedstrijdthema's voor dit kwart
                        </p>
                        {wedstrijd.themas.map(themaId => {
                          const thema = ALLE_THEMAS.find(t => t.id === themaId);
                          if (!thema) return null;
                          
                          const beoordeling = kwart.themaBeoordelingen?.[themaId] || null;
                          
                          return (
                            <div key={themaId} className="bg-white rounded-lg p-3 border border-purple-200">
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-lg">{thema.emoji}</span>
                                <span className="font-medium text-sm">{thema.label}</span>
                              </div>
                              <div className="flex gap-2">
                                <label className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border-2 cursor-pointer transition-all ${
                                  beoordeling === 'goed'
                                    ? 'border-green-500 bg-green-50 text-green-700 font-semibold'
                                    : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50'
                                }`}>
                                  <input
                                    type="radio"
                                    name={`thema-${kwartIndex}-${themaId}`}
                                    checked={beoordeling === 'goed'}
                                    onChange={() => onUpdateKwartThemaBeoordeling(kwartIndex, themaId, 'goed')}
                                    className="sr-only"
                                  />
                                  <span className="text-base">✅</span>
                                  <span className="text-xs sm:text-sm">Goed</span>
                                </label>
                                
                                <label className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border-2 cursor-pointer transition-all ${
                                  beoordeling === 'beter'
                                    ? 'border-orange-500 bg-orange-50 text-orange-700 font-semibold'
                                    : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50'
                                }`}>
                                  <input
                                    type="radio"
                                    name={`thema-${kwartIndex}-${themaId}`}
                                    checked={beoordeling === 'beter'}
                                    onChange={() => onUpdateKwartThemaBeoordeling(kwartIndex, themaId, 'beter')}
                                    className="sr-only"
                                  />
                                  <span className="text-base">⚠️</span>
                                  <span className="text-xs sm:text-sm">Kan beter</span>
                                </label>
                                
                                <label className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border-2 cursor-pointer transition-all ${
                                  beoordeling === null
                                    ? 'border-gray-400 bg-gray-50 text-gray-700 font-semibold'
                                    : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50'
                                }`}>
                                  <input
                                    type="radio"
                                    name={`thema-${kwartIndex}-${themaId}`}
                                    checked={beoordeling === null}
                                    onChange={() => onUpdateKwartThemaBeoordeling(kwartIndex, themaId, null)}
                                    className="sr-only"
                                  />
                                  <span className="text-base">–</span>
                                </label>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                        <p className="text-xs text-yellow-800">
                          💡 Geen thema's geselecteerd. Selecteer thema's in "Wedstrijd Focus & Thema's" om deze per kwart te evalueren.
                        </p>
                      </div>
                    )}
                    
                    <KwartObservaties
                      kwart={kwart}
                      onUpdateObservaties={observaties => onUpdateKwartObservaties(kwartIndex, observaties)}
                      onUpdateAantekeningen={aantekeningen => onPasWedstrijdAan(w => ({
                        ...w,
                        kwarten: w.kwarten.map((k, i) => (i === kwartIndex ? { ...k, aantekeningen } : k))
                      }))}
                    />
                  </div>
                )}
              </div>
              
              {checkKwartRegels(kwartIndex).length > 0 && (
                <div className="bg-yellow-50 border border-yellow-300 rounded-xl overflow-hidden">
                  <button
                    onClick={() => setRegelchecksOpen(!regelchecksOpen)}
                    className="w-full px-3 py-2 flex items-center justify-between hover:bg-yellow-100 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-lg">⚠️</span>
                      <span className="text-sm font-semibold text-gray-700">Let op in dit kwart</span>
                      <span className="px-2 py-0.5 bg-yellow-500 text-white rounded-full text-xs font-bold">
                        {checkKwartRegels(kwartIndex).length}
                      </span>
                    </div>
                    {regelchecksOpen ? (
                      <ChevronUp className="w-5 h-5 text-gray-600" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-600" />
                    )}
                  </button>
                  
                  {regelchecksOpen && (
                    <div className="px-3 py-3 border-t border-yellow-200 bg-white space-y-2">
                      {checkKwartRegels(kwartIndex).map((waarschuwing, index) => (
                        <div key={index} className="flex items-start gap-2 text-sm text-orange-700 p-2 bg-yellow-50 rounded">
                          <span className="text-base shrink-0">•</span>
                          <span>{waarschuwing}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {!regelchecksOpen && checkKwartRegels(kwartIndex).length > 0 && (
                    <div className="px-3 py-3 border-t border-yellow-200 bg-white space-y-2">
                      {checkKwartRegels(kwartIndex).slice(0, 2).map((waarschuwing, index) => (
                        <div key={index} className="flex items-start gap-2 text-sm text-orange-700 p-2 bg-yellow-50 rounded">
                          <span className="text-base shrink-0">•</span>
                          <span>{waarschuwing}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            </div>
          );
        })}

        {/* 📊 WEDSTRIJD SAMENVATTING - Automatisch gegenereerd overzicht van de hele wedstrijd */}
        <WedstrijdSamenvatting />

        <div className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm p-3 sm:p-4">
          <h3 className="font-bold mb-2 text-sm sm:text-base text-gray-900">Regelcheck</h3>
          {(() => {
            const alleKwartChecks = wedstrijd.kwarten.map((_, index) => checkKwartRegels(index)).flat();
            const totaalWaarschuwingen = alleKwartChecks.length;
            
            if (totaalWaarschuwingen === 0) {
              return (
                <div className="flex items-center gap-2 text-green-700">
                  <span className="text-xl">✅</span>
                  <span className="font-medium">Perfect! Alle regels zijn in orde!</span>
                </div>
              );
            }
            
            return (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-orange-700">
                  <span className="text-lg">⚠️</span>
                  <span className="font-medium">{totaalWaarschuwingen} waarschuwing{totaalWaarschuwingen !== 1 ? 'en' : ''} gevonden</span>
                </div>
                <p className="text-sm text-gray-600">
                  Kies bovenaan een kwart met ⚠️ om te zien wat er niet klopt.
                </p>
              </div>
            );
          })()}
        </div>

        {fase !== 'afgelopen' ? (
          <button
            onClick={rondAf}
            className="w-full px-4 py-3 flex items-center justify-center gap-2 bg-white border border-red-300 text-red-700 font-semibold rounded-xl hover:bg-red-50 transition-colors"
          >
            <Flag className="w-5 h-5" />Wedstrijd afronden
          </button>
        ) : wedstrijd.afgerond && (
          <button
            onClick={() => onPasWedstrijdAan(heropenWedstrijd)}
            className="w-full px-4 py-2 flex items-center justify-center gap-2 text-sm text-gray-600 font-semibold rounded-xl hover:bg-gray-100 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />Afronding ongedaan maken
          </button>
        )}

        {delenOpen && (
          <WedstrijdDelen wedstrijd={wedstrijd} teamNaam={teamNaam} spelers={spelers} onSluit={() => setDelenOpen(false)} />
        )}

        <button
          onClick={onSluiten}
          className="w-full px-4 py-3 flex items-center justify-center gap-2 bg-white border border-gray-300 text-blue-700 font-semibold rounded-xl hover:bg-blue-50 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          Alle wedstrijden
        </button>

        {selectieModal.open && (() => {
          const { kwartIndex: kIdx, positie } = selectieModal;
          const isKeeperPositie = positie === 'Keeper';
          const kwartOpstelling = wedstrijd.kwarten[kIdx].opstelling;
          const huidige = spelers.find(s => s.id.toString() === kwartOpstelling[positie]);
          let lijst: ReturnType<typeof getBeschikbareSpelers> = [];
          let fout: unknown = null;
          try {
            lijst = getBeschikbareSpelers(kIdx, positie);
          } catch (error) {
            console.error('❌ ERROR in getBeschikbareSpelers:', error);
            fout = error;
          }

          const status = (speler: (typeof lijst)[number]): { tekst: string; kleur: string } | null => {
            if (isKeeperPositie) {
              if (speler.id === vasteKeeper?.id) return { tekst: 'Vaste keeper', kleur: 'text-green-700' };
              if (speler.keeperBeurtenDezeWedstrijd > 0) return { tekst: 'Al keeper deze wedstrijd', kleur: 'text-gray-500' };
              if (speler.keeperBeurten === 0) return { tekst: 'Nog nooit keeper', kleur: 'text-amber-700' };
              return null;
            }
            if (kIdx === 0) return null;
            if (speler.minutenGespeeld === 0) return { tekst: 'Nog niet gespeeld', kleur: 'text-red-700' };
            if (speler.minutenGespeeld <= getWisselMinuut(wedstrijd.kwarten[kIdx])) return { tekst: 'Weinig gespeeld', kleur: 'text-amber-700' };
            return null;
          };

          const vrij = lijst.filter(s => !s.isGebruikt);
          const bezet = lijst.filter(s => s.isGebruikt);

          const rij = (speler: (typeof lijst)[number]) => {
            const staatOp = Object.keys(kwartOpstelling).find(pos => kwartOpstelling[pos] === speler.id.toString());
            const kanRuilen = speler.isGebruikt && (isKeeperPositie || staatOp === 'Keeper');
            const kiesbaar = !speler.isGebruikt || kanRuilen;
            const s = speler.isGebruikt ? null : status(speler);
            const details = isKeeperPositie
              ? `${speler.keeperBeurten}x keeper${speler.keeperBeurtenDezeWedstrijd > 0 ? ` · ${speler.keeperBeurtenDezeWedstrijd}x vandaag` : ''}`
              : `${formatMin(speler.minutenGespeeld)} min${speler.aantalWissel > 0 ? ` · ${speler.aantalWissel}x bank` : ''}`;
            return (
              <button
                key={speler.id}
                onClick={() => kiesbaar && selecteerSpeler(speler.id.toString())}
                disabled={!kiesbaar}
                className={`w-full px-3 py-2.5 rounded-lg border border-gray-300 bg-white text-left flex items-center justify-between gap-2 ${
                  kiesbaar ? 'hover:bg-gray-50' : 'opacity-50 cursor-not-allowed'
                }`}
              >
                <span className="min-w-0">
                  <span className="block font-semibold truncate">
                    {speler.naam}{speler.id === vasteKeeper?.id && isKeeperPositie ? ' 🧤' : ''}
                  </span>
                  {kanRuilen ? (
                    <span className="block text-xs font-semibold text-blue-700">
                      {huidige ? `Ruilt met ${huidige.naam}` : `${staatOp} wordt leeg`}
                    </span>
                  ) : speler.isGebruikt ? (
                    <span className="block text-xs text-gray-500">Staat op {staatOp ?? 'het veld'}</span>
                  ) : speler.id === huidige?.id ? (
                    <span className="block text-xs text-gray-500">Staat hier nu</span>
                  ) : s ? (
                    <span className={`block text-xs font-semibold ${s.kleur}`}>{s.tekst}</span>
                  ) : null}
                </span>
                <span className="text-sm text-gray-600 whitespace-nowrap">{details}</span>
              </button>
            );
          };

          return (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={sluitSelectieModal}>
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="kies-speler-titel"
                className="bg-white rounded-xl shadow-2xl max-w-md w-full max-h-[85vh] overflow-y-auto p-4 space-y-3"
                onClick={e => e.stopPropagation()}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 id="kies-speler-titel" className="text-lg font-bold">Wie speelt {positie.toLowerCase()}?</h3>
                    <p className="text-xs text-gray-500">
                      Kwart {kIdx + 1} · {isKeeperPositie ? 'minst keeper geweest bovenaan' : kIdx > 0 ? 'minste speeltijd bovenaan' : 'begin van de wedstrijd'}
                    </p>
                  </div>
                  <button onClick={sluitSelectieModal} aria-label="Sluiten" className="p-2 rounded-lg hover:bg-gray-100">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {fout ? (
                  <p className="px-3 py-2 rounded-lg bg-red-50 text-sm text-red-700">
                    Spelers laden lukte niet: {fout instanceof Error ? fout.message : String(fout)}
                  </p>
                ) : (
                  <>
                    {vrij.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-gray-500 mb-1">Beschikbaar</p>
                        <div className="space-y-2">{vrij.map(rij)}</div>
                      </div>
                    )}
                    {bezet.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-gray-500 mb-1">Al in dit kwart</p>
                        <div className="space-y-2">{bezet.map(rij)}</div>
                      </div>
                    )}
                  </>
                )}

                {huidige && (
                  <button
                    onClick={() => selecteerSpeler('')}
                    className="w-full px-3 py-3 rounded-lg border border-gray-300 text-red-700 font-semibold hover:bg-red-50 flex items-center justify-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" /> {huidige.naam} van deze plek halen
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </div>
    </WedstrijdProvider>
  );
}
