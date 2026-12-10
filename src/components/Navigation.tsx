import { ReactNode, useState } from 'react';
import { BarChart3, Calendar, Check, ChevronDown, LogOut, Settings, Users } from 'lucide-react';
import { TeamInfo } from './TeamSelectorDropdown';
import { volledigeTeamNaam } from '../utils/formatters';
import { APP_NAAM, APP_ONDERTITEL } from '../config/app';

interface MenuItem {
  id: string;
  label: string;
  icon: ReactNode;
}

interface Coach {
  naam: string;
  email: string;
  teamIds?: string[];
}

interface NavigationProps {
  clubNaam: string;
  teamNaam: string;
  activeScreen: string;
  onScreenChange: (screen: string) => void;
  children: ReactNode;
  menuItems?: MenuItem[];
  onLogout?: () => void;
  currentCoach?: Coach | null;
  selectedTeamId?: string | null;
  teams?: TeamInfo[];
  onSelectTeam?: (teamId: string) => void;
  isDemo?: boolean;
}

export const DEFAULT_MENU_ITEMS: MenuItem[] = [
  { id: 'wedstrijden', label: 'Wedstrijden', icon: <Calendar className="w-5 h-5" /> },
  { id: 'statistieken', label: 'Statistieken', icon: <BarChart3 className="w-5 h-5" /> },
  { id: 'team', label: 'Team', icon: <Users className="w-5 h-5" /> },
  { id: 'instellingen', label: 'Instellingen', icon: <Settings className="w-5 h-5" /> }
];

// Een geopende wedstrijd hoort bij het menu-onderdeel Wedstrijden
const menuVoor = (scherm: string) => (scherm === 'wedstrijd' ? 'wedstrijden' : scherm);

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 480 480" fill="none" aria-hidden="true" className="flex-shrink-0">
      <rect x="30" y="60" width="420" height="360" rx="40" stroke="#2563eb" strokeWidth="50" fill="#003d82" />
      <line x1="240" y1="60" x2="240" y2="420" stroke="white" strokeWidth="20" />
      <path d="M 120 180 Q 240 240 360 120" stroke="white" strokeWidth="20" fill="none" strokeLinecap="round" />
      {[[120, 120], [120, 300], [360, 120], [360, 300]].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="20" fill="white" />
          <circle cx={x} cy={y} r="12" fill="#5ec969" />
        </g>
      ))}
      <circle cx="240" cy="240" r="20" fill="white" />
      <circle cx="240" cy="240" r="12" fill="#003d82" />
    </svg>
  );
}

