import { useState } from 'react';
import { ChevronDown, ChevronUp, Share2 } from 'lucide-react';
import { ALLE_THEMAS, EVALUATIE_PUNTEN, GEVOEL_BIJ_KWART } from '../types';
import { useWedstrijd } from './WedstrijdContext';
import WedstrijdResultaat from './WedstrijdResultaat';
import WedstrijdVerloop from './WedstrijdVerloop';
import WedstrijdTerugblik from './WedstrijdTerugblik';
import WedstrijdDelen from './WedstrijdDelen';
import WedstrijdStatusLabel from './WedstrijdStatusLabel';
import { getKeepers, speelKwart } from '../utils/wissels';
import { getWedstrijdminuut } from '../utils/klok';

export function WedstrijdSamenvatting() {
  const [sections, setSections] = useState({
    resultaat: true,
    verloop: true,
    terugblik: true,
    thema: false,
    kwarten: false,
    doelpunten: false,
    opmerkingen: false,
    statistieken: false
  });

  const [delenOpen, setDelenOpen] = useState(false);

  const { wedstrijd, teamNaam, spelers } = useWedstrijd();

  const toggleSection = (section: keyof typeof sections) => {
    setSections(prev => ({ ...prev, [section]: !prev[section] }));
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

  const berekenWedstrijdStats = () => {
    const stats: Record<number, { 
      naam: string; 
      minuten: number; 
      keeperBeurten: number; 
      wisselMinuten: number;
      positiesPerKwart: { [kwartNum: number]: string[] }
    }> = {};
    
    spelers.forEach(s => {
      stats[s.id] = { 
        naam: s.naam, 
        minuten: 0, 
        keeperBeurten: 0, 
        wisselMinuten: 0,
        positiesPerKwart: { 1: [], 2: [], 3: [], 4: [] }
      };
    });

    wedstrijd.kwarten.forEach(kwart => {
      const spelersMetMinuten: Record<string, number> = {};
      const spelersPositiesInKwart: Record<number, Set<string>> = {};
      
      speelKwart(kwart).periodes.forEach(({ spelerId, positie, van, tot }) => {
        const id = Number(spelerId);
        if (!stats[id]) return;
        stats[id].minuten += tot - van;
        spelersMetMinuten[spelerId] = (spelersMetMinuten[spelerId] || 0) + tot - van;
        if (!spelersPositiesInKwart[id]) spelersPositiesInKwart[id] = new Set();
        spelersPositiesInKwart[id].add(positie);
      });
      getKeepers(kwart).forEach(spelerId => {
        if (stats[Number(spelerId)]) stats[Number(spelerId)].keeperBeurten += 1;
      });

      spelers.forEach(s => {
        const gespeeld = spelersMetMinuten[s.id.toString()] || 0;
        const wissel = kwart.minuten - gespeeld;
        if (wissel > 0) stats[s.id].wisselMinuten += wissel;
      });

      // Store posities per kwart
      Object.entries(spelersPositiesInKwart).forEach(([spelerId, posities]) => {
        stats[Number(spelerId)].positiesPerKwart[kwart.nummer] = Array.from(posities);
      });
    });

    return Object.values(stats).filter(s => s.minuten > 0).sort((a, b) => b.minuten - a.minuten);
  };

  const getPositieEmoji = (positie: string): string => {
    const emojiMap: Record<string, string> = {
      'Keeper': '🥅',
      'Achter': '🛡️',
      'Links': '👈',
      'Rechts': '👉',
      'Midden': '🎯',
      'Voor': '⚽',
      'Links achter': '🛡️',
      'Rechts achter': '🛡️',
      'Centraal achter': '🛡️',
      'Links midden': '🎯',
      'Rechts midden': '🎯',
      'Links voor': '⚽',
      'Rechts voor': '⚽',
      'Spits': '⚽'
    };
    return emojiMap[positie] || '●';
  };

  const formatPosities = (posities: string[]): string => {
    if (posities.length === 0) return '-';
    return posities
      .map(pos => `${getPositieEmoji(pos)} ${pos}`)
      .join(' • ');
  };

  const eindstand = berekenEindstand();
  const stats = berekenWedstrijdStats();

  const SectionButton = ({ section, label, icon }: { section: keyof typeof sections; label: string; icon: string }) => (
    <button
      onClick={() => toggleSection(section)}
      className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-100 transition-colors border-b"
    >
      <div className="flex items-center gap-2">
        <span className="text-lg">{icon}</span>
        <span className="font-semibold text-gray-800">{label}</span>
      </div>
      {sections[section] ? (
        <ChevronUp className="w-5 h-5 text-gray-600" />
      ) : (
        <ChevronDown className="w-5 h-5 text-gray-600" />
      )}
    </button>
  );

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
      <div className="border-b border-gray-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="min-w-0 break-words text-lg sm:text-xl font-bold text-gray-900">Wedstrijdsamenvatting</h2>
        <WedstrijdStatusLabel wedstrijd={wedstrijd} />
        <button
          onClick={() => setDelenOpen(true)}
          className="shrink-0 ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5a] text-white text-sm font-semibold"
        >
          <Share2 className="w-4 h-4" /> Delen
        </button>
      </div>
      {delenOpen && (
        <WedstrijdDelen wedstrijd={wedstrijd} teamNaam={teamNaam} spelers={spelers} onSluit={() => setDelenOpen(false)} />
      )}

      {/* Afgelast: geen uitslag, verloop of terugblik, alleen de melding */}
      {wedstrijd.isAfgelast ? (
        <div className="p-4 bg-gray-50">
          <WedstrijdResultaat wedstrijd={wedstrijd} teamNaam={teamNaam} />
        </div>
      ) : (
      <div className="bg-white">
        {/* ========== RESULTAAT ========== */}
        <div className="border-b-2 border-gray-200">
          <SectionButton section="resultaat" label="Resultaat" icon="🎯" />
          {sections.resultaat && (
            <div className="p-4 bg-gray-50">
              <WedstrijdResultaat wedstrijd={wedstrijd} teamNaam={teamNaam} />
            </div>
          )}
        </div>

        {/* ========== VERLOOP ========== */}
        <div className="border-b-2 border-gray-200">
          <SectionButton section="verloop" label="Wedstrijdverloop" icon="📈" />
          {sections.verloop && (
            <div className="p-4 bg-gray-50">
              <WedstrijdVerloop wedstrijd={wedstrijd} teamNaam={teamNaam} spelers={spelers} />
            </div>
          )}
        </div>

        {/* ========== TERUGBLIK ========== */}
        <div className="border-b-2 border-gray-200">
          <SectionButton section="terugblik" label="Terugblik" icon="💡" />
          {sections.terugblik && (
            <div className="p-4 bg-gray-50">
              <WedstrijdTerugblik wedstrijd={wedstrijd} />
            </div>
          )}
        </div>

        {/* ========== THEMA'S ========== */}
        {wedstrijd.themas && wedstrijd.themas.length > 0 && (
          <div className="border-b-2 border-gray-200">
            <SectionButton section="thema" label="Thema Evaluaties" icon="🎬" />
            {sections.thema && (
              <div className="p-4 space-y-3 bg-gray-50">
                {wedstrijd.themas.map(themaId => {
                  const thema = ALLE_THEMAS.find(t => t.id === themaId);
                  if (!thema) return null;
                  
                  const beoordelingen = wedstrijd.kwarten
                    .map(k => k.themaBeoordelingen?.[themaId])
                    .filter(Boolean);
                  
                  const goed = beoordelingen.filter(b => b === 'goed').length;
                  const beter = beoordelingen.filter(b => b === 'beter').length;
                  const totaal = goed + beter;
                  
                  if (totaal === 0) return null;
                  
                  const percentage = Math.round((goed / totaal) * 100);
                  
                  return (
                    <div key={themaId} className="bg-white border-l-4 border-blue-500 p-3 rounded">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-2xl">{thema.emoji}</span>
                        <span className="font-semibold text-sm flex-1">{thema.label}</span>
                        <span className="text-lg font-bold text-blue-600">{percentage}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-500 h-2 rounded-full" 
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                      <div className="text-xs text-gray-600 mt-1">{goed}/{totaal} kwarten goed</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ========== PER KWART ========== */}
        <div className="border-b-2 border-gray-200">
          <SectionButton section="kwarten" label="Per kwart" icon="⏱️" />
          {sections.kwarten && (
            <div className="p-4 space-y-3 bg-gray-50">
              {wedstrijd.kwarten.map((kwart, idx) => {
                const doelpuntenDitKwart = kwart.doelpunten?.filter(d => d.type === 'eigen').length || 0;
                const tegenstanderDoelpuntenDitKwart = kwart.doelpunten?.filter(d => d.type === 'tegenstander').length || 0;
                
                // Thema's voor dit kwart
                const themasDitKwart = wedstrijd.themas?.filter(themaId => {
                  const beoordeling = kwart.themaBeoordelingen?.[themaId];
                  return beoordeling !== null && beoordeling !== undefined;
                }) || [];
                
                const makers = (kwart.doelpunten || [])
                  .filter(d => d.type === 'eigen')
                  .map(d => (spelers.find(s => s.id === d.spelerId)?.naam ?? 'Onbekend') + (d.minuut ? ` (${getWedstrijdminuut(wedstrijd, idx, d.minuut)}')` : ''));

                const gevoel = GEVOEL_BIJ_KWART.find(g => kwart.observaties?.includes(g.id));
                const observaties = (['goed', 'beter'] as const).flatMap(soort =>
                  EVALUATIE_PUNTEN.filter(p => kwart.observaties?.includes(p[soort]))
                    .map(p => ({ id: p[soort], label: p.label, soort }))
                );

                return (
                  <div key={idx} className="bg-white border-l-4 border-green-500 rounded p-3">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="font-bold text-sm">
                          Kwart {kwart.nummer}{gevoel && ` ${gevoel.emoji} ${gevoel.label}`}
                        </div>
                        {makers.length > 0 && (
                          <div className="text-xs text-gray-600 mt-1">⚽ {makers.join(', ')}</div>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-lg">
                          {/* Thuisploeg voorop, net als bij de uitslag */}
                          {wedstrijd.thuisUit === 'uit'
                            ? `${tegenstanderDoelpuntenDitKwart} - ${doelpuntenDitKwart}`
                            : `${doelpuntenDitKwart} - ${tegenstanderDoelpuntenDitKwart}`}
                        </div>
                      </div>
                    </div>

                    {/* Thema's per kwart */}
                    {themasDitKwart.length > 0 && (
                      <div className="my-2 pt-2 border-t">
                        <div className="text-xs font-semibold text-gray-600 mb-1">Thema's:</div>
                        <div className="flex flex-wrap gap-1">
                          {themasDitKwart.map(themaId => {
                            const thema = ALLE_THEMAS.find(t => t.id === themaId);
                            const beoordeling = kwart.themaBeoordelingen?.[themaId];
                            if (!thema) return null;
                            
                            const bgColor = beoordeling === 'goed' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700';
                            const emoji = beoordeling === 'goed' ? '✅' : '⚠️';
                            
                            return (
                              <span key={themaId} className={`${bgColor} px-2 py-0.5 rounded text-xs font-medium`}>
                                {emoji} {thema.label}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {observaties.length > 0 && (
                      <div className="my-2 pt-2 border-t flex flex-wrap gap-1">
                        {observaties.map(o => (
                          <span
                            key={o.id}
                            className={`px-2 py-0.5 rounded text-xs font-medium ${
                              o.soort === 'goed' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'
                            }`}
                          >
                            {o.soort === 'goed' ? '👍' : '🔧'} {o.label}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Aantekeningen */}
                    {kwart.aantekeningen && (
                      <div className="mt-2 text-xs italic text-gray-600 bg-yellow-50 rounded p-2 whitespace-pre-line break-words">
                        💬 "{kwart.aantekeningen}"
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ========== DOELPUNTENMAKERS ========== */}
        {eindstand.doelpuntenmakers.length > 0 && (
          <div className="border-b-2 border-gray-200">
            <SectionButton section="doelpunten" label="Doelpuntenmakers" icon="⚽" />
            {sections.doelpunten && (
              <div className="p-4 space-y-2 bg-gray-50">
                {eindstand.doelpuntenmakers.map((maker, idx) => {
                  const medalEmoji = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '⚽';
                  return (
                    <div key={idx} className="bg-white border-l-4 border-orange-500 rounded p-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{medalEmoji}</span>
                        <span className="font-semibold text-sm">{maker.naam}</span>
                      </div>
                      <span className="text-lg font-bold text-orange-600">{maker.goals}x</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ========== STATISTIEKEN ========== */}
        <div className="border-b-2 border-gray-200">
          <SectionButton section="statistieken" label="Spelers Statistieken" icon="📋" />
          {sections.statistieken && (
            <div className="p-4 bg-gray-50 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b-2 border-gray-300">
                    <th className="text-left py-2 px-2 font-bold text-gray-700">Speler</th>
                    <th className="text-right py-2 px-2 font-bold text-gray-700">Gespeeld</th>
                    <th className="text-right py-2 px-2 font-bold text-gray-700">Wissel</th>
                    <th className="text-right py-2 px-2 font-bold text-gray-700">Keeper</th>
                    <th className="text-left py-2 px-2 font-bold text-gray-700">Kwart 1</th>
                    <th className="text-left py-2 px-2 font-bold text-gray-700">Kwart 2</th>
                    <th className="text-left py-2 px-2 font-bold text-gray-700">Kwart 3</th>
                    <th className="text-left py-2 px-2 font-bold text-gray-700">Kwart 4</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.map(stat => (
                    <tr key={stat.naam} className="border-b hover:bg-white transition-colors">
                      <td className="py-2 px-2 text-gray-800 font-medium">{stat.naam}</td>
                      <td className="text-right py-2 px-2 text-gray-700">{stat.minuten.toFixed(1)} min</td>
                      <td className="text-right py-2 px-2 text-gray-700">{stat.wisselMinuten.toFixed(1)} min</td>
                      <td className="text-right py-2 px-2 text-gray-700 font-semibold text-blue-600">{stat.keeperBeurten}x</td>
                      <td className="py-2 px-2 text-gray-700 text-xs">{formatPosities(stat.positiesPerKwart[1])}</td>
                      <td className="py-2 px-2 text-gray-700 text-xs">{formatPosities(stat.positiesPerKwart[2])}</td>
                      <td className="py-2 px-2 text-gray-700 text-xs">{formatPosities(stat.positiesPerKwart[3])}</td>
                      <td className="py-2 px-2 text-gray-700 text-xs">{formatPosities(stat.positiesPerKwart[4])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ========== OPMERKINGEN ========== */}
        {wedstrijd.notities && (
          <div>
            <SectionButton section="opmerkingen" label="Opmerkingen" icon="💭" />
            {sections.opmerkingen && (
              <div className="p-4 bg-gray-50">
                <div className="bg-white border-l-4 border-indigo-500 rounded p-3">
                  <p className="text-sm text-gray-700 italic">"{wedstrijd.notities}"</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      )}
    </div>
  );
}
