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

    // 1. Empty waiting slot (sleek dark translucent slot)
    if (node.status === 'empty') {
      return (
        <div
          key={node.key}
          data-testid={`bracket-slot-empty-${node.key}`}
          style={boxStyle}
          aria-label="Vaga a definir"
          className={`absolute flex items-center justify-center ${leafRadius} border border-dashed border-white/[0.16] bg-[#12161E]`}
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
          className={`absolute flex items-center justify-center ${leafRadius} border border-dashed border-white/[0.08] bg-white/[0.015] font-mono-num text-[9.5px] tracking-widest text-[#4B5563] uppercase`}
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
          background: '#171B22',
        }
      : {
          ...boxStyle,
          background: `linear-gradient(155deg, ${team.color}36 0%, #141820 55%, #0D1014 100%)`,
        };

    const borderClasses = isSwapSelected
      ? 'border-2 border-white ring-2 ring-white/25'
      : swapMode && node.isSwapEligible
        ? 'border border-white/40 hover:border-white'
        : isFinalWinner
          ? 'border border-[#D4AF37]/80'
          : isEliminated
            ? 'border border-white/[0.08] grayscale opacity-50'
            : isHoveredMatch
              ? 'border border-[#22C55E]/80'
              : node.status === 'winner'
                ? 'border border-white/[0.28]'
                : 'border border-white/[0.12]';

    const innerContent = (
      <div className="flex h-full w-full flex-col items-center justify-center gap-0.5 px-1.5 text-center">
        <div className="relative flex items-center justify-center">
          <ClubShieldBadge
            shortName={team.shortName}
            clubName={team.name}
            color={team.color}
            size={compact ? 'xs' : 'sm'}
          />
        </div>
        <span
          className={`max-w-full truncate font-display font-semibold leading-tight tracking-wide ${
            compact ? 'text-[9.5px]' : 'text-[10.5px]'
          } ${isEliminated ? 'text-[#9AA4B2]' : 'text-[#F2F4F7]'}`}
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
          className={`absolute flex cursor-pointer items-center justify-center overflow-hidden ${leafRadius} transition-transform duration-150 hover:scale-[1.03] ${borderClasses}`}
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
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4AF37]/30 bg-gradient-to-r from-[#17150E] via-[#101318] to-[#17150E] p-4 sm:p-5"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <ClubShieldBadge
              shortName={champion.shortName}
              clubName={champion.name}
              color={champion.color}
              size="lg"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-mono-num text-[11px] font-semibold tracking-[0.12em] text-[#D4AF37] uppercase">
                <TrophyBracketIcon className="h-3.5 w-3.5" />
                Campeão
              </div>
              <div className="mt-0.5 truncate font-display text-2xl font-extrabold text-white uppercase sm:text-3xl">
                {champion.name}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top Controls Bar */}
      {(canRearrange || hasAnyReadyUnplayed) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[#7F8A9A]">
            {swapMode ? 'Toque em 2 clubes para trocar' : ''}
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
                className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  swapMode
                    ? 'border-white bg-[#F2F4F7] text-[#0A0C0F]'
                    : 'border-white/[0.09] bg-white/[0.04] text-[#DCE2EA] hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <SwitchPlayerIcon className="h-3.5 w-3.5" />
                <span>{swapMode ? 'Concluir' : 'Trocar'}</span>
              </button>

              <button
                type="button"
                data-testid="shuffle-bracket-btn"
                onClick={() => {
                  setSwapMode(false);
                  setSelectedSwapTeamId(null);
                  onShuffleBracket();
                }}
                className="btn-carbon inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium whitespace-nowrap"
              >
                <ShuffleCleanIcon className="h-3.5 w-3.5 text-[#9AA4B2]" />
                Sortear Chaves
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mobile Quick Stage Jump + Full-Tree Fit Toggle */}
      {layout.width > 360 && (
        <div className="flex items-center justify-between gap-1.5 md:hidden">
          <div className="inline-flex items-center gap-0.5 rounded-xl border border-white/[0.07] bg-white/[0.03] p-1">
            <button
              type="button"
              onClick={() => scrollBracketTo('left')}
              className="min-h-[34px] cursor-pointer rounded-lg px-2.5 text-[11px] font-medium text-[#9AA4B2] hover:bg-white/[0.06] hover:text-white"
            >
              Lado A
            </button>
            <button
              type="button"
              onClick={() => scrollBracketTo('center')}
              className="min-h-[34px] cursor-pointer rounded-lg px-2.5 text-[11px] font-semibold text-[#D4AF37] hover:bg-white/[0.06]"
            >
              Final
            </button>
            <button
              type="button"
              onClick={() => scrollBracketTo('right')}
              className="min-h-[34px] cursor-pointer rounded-lg px-2.5 text-[11px] font-medium text-[#9AA4B2] hover:bg-white/[0.06] hover:text-white"
            >
              Lado B
            </button>
          </div>

          <button
            type="button"
            data-testid="mobile-bracket-fit-btn"
            onClick={() => setMobileZoomFit((prev) => !prev)}
            className={`min-h-[36px] cursor-pointer rounded-xl border px-3 text-[11px] font-medium transition-colors whitespace-nowrap ${
              mobileZoomFit
                ? 'border-white/[0.25] bg-white/[0.1] text-white'
                : 'border-white/[0.07] bg-white/[0.03] text-[#9AA4B2]'
            }`}
          >
            {mobileZoomFit ? 'Zoom 100%' : 'Ver Tudo'}
          </button>
        </div>
      )}

      {/* Quiet Obsidian Bracket Canvas */}
      <div
        ref={scrollContainerRef}
        className="street-scroll overflow-x-auto rounded-2xl border border-white/[0.07] bg-[#0B0E12]"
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
                  className={`pointer-events-none absolute -translate-x-1/2 font-mono-num text-[10px] font-semibold tracking-[0.14em] uppercase whitespace-nowrap ${
                    col.side === 'center' ? 'text-[#D4AF37]' : 'text-[#647082]'
                  }`}
                >
                  {col.label}
                </div>
              ))}

              {/* Subtle Orthogonal SVG Tree Connectors */}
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
                    stroke={conn.active ? '#E2E8F0' : '#475569'}
                    strokeOpacity={conn.active ? 0.72 : 0.48}
                    strokeWidth={conn.active ? 1.8 : 1.4}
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
                    className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-md border px-1.5 py-0.5 font-mono-num text-[10.5px] font-semibold tabular-nums transition-colors duration-150 ${
                      marker.played
                        ? isHovered
                          ? 'border-white/40 bg-[#1A2029] text-white'
                          : 'border-white/[0.16] bg-[#101318] text-[#F2F4F7]'
                        : isHovered
                          ? 'border-white bg-[#F2F4F7] text-[#0A0C0F]'
                          : 'border-white/[0.16] bg-[#141820] text-[#CBD5E1]'
                    }`}
                  >
                    {marker.played
                      ? `${marker.homeGoals}×${marker.awayGoals}${hasPenalties ? 'P' : ''}`
                      : 'VS'}
                  </button>
                );
              })}

              {/* Brushed Champagne FINAL Plate */}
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
                  'absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center justify-center rounded-lg border border-[#D4AF37]/50 bg-[#1A160B] px-3 font-display text-[11px] font-bold tracking-[0.1em] text-[#E7C96A] uppercase whitespace-nowrap';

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
                      className={`${badgeClasses} cursor-pointer transition-colors duration-150 hover:bg-[#D4AF37] hover:text-[#0A0C0F]`}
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
