import React, { useMemo, useRef, useState } from 'react';
import {
  computeSymmetricalBracketLayout,
  type BracketCardNode,
} from '../game/bracketLayout';
import type { TournamentState, TournamentTeam } from '../game/types';
import {
  ClubShieldBadge,
  ShuffleCleanIcon,
  SwitchPlayerIcon,
  TrophyBracketIcon,
} from './GameIcons';

interface BracketViewProps {
  tournament: TournamentState;
  teamMap: Map<string, TournamentTeam>;
  onOpenFixture: (fixtureId: string) => void;
  onShuffleBracket: () => void;
  onSwapTeams: (teamAId: string, teamBId: string) => void;
}

export const BracketView: React.FC<BracketViewProps> = ({
  tournament,
  teamMap,
  onOpenFixture,
  onShuffleBracket,
  onSwapTeams,
}) => {
  const [swapMode, setSwapMode] = useState(false);
  const [selectedSwapTeamId, setSelectedSwapTeamId] = useState<string | null>(null);
  const [hoveredFixtureId, setHoveredFixtureId] = useState<string | null>(null);
  const [mobileZoomFit, setMobileZoomFit] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const canRearrange = useMemo(
    () => !tournament.fixtures.some((f) => f.played && !f.isBye),
    [tournament.fixtures],
  );

  const hasAnyReadyUnplayed = useMemo(
    () =>
      tournament.fixtures.some(
        (f) => !f.played && !f.isBye && Boolean(f.homeTeamId && f.awayTeamId),
      ),
    [tournament.fixtures],
  );

  const layout = useMemo(
    () =>
      computeSymmetricalBracketLayout(
        tournament.fixtures,
        tournament.totalRounds,
        canRearrange,
      ),
    [tournament.fixtures, tournament.totalRounds, canRearrange],
  );

  const champion = tournament.championTeamId ? teamMap.get(tournament.championTeamId) : null;

  const handleTeamSlotClick = (teamId: string) => {
    if (!swapMode || !canRearrange || !teamId) return;
    if (!selectedSwapTeamId) {
      setSelectedSwapTeamId(teamId);
      return;
    }
    if (selectedSwapTeamId === teamId) {
      setSelectedSwapTeamId(null);
      return;
    }
    onSwapTeams(selectedSwapTeamId, teamId);
    setSelectedSwapTeamId(null);
  };

  const scrollBracketTo = (position: 'left' | 'center' | 'right') => {
    setMobileZoomFit(false);
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const targetLeft =
      position === 'left' ? 0 : position === 'right' ? maxScroll : Math.round(maxScroll / 2);
    el.scrollTo({ left: targetLeft, behavior: 'smooth' });
  };

  const renderNode = (node: BracketCardNode) => {
    const team = node.teamId ? teamMap.get(node.teamId) : null;
    const isSwapSelected =
      swapMode && node.isSwapEligible && selectedSwapTeamId === node.teamId && Boolean(node.teamId);
    const isHoveredMatch =
      !swapMode && node.isClickable && hoveredFixtureId === node.fixtureId;
    const isFinalWinner =
      Boolean(tournament.championTeamId) &&
      node.wing === 'center' &&
      node.teamId === tournament.championTeamId &&
      node.status === 'winner';

    const leafRadius = 'rounded-tl-[3px] rounded-tr-[15px] rounded-br-[3px] rounded-bl-[15px]';
    const boxStyle: React.CSSProperties = {
      left: node.x,
      top: node.y,
      width: node.width,
      height: node.height,
    };

    // 1. Empty waiting slot (iconic crisp broadcast white leaf with bold crimson border)
    if (node.status === 'empty') {
      return (
        <div
          key={node.key}
          data-testid={`bracket-slot-empty-${node.key}`}
          style={boxStyle}
          aria-label="Vaga a definir"
          className={`absolute flex items-center justify-center ${leafRadius} border-2 border-[#C92A2A] bg-[#F8FAFC] shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_6px_16px_rgba(0,0,0,0.5)]`}
        />
      );
    }

    // 2. Unused Round-1 BYE slot
    if (node.status === 'bye-empty' || !team) {
      return (
        <div
          key={node.key}
          data-testid={`bracket-slot-bye-${node.key}`}
          style={boxStyle}
          className={`absolute flex items-center justify-center ${leafRadius} border border-dashed border-white/15 bg-white/[0.025] font-mono-num text-[9.5px] tracking-widest text-[#56606E] uppercase`}
        >
          BYE
        </div>
      );
    }

    const isEliminated = node.status === 'eliminated';
    const compact = node.height < 60;

    const cardSurfaceStyle: React.CSSProperties = isEliminated
      ? {
          ...boxStyle,
          background: 'linear-gradient(150deg, #525964 0%, #3A4049 100%)',
        }
      : {
          ...boxStyle,
          background: `linear-gradient(150deg, ${team.color}66 0%, #171D28 60%, #0B0F16 100%)`,
        };

    const borderClasses = isSwapSelected
      ? 'border-2 border-[#F59E0B] ring-2 ring-[#F59E0B]/60'
      : swapMode && node.isSwapEligible
        ? 'border-2 border-[#F59E0B]/55 hover:border-[#F59E0B]'
        : isFinalWinner
          ? 'border-2 border-[#F5B31A] shadow-[0_0_24px_rgba(245,179,26,0.34)]'
          : isEliminated
            ? 'border border-white/15 grayscale opacity-55'
            : isHoveredMatch
              ? 'border-2 border-[#1CE86B] shadow-[0_0_20px_rgba(28,232,107,0.28)]'
              : node.status === 'winner'
                ? 'border-2 border-white/55 shadow-[0_6px_18px_rgba(0,0,0,0.6)]'
                : 'border border-white/25 shadow-[0_6px_16px_rgba(0,0,0,0.52)]';

    const innerContent = (
      <div className="flex h-full w-full flex-col items-center justify-center gap-0.5 px-1.5 text-center">
        <div className="relative flex items-center justify-center">
          {!isEliminated && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute h-8 w-8 rounded-full blur-md"
              style={{ backgroundColor: `${team.color}66` }}
            />
          )}
          <ClubShieldBadge
            shortName={team.shortName}
            clubName={team.name}
            color={team.color}
            size={compact ? 'xs' : 'sm'}
          />
        </div>
        <span
          className={`max-w-full truncate font-display font-bold leading-tight tracking-wide ${
            compact ? 'text-[9.5px]' : 'text-[10.5px]'
          } ${isEliminated ? 'text-[#C5CCD6]' : 'text-[#F6F8FB]'}`}
        >
          {team.name}
        </span>
      </div>
    );

    // Swap mode button for Round 1 clubs
    if (swapMode && node.isSwapEligible) {
      return (
        <button
          key={node.key}
          type="button"
          data-testid={`bracket-swap-team-${team.id}`}
          aria-label={`Trocar ${team.name}`}
          onClick={() => handleTeamSlotClick(team.id)}
          style={cardSurfaceStyle}
          className={`absolute flex cursor-pointer items-center justify-center overflow-hidden ${leafRadius} transition-transform duration-150 hover:scale-[1.03] ${borderClasses}`}
        >
          {innerContent}
        </button>
      );
    }

    // Clickable match card when both teams are ready
    if (node.isClickable) {
      return (
        <button
          key={node.key}
          type="button"
          data-testid={`bracket-node-${node.key}`}
          aria-label={`${team.name} — abrir placar da partida`}
          onClick={() => onOpenFixture(node.fixtureId)}
          onMouseEnter={() => setHoveredFixtureId(node.fixtureId)}
          onMouseLeave={() => setHoveredFixtureId((prev) => (prev === node.fixtureId ? null : prev))}
          style={cardSurfaceStyle}
          className={`absolute flex cursor-pointer items-center justify-center overflow-hidden ${leafRadius} transition-transform duration-150 hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-[#1CE86B] ${borderClasses}`}
        >
          {innerContent}
        </button>
      );
    }

    return (
      <div
        key={node.key}
        data-testid={`bracket-node-${node.key}`}
        style={cardSurfaceStyle}
        className={`absolute flex items-center justify-center overflow-hidden ${leafRadius} ${borderClasses}`}
      >
        {innerContent}
      </div>
    );
  };

  // Scale factor when mobile user taps "Ver Tudo" to fit the entire symmetrical bracket into 340px
  const mobileFitScale = Math.min(1, 336 / Math.max(336, layout.width));

  return (
    <div data-testid="bracket-view" className="flex flex-col gap-3.5 sm:gap-4">
      {/* Champion Banner */}
      {champion && (
        <div
          data-testid="tournament-champion-banner"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#F5B31A]/50 bg-gradient-to-r from-[#221A0B] via-[#12161E] to-[#221A0B] p-4 shadow-[0_12px_36px_rgba(245,179,26,0.14)] sm:p-5"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <ClubShieldBadge
              shortName={champion.shortName}
              clubName={champion.name}
              color={champion.color}
              size="lg"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-mono-num text-[11px] font-bold tracking-[0.14em] text-[#F5B31A] uppercase">
                <TrophyBracketIcon className="h-4 w-4" />
                Campeão
              </div>
              <div className="mt-0.5 truncate font-display text-2xl font-black text-white uppercase sm:text-3xl">
                {champion.name}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top Controls Bar: Pre-match Rearrange + Distinct Color Hierarchy */}
      {(canRearrange || hasAnyReadyUnplayed) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[#8F99A8]">
            {swapMode
              ? 'Toque em 2 clubes da 1ª fase para trocar de lugar'
              : hasAnyReadyUnplayed
                ? 'Toque em um confronto ou em VS para lançar o placar'
                : ''}
          </span>

          {canRearrange && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="toggle-bracket-swap-btn"
                onClick={() => {
                  setSwapMode((prev) => !prev);
                  setSelectedSwapTeamId(null);
                }}
                className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  swapMode
                    ? 'border-[#F59E0B] bg-[#F59E0B] text-[#171107]'
                    : 'border-[#F59E0B]/35 bg-[#221A0B] text-[#FCD34D] hover:bg-[#2F230E]'
                }`}
              >
                <SwitchPlayerIcon className="h-3.5 w-3.5" />
                <span>{swapMode ? 'Concluir Troca' : 'Trocar Confrontos'}</span>
              </button>

              <button
                type="button"
                data-testid="shuffle-bracket-btn"
                onClick={() => {
                  setSwapMode(false);
                  setSelectedSwapTeamId(null);
                  onShuffleBracket();
                }}
                className="btn-carbon inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap"
              >
                <ShuffleCleanIcon className="h-3.5 w-3.5 text-[#1CE86B]" />
                Sortear Chaves
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mobile Quick Stage Jump + Full-Tree Fit Toggle (< md, only when wider than mobile screen) */}
      {layout.width > 360 && (
        <div className="flex items-center justify-between gap-1.5 md:hidden">
          <div className="inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#13171F] p-1">
            <button
              type="button"
              onClick={() => scrollBracketTo('left')}
              className="min-h-[34px] cursor-pointer rounded-lg px-2.5 text-[11px] font-semibold text-[#C6CFD9] hover:bg-white/[0.06] hover:text-white"
            >
              Lado A
            </button>
            <button
              type="button"
              onClick={() => scrollBracketTo('center')}
              className="min-h-[34px] cursor-pointer rounded-lg px-2.5 text-[11px] font-bold text-[#F5B31A] hover:bg-[#F5B31A]/15"
            >
              Final
            </button>
            <button
              type="button"
              onClick={() => scrollBracketTo('right')}
              className="min-h-[34px] cursor-pointer rounded-lg px-2.5 text-[11px] font-semibold text-[#C6CFD9] hover:bg-white/[0.06] hover:text-white"
            >
              Lado B
            </button>
          </div>

          <button
            type="button"
            data-testid="mobile-bracket-fit-btn"
            onClick={() => setMobileZoomFit((prev) => !prev)}
            className={`min-h-[36px] cursor-pointer rounded-xl border px-3 text-[11px] font-semibold transition-colors whitespace-nowrap ${
              mobileZoomFit
                ? 'border-[#1CE86B]/60 bg-[#0A2518] text-[#1CE86B]'
                : 'border-white/[0.08] bg-[#13171F] text-[#C6CFD9]'
            }`}
          >
            {mobileZoomFit ? 'Zoom 100%' : 'Ver Tudo'}
          </button>
        </div>
      )}

      {/* Symmetrical Broadcast Bracket Arena */}
      <div
        ref={scrollContainerRef}
        className="street-scroll overflow-x-auto rounded-2xl border border-white/[0.1] bg-[#07090C] shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_20px_50px_rgba(0,0,0,0.55)]"
        style={{
          backgroundImage:
            'radial-gradient(ellipse at 50% 44%, rgba(255,255,255,0.048) 0%, rgba(28,232,107,0.02) 38%, rgba(7,9,12,0.98) 74%)',
        }}
      >
        <div
          className={`px-2 py-3 sm:px-4 sm:py-5 ${mobileZoomFit ? 'flex justify-center' : 'min-w-fit'}`}
        >
          <div
            style={
              mobileZoomFit
                ? {
                    width: Math.ceil(layout.width * mobileFitScale),
                    height: Math.ceil(layout.height * mobileFitScale),
                    overflow: 'hidden',
                  }
                : undefined
            }
          >
            <div
              data-testid="bracket-canvas"
              className="relative mx-auto select-none"
              style={{
                width: layout.width,
                height: layout.height,
                transform: mobileZoomFit ? `scale(${mobileFitScale})` : undefined,
                transformOrigin: 'top left',
              }}
            >
              {/* Stage Column Headers */}
              {layout.columns.map((col, idx) => (
                <div
                  key={`${col.side}-${col.round}-${idx}`}
                  style={{ left: col.x, top: 12 }}
                  className={`pointer-events-none absolute -translate-x-1/2 font-mono-num text-[10px] font-bold tracking-[0.16em] uppercase whitespace-nowrap ${
                    col.side === 'center' ? 'text-[#F5B31A]' : 'text-[#7F8C9D]'
                  }`}
                >
                  {col.label}
                </div>
              ))}

              {/* Crisp White Orthogonal SVG Tree Connectors */}
              <svg
                width={layout.width}
                height={layout.height}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
              >
                {layout.connectors.map((conn) => (
                  <path
                    key={conn.id}
                    d={conn.d}
                    fill="none"
                    stroke={conn.active ? '#FFFFFF' : '#E2E8F0'}
                    strokeOpacity={conn.active ? 0.98 : 0.78}
                    strokeWidth={conn.active ? 2.4 : 2}
                    strokeLinecap="square"
                    strokeLinejoin="miter"
                  />
                ))}
              </svg>

              {/* Leaf Team Cards */}
              {layout.nodes.map((node) => renderNode(node))}

              {/* Connector Score / Match Action Markers */}
              {layout.markers.map((marker) => {
                if (marker.isBye || (!marker.isReady && !marker.played)) return null;
                const isHovered = hoveredFixtureId === marker.fixtureId;
                const hasPenalties =
                  marker.played &&
                  marker.homeGoals === marker.awayGoals &&
                  Boolean(marker.penaltyWinnerTeamId);

                return (
                  <button
                    key={`marker-${marker.fixtureId}`}
                    type="button"
                    data-testid={`bracket-open-${marker.fixtureId}`}
                    aria-label={
                      marker.played
                        ? `Editar placar ${marker.homeGoals} a ${marker.awayGoals}`
                        : 'Lançar placar da partida'
                    }
                    onClick={() => onOpenFixture(marker.fixtureId)}
                    onMouseEnter={() => setHoveredFixtureId(marker.fixtureId)}
                    onMouseLeave={() =>
                      setHoveredFixtureId((prev) => (prev === marker.fixtureId ? null : prev))
                    }
                    style={{ left: marker.x, top: marker.y }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-md border px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold tabular-nums shadow-[0_2px_10px_rgba(0,0,0,0.8)] transition-all duration-150 ${
                      marker.played
                        ? isHovered
                          ? 'border-[#1CE86B] bg-[#0B1611] text-[#1CE86B]'
                          : 'border-white/35 bg-[#0B0E14] text-[#F4F6F9]'
                        : isHovered
                          ? 'border-[#1CE86B] bg-[#1CE86B] text-[#06130B]'
                          : 'border-[#1CE86B]/55 bg-[#0A1C13] text-[#1CE86B]'
                    }`}
                  >
                    {marker.played
                      ? `${marker.homeGoals}×${marker.awayGoals}${hasPenalties ? 'P' : ''}`
                      : 'VS'}
                  </button>
                );
              })}

              {/* Iconic Golden FINAL Plate */}
              {layout.finalBadge && (() => {
                const fb = layout.finalBadge;
                const hasPenalties =
                  fb.played && fb.homeGoals === fb.awayGoals && Boolean(fb.penaltyWinnerTeamId);
                const label = fb.played
                  ? `FINAL · ${fb.homeGoals}×${fb.awayGoals}${hasPenalties ? ' P' : ''}`
                  : 'FINAL';
                const badgeStyle: React.CSSProperties = {
                  left: fb.x,
                  top: fb.y,
                  minWidth: fb.width,
                  height: fb.height,
                };
                const badgeClasses =
                  'absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center justify-center rounded-lg border border-[#FDE68A]/65 bg-gradient-to-b from-[#FCC738] via-[#E59C12] to-[#B76E07] px-3 font-display text-xs font-black tracking-[0.09em] text-[#171107] uppercase shadow-[0_6px_22px_rgba(229,156,18,0.34)] whitespace-nowrap';

                if (fb.isReady) {
                  return (
                    <button
                      type="button"
                      data-testid={`bracket-open-${fb.fixtureId}`}
                      aria-label={fb.played ? `Editar Final (${label})` : 'Lançar placar da Final'}
                      onClick={() => onOpenFixture(fb.fixtureId)}
                      onMouseEnter={() => setHoveredFixtureId(fb.fixtureId)}
                      onMouseLeave={() =>
                        setHoveredFixtureId((prev) => (prev === fb.fixtureId ? null : prev))
                      }
                      style={badgeStyle}
                      className={`${badgeClasses} cursor-pointer transition-transform duration-150 hover:scale-[1.04] hover:brightness-110`}
                    >
                      {label}
                    </button>
                  );
                }

                return (
                  <div
                    data-testid="bracket-final-badge"
                    style={badgeStyle}
                    className={badgeClasses}
                  >
                    {label}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
