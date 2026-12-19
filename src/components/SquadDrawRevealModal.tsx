import React, { useEffect, useRef, useState } from 'react';
import { getReadableClubColor } from '../game/legendary';
import { calculateOverall } from '../game/rules';
import type { PlayerProfile, TournamentTeam } from '../game/types';
import { ClubShieldBadge, CountryFlagIcon } from './GameIcons';

interface SquadDrawRevealModalProps {
  teams: TournamentTeam[];
  rosterMap: Map<string, PlayerProfile>;
  onFinish: () => void;
}

/**
 * High-impact broadcast draw reveal:
 * For each drawn team:
 *   1. Drawn player names pop onto center stage first (~750ms)
 *   2. Club crest & huge club name slam onto stage with a club-color shockwave (~1300ms)
 * Smooth, readable pacing with instant tap-to-advance and a "Pular" button.
 */
export const SquadDrawRevealModal: React.FC<SquadDrawRevealModalProps> = ({
  teams,
  rosterMap,
  onFinish,
}) => {
  const [teamIdx, setTeamIdx] = useState(0);
  const [showClub, setShowClub] = useState(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const total = teams.length;
  const currentTeam = teams[teamIdx];

  // Slightly slower, readable broadcast pacing tailored to team count
  const playersRevealMs = total > 6 ? 680 : 780;
  const clubHoldMs = total > 6 ? 1150 : 1350;

  useEffect(() => {
    if (!currentTeam) {
      onFinishRef.current();
      return;
    }

    setShowClub(false);
    const clubTimer = window.setTimeout(() => {
      setShowClub(true);
    }, playersRevealMs);

    const nextTimer = window.setTimeout(() => {
      if (teamIdx + 1 < total) {
        setTeamIdx((prev) => prev + 1);
      } else {
        onFinishRef.current();
      }
    }, playersRevealMs + clubHoldMs);

    return () => {
      window.clearTimeout(clubTimer);
      window.clearTimeout(nextTimer);
    };
  }, [teamIdx, total, currentTeam, playersRevealMs, clubHoldMs]);

  if (!currentTeam) return null;

  const clubColor = getReadableClubColor(currentTeam.color, currentTeam.trimColor);
  const players = currentTeam.playerIds
    .map((pid) => rosterMap.get(pid))
    .filter((p): p is PlayerProfile => Boolean(p));

  const handleStepForward = () => {
    if (!showClub) {
      setShowClub(true);
      return;
    }
    if (teamIdx + 1 < total) {
      setTeamIdx((prev) => prev + 1);
    } else {
      onFinish();
    }
  };

  return (
    <div
      data-testid="squad-draw-reveal-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Sorteio dos Times"
      className="fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden bg-[#06080B]/95 px-4 py-6 backdrop-blur-md sm:py-8"
      style={{
        backgroundImage: showClub
          ? `radial-gradient(circle at 50% 56%, ${currentTeam.color}2E 0%, rgba(10,12,15,0.97) 64%)`
          : 'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.04) 0%, rgba(10,12,15,0.98) 60%)',
      }}
      onClick={handleStepForward}
    >
      {/* Top Progress Strip + Skip */}
      <div className="flex w-full max-w-xl items-center justify-between gap-4">
        <div className="flex flex-1 flex-col gap-1.5">
          <div className="flex items-center justify-between font-mono-num text-[11px] font-semibold tracking-[0.12em] text-[#8B95A5] uppercase">
            <span>Sorteio de Elenco</span>
            <span className="text-[#F2F4F7]">
              {teamIdx + 1} / {total}
            </span>
          </div>
          <div className="flex gap-1">
            {teams.map((t, idx) => (
              <span
                key={t.id}
                className={`h-1 flex-1 rounded-full transition-colors duration-200 ${
                  idx < teamIdx
                    ? 'bg-[#22C55E]'
                    : idx === teamIdx
                      ? 'bg-[#F2F4F7]'
                      : 'bg-white/12'
                }`}
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          data-testid="skip-draw-reveal-btn"
          onClick={(e) => {
            e.stopPropagation();
            onFinish();
          }}
          className="min-h-[38px] shrink-0 cursor-pointer rounded-xl border border-white/15 bg-white/[0.06] px-4 text-xs font-semibold text-white transition-colors hover:bg-white/15"
        >
          Pular
        </button>
      </div>

      {/* Center Broadcast Reveal Stage */}
      <div
        key={currentTeam.id}
        className="relative flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-7 py-6 text-center"
      >
        {/* Phase 1: Players burst onto stage first */}
        <div className="flex w-full flex-col items-center gap-3">
          <span className="font-mono-num text-[11px] font-semibold tracking-[0.16em] text-[#8B95A5] uppercase">
            {players.length === 1 ? 'Jogador Sorteado' : 'Jogadores Sorteados'}
          </span>

          <div
            data-testid="draw-reveal-players"
            className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3"
          >
            {players.map((p, idx) => {
              const ovr = calculateOverall(p.stats, p.position, p.craqueBonus);
              return (
                <div
                  key={p.id}
                  style={{ animationDelay: `${idx * 55}ms` }}
                  className="animate-draw-player flex items-center gap-2.5 rounded-2xl border border-white/[0.1] bg-[#101318]/95 px-4 py-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.65)] sm:px-5 sm:py-3"
                >
                  <CountryFlagIcon code={p.nationality} size="sm" />
                  <span className="font-display text-xl font-extrabold tracking-tight text-[#F2F4F7] uppercase sm:text-3xl">
                    {p.name}
                  </span>
                  <span className="font-mono-num rounded-lg bg-white/[0.08] px-2 py-0.5 text-xs font-bold text-[#CBD5E1] sm:text-sm">
                    {ovr}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Phase 2: Huge Club Slam Reveal */}
        <div className="relative flex min-h-[210px] w-full flex-col items-center justify-center sm:min-h-[240px]">
          {!showClub ? (
            <div className="flex flex-col items-center gap-2.5">
              <div className="h-14 w-14 rounded-2xl border-2 border-dashed border-white/25 bg-white/[0.04]" />
              <span className="font-mono-num text-xs font-bold tracking-[0.2em] text-[#8F99A8] uppercase">
                Revelando clube...
              </span>
            </div>
          ) : (
            <div
              data-testid="draw-reveal-club"
              className="relative flex flex-col items-center justify-center gap-3.5"
            >
              {/* Expanding Club-Color Shockwave Ring */}
              <span
                aria-hidden="true"
                className="animate-draw-shockwave pointer-events-none absolute h-36 w-36 rounded-full border-2 sm:h-44 sm:w-44"
                style={{
                  borderColor: clubColor,
                  boxShadow: `0 0 40px ${currentTeam.color}`,
                }}
              />

              {/* Massive Official Club Crest */}
              <div className="animate-draw-club relative flex flex-col items-center gap-3">
                <div
                  className="flex h-28 w-28 items-center justify-center rounded-3xl border-2 bg-[#0D1118]/90 p-3 shadow-[0_20px_60px_rgba(0,0,0,0.85)] sm:h-32 sm:w-32"
                  style={{
                    borderColor: `${clubColor}99`,
                    boxShadow: `0 0 50px ${currentTeam.color}55, 0 20px 60px rgba(0,0,0,0.85)`,
                  }}
                >
                  <ClubShieldBadge
                    shortName={currentTeam.shortName}
                    clubName={currentTeam.name}
                    color={currentTeam.color}
                    size="xl"
                  />
                </div>

                <div className="flex flex-col items-center">
                  <span
                    className="font-display text-4xl font-black tracking-tight uppercase drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)] sm:text-6xl"
                    style={{ color: clubColor }}
                  >
                    {currentTeam.name}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Quiet Hint */}
      <div className="font-mono-num text-[11px] tracking-[0.1em] text-[#6E7A8A] uppercase">
        Toque na tela para avançar
      </div>
    </div>
  );
};