/** Smalle balk bovenin met het team, en op de telefoon vaste knoppen onderin. */
export function Navigation({
  clubNaam,
  teamNaam,
  activeScreen,
  onScreenChange,
  children,
  menuItems = DEFAULT_MENU_ITEMS,
  onLogout,
  currentCoach,
  selectedTeamId,
  teams = [],
  onSelectTeam,
  isDemo = false
}: NavigationProps) {
  const [open, setOpen] = useState<'team' | 'account' | null>(null);
  const actief = menuVoor(activeScreen);
  const kanWisselen = teams.length > 1 && !!onSelectTeam;

  const kies = (id: string) => {
    onScreenChange(id);
    setOpen(null);
  };

  const menuKnop = (item: MenuItem, onderin: boolean) => {
    const isActief = actief === item.id;
    return (
      <button
        key={item.id}
        onClick={() => kies(item.id)}
        aria-current={isActief ? 'page' : undefined}
        className={
          onderin
            ? `flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-semibold ${isActief ? 'text-blue-700' : 'text-gray-500'}`
            : `px-3 py-2 flex items-center gap-2 rounded-lg text-sm font-semibold ${
                isActief ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-100'
              }`
        }
      >
        {onderin ? (
          <span className={`px-4 py-1 rounded-full ${isActief ? 'bg-blue-100' : ''}`}>{item.icon}</span>
        ) : (
          item.icon
        )}
        {item.label}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto h-14 px-4 flex items-center gap-3">
          <div className="relative min-w-0 flex-1 md:flex-none">
            <button
              onClick={() => kanWisselen && setOpen(open === 'team' ? null : 'team')}
              aria-expanded={kanWisselen ? open === 'team' : undefined}
              aria-label={kanWisselen ? `Team: ${teamNaam}. Kies een ander team` : undefined}
              className={`flex items-center gap-2.5 min-w-0 text-left ${kanWisselen ? 'cursor-pointer' : 'cursor-default'}`}
            >
              <Logo />
              <span className="min-w-0">
                <span className="flex items-center gap-1 font-bold text-gray-900 leading-tight">
                  <span className="truncate">{teamNaam || APP_NAAM}</span>
                  {kanWisselen && <ChevronDown className="w-4 h-4 flex-shrink-0 text-gray-500" />}
                </span>
                <span className="block text-xs text-gray-500 leading-tight truncate">{clubNaam || APP_ONDERTITEL}</span>
              </span>
            </button>

            {open === 'team' && (
              <div className="absolute top-full left-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-gray-200 py-1 z-50">
                <p className="px-4 pt-2 pb-1 text-xs font-semibold text-gray-500">Kies een team</p>
                {teams.map(team => (
                  <button
                    key={team.teamId}
                    onClick={() => { onSelectTeam?.(team.teamId); setOpen(null); }}
                    className="w-full px-4 py-3 flex items-center justify-between text-sm text-gray-800 hover:bg-gray-50"
                  >
                    <span className={team.teamId === selectedTeamId ? 'font-bold text-blue-700' : ''}>{volledigeTeamNaam(team.clubNaam ?? '', team.teamNaam)}</span>
                    {team.teamId === selectedTeamId && <Check className="w-4 h-4 text-blue-700" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <nav aria-label="Menu" className="hidden md:flex flex-1 items-center gap-1 ml-4">
            {menuItems.map(item => menuKnop(item, false))}
          </nav>

          {currentCoach && (
            <div className="relative">
              <button
                onClick={() => setOpen(open === 'account' ? null : 'account')}
                aria-expanded={open === 'account'}
                aria-label="Account"
                className="w-9 h-9 rounded-full bg-blue-600 text-white font-bold text-sm flex items-center justify-center"
              >
                {currentCoach.naam.charAt(0).toUpperCase()}
              </button>

              {open === 'account' && (
                <div className="absolute top-full right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-gray-200 py-1 z-50">
                  <div className="px-4 py-3 border-b border-gray-200">
                    <p className="font-semibold text-gray-900 text-sm truncate">{currentCoach.naam}</p>
                    <p className="text-xs text-gray-500 truncate">{currentCoach.email}</p>
                  </div>
                  {onLogout && (
                    <button
                      onClick={() => { setOpen(null); onLogout(); }}
                      className="w-full px-4 py-3 flex items-center gap-3 text-sm font-semibold text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="w-4 h-4" />
                      {isDemo ? 'Demo afsluiten' : 'Uitloggen'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Klik ernaast om een open menu te sluiten */}
      {open && <div className="fixed inset-0 z-30" onClick={() => setOpen(null)} aria-hidden="true" />}

      {isDemo && (
        <div role="status" className="bg-amber-100 border-b border-amber-200 text-amber-900 text-sm">
          <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2 flex items-center gap-3">
            <p className="flex-1">
              <span className="font-semibold">Demo</span> · Probeer gerust alles uit. Bij afsluiten wordt alles gewist.
            </p>
            {onLogout && (
              <button onClick={onLogout} className="shrink-0 font-semibold underline hover:no-underline">
                Demo afsluiten
              </button>
            )}
          </div>
        </div>
      )}

      <main className="flex-1">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 pt-4 pb-24 md:pb-8">{children}</div>
      </main>

      <nav
        aria-label="Menu"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-gray-200 grid grid-cols-4 pb-[env(safe-area-inset-bottom)]"
      >
        {menuItems.map(item => menuKnop(item, true))}
      </nav>
    </div>
  );
}
