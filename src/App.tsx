import React, { useState } from 'react';
import { TrophyBracketIcon, TuneOvrIcon } from './components/GameIcons';
import { RosterView } from './components/RosterView';
import { TournamentView } from './components/TournamentView';
import { DEFAULT_ROSTER } from './game/roster';
import { clampCraqueBonus, normalizePlayerPosition } from './game/rules';
import { normalizeTournamentState } from './game/tournament';
import type {
  AppView,
  MatchMode,
  PlayerProfile,
  TournamentState,
} from './game/types';

const ROSTER_STORAGE_KEY = 'arena_bn_roster_v3';
const LEGACY_ROSTER_V2_KEY = 'arena_bn_roster_v2';
const TOURNAMENT_STORAGE_KEY = 'arena_bn_tournament_v2';
const MODE_STORAGE_KEY = 'arena_bn_mode_v1';

function loadSavedRoster(): PlayerProfile[] {
  try {
    const raw = localStorage.getItem(ROSTER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlayerProfile[];
      if (Array.isArray(parsed) && parsed.length >= 2) {
        return parsed.map((p) => ({
          ...p,
          position: normalizePlayerPosition(p.position),
          craqueBonus: clampCraqueBonus(p.craqueBonus),
          nationality: p.nationality ?? 'BR',
        }));
      }
    }
    // Preserve custom user-added players from v2 while refreshing official 12 players' skin tones & hair styles
    const legacyRaw = localStorage.getItem(LEGACY_ROSTER_V2_KEY);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw) as PlayerProfile[];
      if (Array.isArray(legacyParsed)) {
        const defaultIds = new Set(DEFAULT_ROSTER.map((p) => p.id));
        const customPlayers = legacyParsed
          .filter((p) => p && !defaultIds.has(p.id))
          .map((p) => ({
            ...p,
            position: normalizePlayerPosition(p.position),
            craqueBonus: clampCraqueBonus(p.craqueBonus),
            nationality: p.nationality ?? 'BR',
          }));
        if (customPlayers.length > 0) {
          return [...DEFAULT_ROSTER, ...customPlayers];
        }
      }
    }
  } catch {
    // Fallback to default roster
  }
  return DEFAULT_ROSTER;
}

function loadSavedMode(): MatchMode {
  try {
    const raw = localStorage.getItem(MODE_STORAGE_KEY);
    if (raw === '1v1' || raw === '2v2' || raw === '3v3') return raw;
  } catch {
    // Fallback to 2v2
  }
  return '2v2';
}

function loadSavedTournament(): TournamentState | null {
  try {
    const raw = localStorage.getItem(TOURNAMENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TournamentState;
    if (!parsed || !Array.isArray(parsed.teams) || !Array.isArray(parsed.fixtures)) {
      return null;
    }
    // Discard only legacy saved tournaments that contain deleted Legendary pro player IDs (`leg-*`)
    const hasLegacyProPlayers = parsed.teams.some((t) =>
      t.playerIds.some((pid) => pid.startsWith('leg-')),
    );
    if (hasLegacyProPlayers) {
      localStorage.removeItem(TOURNAMENT_STORAGE_KEY);
      return null;
    }
    return normalizeTournamentState(parsed);
  } catch {
    return null;
  }
}

export function App() {
  const [roster, setRoster] = useState<PlayerProfile[]>(loadSavedRoster);
  const [mode, setMode] = useState<MatchMode>(loadSavedMode);
  const [tournament, setTournament] = useState<TournamentState | null>(loadSavedTournament);
  const [activeView, setActiveView] = useState<AppView>('tournament');

  const handleSaveRoster = (nextRoster: PlayerProfile[]) => {
    setRoster(nextRoster);
    try {
      localStorage.setItem(ROSTER_STORAGE_KEY, JSON.stringify(nextRoster));
    } catch {
      // Ignore quota errors
    }
  };

  const handleChangeMode = (nextMode: MatchMode) => {
    setMode(nextMode);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore quota errors
    }
  };

  const handleUpdateTournament = (next: TournamentState | null) => {
    setTournament(next);
    try {
      if (next) {
        localStorage.setItem(TOURNAMENT_STORAGE_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(TOURNAMENT_STORAGE_KEY);
      }
    } catch {
      // Ignore quota errors
    }
  };

  const navItems: Array<{
    key: AppView;
    label: string;
    icon: React.ReactNode;
  }> = [
    { key: 'tournament', label: 'Torneio', icon: <TrophyBracketIcon className="h-4 w-4" /> },
    { key: 'roster', label: 'Elenco', icon: <TuneOvrIcon className="h-4 w-4" /> },
  ];

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#0A0C0F] text-[#F2F4F7]">
      {/* Minimalist Top Navigation Bar */}
      <header className="z-30 shrink-0 border-b border-white/[0.06] bg-[#0A0C0F]/92 backdrop-blur-md">
        <div className="mx-auto flex h-[56px] max-w-6xl items-center justify-between gap-3 px-4 sm:h-[62px] sm:px-6">
          {/* Left: Refined Brand Mark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.12] bg-[#141820] font-display text-[13px] font-extrabold tracking-tight text-white sm:h-9 sm:w-9 sm:text-sm">
              BN
              <span
                aria-hidden="true"
                className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#22C55E]"
              />
            </span>
            <span className="font-display text-[17px] font-bold tracking-tight text-[#F2F4F7] uppercase whitespace-nowrap sm:text-lg">
              Arena BN
            </span>
          </div>

          {/* Right: Desktop Segmented Nav */}
          <nav
            aria-label="Navegação principal"
            className="hidden items-center gap-0.5 rounded-xl border border-white/[0.07] bg-white/[0.03] p-1 md:flex"
          >
            {navItems.map((item) => {
              const active = activeView === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  data-testid={`nav-${item.key}`}
                  onClick={() => setActiveView(item.key)}
                  className={`inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-2 rounded-lg px-4 text-[13px] transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white/[0.1] font-semibold text-white'
                      : 'font-medium text-[#8B95A5] hover:text-[#E2E8F0]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Scrollable Viewport */}
      <main className="street-scroll flex-1 overflow-y-auto px-4 pb-8 pt-5 sm:px-6 sm:pb-10 sm:pt-7">
        {activeView === 'tournament' && (
          <TournamentView
            roster={roster}
            mode={mode}
            tournament={tournament}
            onChangeMode={handleChangeMode}
            onUpdateTournament={handleUpdateTournament}
            onSaveRoster={handleSaveRoster}
          />
        )}

        {activeView === 'roster' && (
          <RosterView roster={roster} onSaveRoster={handleSaveRoster} />
        )}
      </main>

      {/* Minimalist Mobile Bottom Tab Bar */}
      <nav
        aria-label="Navegação móvel"
        className="z-30 shrink-0 border-t border-white/[0.07] bg-[#0A0C0F]/96 px-4 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-2 gap-2">
          {navItems.map((item) => {
            const active = activeView === item.key;
            return (
              <button
                key={item.key}
                type="button"
                data-testid={`mobile-nav-${item.key}`}
                onClick={() => setActiveView(item.key)}
                className={`relative flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors ${
                  active ? 'text-white' : 'text-[#6E7887] hover:text-[#CBD5E1]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-[2px] w-8 rounded-full bg-[#22C55E]"
                  />
                )}
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
export default App;
