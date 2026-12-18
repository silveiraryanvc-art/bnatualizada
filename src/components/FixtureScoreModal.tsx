import React, { useMemo, useState } from 'react';
import { getReadableClubColor } from '../game/legendary';
import { getPositionShort } from '../game/rules';
import type {
  PlayerProfile,
  TournamentFixture,
  TournamentMatchGoal,
  TournamentTeam,
} from '../game/types';
import {
  AssistPassIcon,
  CheckMarkIcon,
  CloseCrossIcon,
  ClubShieldBadge,
  CountryFlagIcon,
  SoccerBallMiniIcon,
} from './GameIcons';
import { MatchTimerBar } from './MatchTimerBar';

export interface RoundSiblingMatch {
  fixture: TournamentFixture;
  homeTeam: TournamentTeam;
  awayTeam: TournamentTeam;
}

interface FixtureScoreModalProps {
  fixture: TournamentFixture;
  homeTeam: TournamentTeam;
  awayTeam: TournamentTeam;
  rosterMap: Map<string, PlayerProfile>;
  tournamentName?: string;
  totalRounds?: number;
  roundSiblings?: RoundSiblingMatch[];
  requiresWinner?: boolean;
  onSelectFixture?: (fixtureId: string) => void;
  onSave: (result: {
    homeGoals: number;
    awayGoals: number;
    goals: TournamentMatchGoal[];
    penaltyWinnerTeamId?: string;
  }) => void;
  onClose: () => void;
}

type ActivePopup =
  | {
      type: 'goals';
      side: 'home' | 'away';
      playerId: string;
    }
  | {
      type: 'assists';
      side: 'home' | 'away';
      playerId: string;
    }
  | {
      type: 'score';
      side: 'home' | 'away';
    }
  | null;

const SelectChevronsIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="m7 15 5 5 5-5" />
    <path d="m7 9 5-5 5 5" />
  </svg>
);

const QUICK_NUMBERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const SCORE_QUICK_NUMBERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

function buildInitialCounts(
  fixture: TournamentFixture,
  team: TournamentTeam,
): { goalsByPlayer: Record<string, number>; assistsByPlayer: Record<string, number> } {
  const goalsByPlayer: Record<string, number> = {};
  const assistsByPlayer: Record<string, number> = {};
  for (const pid of team.playerIds) {
    goalsByPlayer[pid] = 0;
    assistsByPlayer[pid] = 0;
  }
  for (const g of fixture.goals) {
    if (g.teamId !== team.id) continue;
    if (goalsByPlayer[g.playerId] !== undefined) {
      goalsByPlayer[g.playerId] += 1;
    }
    if (g.assistPlayerId && assistsByPlayer[g.assistPlayerId] !== undefined) {
      assistsByPlayer[g.assistPlayerId] += 1;
    }
  }
  return { goalsByPlayer, assistsByPlayer };
}

export const FixtureScoreModal: React.FC<FixtureScoreModalProps> = ({
  fixture,
  homeTeam,
  awayTeam,
  rosterMap,
  tournamentName,
  totalRounds,
  roundSiblings = [],
  requiresWinner = false,
  onSelectFixture,
  onSave,
  onClose,
}) => {
  const initialHome = useMemo(() => buildInitialCounts(fixture, homeTeam), [fixture, homeTeam]);
  const initialAway = useMemo(() => buildInitialCounts(fixture, awayTeam), [fixture, awayTeam]);

  const [formState, setFormState] = useState(() => ({
    homeScore: fixture.played ? fixture.homeGoals : 0,
    awayScore: fixture.played ? fixture.awayGoals : 0,
    penaltyWinnerTeamId: fixture.penaltyWinnerTeamId ?? '',
    homePlayerGoals: initialHome.goalsByPlayer,
    awayPlayerGoals: initialAway.goalsByPlayer,
    homePlayerAssists: initialHome.assistsByPlayer,
    awayPlayerAssists: initialAway.assistsByPlayer,
  }));

  const [activePopup, setActivePopup] = useState<ActivePopup>(null);

  const {
    homeScore,
    awayScore,
    penaltyWinnerTeamId,
    homePlayerGoals,
    awayPlayerGoals,
    homePlayerAssists,
    awayPlayerAssists,
  } = formState;

  const setScoreValue = (side: 'home' | 'away', nextValue: number) => {
    const clamped = Math.max(0, Math.min(30, nextValue));
    setFormState((prev) => ({
      ...prev,
      [side === 'home' ? 'homeScore' : 'awayScore']: clamped,
    }));
  };

  const setPenaltyWinner = (teamId: string) =>
    setFormState((prev) => ({ ...prev, penaltyWinnerTeamId: teamId }));

  const homeColor = getReadableClubColor(homeTeam.color, homeTeam.trimColor);
  const awayColor = getReadableClubColor(awayTeam.color, awayTeam.trimColor);

  const sumValues = (rec: Record<string, number>) =>
    Object.values(rec).reduce((sum, v) => sum + v, 0);

  const setPlayerGoalsExact = (side: 'home' | 'away', playerId: string, value: number) => {
    setFormState((prev) => {
      const goalsKey = side === 'home' ? 'homePlayerGoals' : 'awayPlayerGoals';
      const scoreKey = side === 'home' ? 'homeScore' : 'awayScore';
      const prevGoals = prev[goalsKey];
      const prevTotal = sumValues(prevGoals);
      const nextVal = Math.max(0, Math.min(20, value));
      const nextMap = { ...prevGoals, [playerId]: nextVal };
      const totalAssigned = sumValues(nextMap);
      let nextScore = prev[scoreKey];
      if (totalAssigned > nextScore) {
        nextScore = totalAssigned;
      } else if (totalAssigned < nextScore && nextScore === prevTotal) {
        nextScore = totalAssigned;
      }
      return {
        ...prev,
        [goalsKey]: nextMap,
        [scoreKey]: nextScore,
      };
    });
  };

  const setPlayerAssistsExact = (side: 'home' | 'away', playerId: string, value: number) => {
    setFormState((prev) => {
      const assistsKey = side === 'home' ? 'homePlayerAssists' : 'awayPlayerAssists';
      const prevAssists = prev[assistsKey];
      return {
        ...prev,
        [assistsKey]: {
          ...prevAssists,
          [playerId]: Math.max(0, Math.min(20, value)),
        },
      };
    });
  };

  const mustPickWinner = requiresWinner || Boolean(fixture.isFinal);
  const needsPenaltyPick = mustPickWinner && homeScore === awayScore;
  const isInvalidDraw = needsPenaltyPick && !penaltyWinnerTeamId;

  const handleSave = () => {
    if (isInvalidDraw) return;

    const buildTeamGoalEvents = (
      team: TournamentTeam,
      totalGoals: number,
      goalsMap: Record<string, number>,
      assistsMap: Record<string, number>,
    ): TournamentMatchGoal[] => {
      const events: TournamentMatchGoal[] = [];
      const assistPool: string[] = [];
      for (const pid of team.playerIds) {
        const count = assistsMap[pid] ?? 0;
        for (let i = 0; i < count; i++) assistPool.push(pid);
      }

      for (const pid of team.playerIds) {
        const count = goalsMap[pid] ?? 0;
        for (let i = 0; i < count; i++) {
          const assistIdx = assistPool.findIndex((aid) => aid !== pid);
          const assistPlayerId =
            assistIdx >= 0 ? assistPool.splice(assistIdx, 1)[0] : undefined;
          events.push({ playerId: pid, assistPlayerId, teamId: team.id });
        }
      }

      const missing = Math.max(0, totalGoals - events.length);
      if (missing > 0 && team.playerIds.length > 0) {
        for (let i = 0; i < missing; i++) {
          const pid = team.playerIds[i % team.playerIds.length];
          const assistIdx = assistPool.findIndex((aid) => aid !== pid);
          const assistPlayerId =
            assistIdx >= 0 ? assistPool.splice(assistIdx, 1)[0] : undefined;
          events.push({ playerId: pid, assistPlayerId, teamId: team.id });
        }
      }

      return events.slice(0, totalGoals);
    };

    const goals: TournamentMatchGoal[] = [
      ...buildTeamGoalEvents(homeTeam, homeScore, homePlayerGoals, homePlayerAssists),
      ...buildTeamGoalEvents(awayTeam, awayScore, awayPlayerGoals, awayPlayerAssists),
    ];

    onSave({
      homeGoals: homeScore,
      awayGoals: awayScore,
      goals,
      penaltyWinnerTeamId: needsPenaltyPick ? penaltyWinnerTeamId : undefined,
    });
  };

  const modalEyebrow = fixture.isFinal
    ? `GRANDE FINAL · ${(tournamentName || 'ARENA BN').toUpperCase()}`
    : fixture.stageLabel
      ? `${fixture.stageLabel.toUpperCase()} · ${(tournamentName || 'ARENA BN').toUpperCase()}`
      : `PARTIDA DA RODADA · ${(tournamentName || 'ARENA BN').toUpperCase()}`;

  const roundSubtitle = fixture.isFinal
    ? 'Decisão do Campeonato'
    : fixture.stageLabel
      ? `Fase Eliminatória · Rodada ${fixture.round}`
      : totalRounds && totalRounds > 1
        ? `Rodada ${fixture.round} de ${totalRounds}`
        : `Rodada ${fixture.round}`;

  const renderSquadScorers = (
    side: 'home' | 'away',
    team: TournamentTeam,
    teamColor: string,
    teamScore: number,
    goalsMap: Record<string, number>,
    assistsMap: Record<string, number>,
  ) => {
    const assignedGoals = sumValues(goalsMap);
    const hasAssists = team.playerIds.length > 1;
    const isSynced = teamScore > 0 && assignedGoals === teamScore;

    return (
      <div className="flex flex-col gap-2.5 rounded-2xl border border-white/[0.08] bg-[#10151B] p-3.5 sm:p-4">
        {/* Club Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <ClubShieldBadge
              shortName={team.shortName}
              clubName={team.name}
              color={team.color}
              size="xs"
            />
            <span
              className="truncate font-display text-sm font-bold tracking-tight uppercase sm:text-base"
              style={{ color: teamColor }}
            >
              {team.name}
            </span>
          </div>

          <span
            className={`shrink-0 rounded-lg px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase ${
              isSynced
                ? 'bg-[#0A2518] text-[#1CE86B]'
                : teamScore > 0
                  ? 'bg-[#221A0B] text-[#FCD34D]'
                  : 'bg-white/[0.05] text-[#7D8C84]'
            }`}
          >
            {teamScore === 0
              ? '0 gols'
              : isSynced
                ? `✓ ${assignedGoals} ${assignedGoals === 1 ? 'gol' : 'gols'}`
                : `${assignedGoals}/${teamScore} gols`}
          </span>
        </div>

        {/* Clean Player Cards with Capsule Dropdown Triggers (Gols & Ass) */}
        <div className="flex flex-col gap-2.5">
          {team.playerIds.map((pid) => {
            const player = rosterMap.get(pid);
            if (!player) return null;
            const gCount = goalsMap[pid] ?? 0;
            const aCount = assistsMap[pid] ?? 0;
            const posShort = getPositionShort(player.position);

            return (
              <div
                key={pid}
                className="flex flex-col gap-2.5 rounded-2xl border border-white/[0.08] bg-[#121722] px-3.5 py-3"
              >
                {/* Player Name & Position */}
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CountryFlagIcon code={player.nationality} size="sm" />
                    <span className="truncate font-display text-sm font-bold leading-tight text-[#F4F6F9] sm:text-[15px]">
                      {player.name}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono-num text-[10px] font-bold tracking-[0.08em] text-[#7A8494] uppercase">
                    {posShort}
                  </span>
                </div>

                {/* Sleek Dropdown-Style Pill Triggers (1 for Gols, 1 for Assistências) */}
                <div className={`grid gap-2.5 ${hasAssists ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  <button
                    type="button"
                    data-testid={`player-goals-btn-${pid}`}
                    aria-label={`Escolher gols de ${player.name}`}
                    onClick={() =>
                      setActivePopup({
                        type: 'goals',
                        side,
                        playerId: pid,
                      })
                    }
                    className={`flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-2 rounded-full border px-4 text-left transition-all active:scale-[0.98] ${
                      gCount > 0
                        ? 'border-[#1CE86B]/55 bg-[#0A2215] text-[#1CE86B]'
                        : 'border-[#2B354B] bg-[#090D17] text-[#D8E0EB] hover:border-white/35 hover:bg-[#0E1422]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate text-[13px] font-semibold sm:text-sm">
                      <span className={gCount > 0 ? 'text-[#86EFAC]' : 'text-[#9BA6B8]'}>
                        Gols:
                      </span>
                      <span
                        data-testid={`scorer-goals-${pid}`}
                        className={`font-mono-num text-[15px] font-extrabold ${
                          gCount > 0 ? 'text-[#1CE86B]' : 'text-white'
                        }`}
                      >
                        {gCount}
                      </span>
                    </span>
                    <SelectChevronsIcon
                      className={`h-4 w-4 shrink-0 ${
                        gCount > 0 ? 'text-[#1CE86B]' : 'text-[#CBD5E1]'
                      }`}
                    />
                  </button>

                  {hasAssists && (
                    <button
                      type="button"
                      data-testid={`player-assists-btn-${pid}`}
                      aria-label={`Escolher assistências de ${player.name}`}
                      onClick={() =>
                        setActivePopup({
                          type: 'assists',
                          side,
                          playerId: pid,
                        })
                      }
                      className={`flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-2 rounded-full border px-4 text-left transition-all active:scale-[0.98] ${
                        aCount > 0
                          ? 'border-[#38BDF8]/55 bg-[#0A1E2D] text-[#7DD3FC]'
                          : 'border-[#2B354B] bg-[#090D17] text-[#D8E0EB] hover:border-white/35 hover:bg-[#0E1422]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate text-[13px] font-semibold sm:text-sm">
                        <span className={aCount > 0 ? 'text-[#7DD3FC]' : 'text-[#9BA6B8]'}>
                          Ass:
                        </span>
                        <span
                          data-testid={`scorer-assists-${pid}`}
                          className={`font-mono-num text-[15px] font-extrabold ${
                            aCount > 0 ? 'text-[#7DD3FC]' : 'text-white'
                          }`}
                        >
                          {aCount}
                        </span>
                      </span>
                      <SelectChevronsIcon
                        className={`h-4 w-4 shrink-0 ${
                          aCount > 0 ? 'text-[#7DD3FC]' : 'text-[#CBD5E1]'
                        }`}
                      />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // Resolve active popup details
  const isPlayerMetricPopup = activePopup?.type === 'goals' || activePopup?.type === 'assists';
  const popupPlayer = isPlayerMetricPopup ? rosterMap.get(activePopup.playerId) ?? null : null;
  const popupTeam =
    activePopup?.side === 'home'
      ? homeTeam
      : activePopup?.side === 'away'
        ? awayTeam
        : null;
  const popupTeamColor =
    activePopup?.side === 'home' ? homeColor : awayColor;
  const popupPlayerGoals =
    activePopup?.type === 'goals'
      ? (activePopup.side === 'home' ? homePlayerGoals : awayPlayerGoals)[activePopup.playerId] ?? 0
      : 0;
  const popupPlayerAssists =
    activePopup?.type === 'assists'
      ? (activePopup.side === 'home' ? homePlayerAssists : awayPlayerAssists)[activePopup.playerId] ??
        0
      : 0;

  return (
    <div
      data-testid="fixture-score-modal"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#06080B]/88 p-0 backdrop-blur-md sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Placar da Partida"
    >
      <div className="stadium-shell animate-sheet-up relative flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-[#1CE86B]/22 sm:max-h-[92dvh] sm:rounded-3xl">
        {/* Scrollable Body */}
        <div className="street-scroll flex-1 overflow-y-auto p-3.5 sm:p-5">
          {/* Broadcast Stadium Pitch Hero Card (Inspired by Arena Pitch Layout) */}
          <div className="relative overflow-hidden rounded-2xl border border-[#1CE86B]/22 bg-[#0B1210] px-4 py-4 shadow-[inset_0_1px_0_rgba(28,232,107,0.12)] sm:px-6 sm:py-5">
            {/* Perfect Geometric Stadium Pitch Markings */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {/* Vertical Halfway Line */}
              <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[#1CE86B]/[0.15]" />
              {/* Perfect Center Circle */}
              <div className="absolute left-1/2 top-[48%] h-36 w-36 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#1CE86B]/[0.16] sm:h-44 sm:w-44" />
              {/* Left Penalty Box */}
              <div className="absolute left-0 top-[48%] h-32 w-7 -translate-y-1/2 border-y border-r border-[#1CE86B]/[0.12] sm:h-36 sm:w-9" />
              {/* Right Penalty Box */}
              <div className="absolute right-0 top-[48%] h-32 w-7 -translate-y-1/2 border-y border-l border-[#1CE86B]/[0.12] sm:h-36 sm:w-9" />
            </div>

            {/* Top Bar inside Pitch Card */}
            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate font-mono-num text-[10.5px] font-bold tracking-[0.14em] text-[#1CE86B] uppercase sm:text-[11px]">
                  {modalEyebrow}
                </div>
                <div className="mt-1 text-xs font-medium text-[#9AA4B2] sm:text-sm">
                  {roundSubtitle}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-[#0E1614]/90 text-[#C6CFD9] transition-colors hover:border-white/25 hover:text-white"
              >
                <CloseCrossIcon className="h-4 w-4" />
              </button>
            </div>

            {/* Center Matchup: Big Official Crests + Glowing VS Circle + Tap-to-Pick Scores */}
            <div className="relative z-10 mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:mt-5 sm:gap-5">
              {/* Home Club */}
              <div className="flex flex-col items-center gap-2 text-center min-w-0">
                <ClubShieldBadge
                  shortName={homeTeam.shortName}
                  clubName={homeTeam.name}
                  color={homeTeam.color}
                  size="lg"
                />
                <span
                  className="max-w-full truncate font-display text-[15px] font-extrabold tracking-tight uppercase sm:text-xl"
                  style={{ color: homeColor }}
                >
                  {homeTeam.name}
                </span>

                {/* Big Interactive Score Control */}
                <div className="mt-1 flex items-center gap-1 sm:gap-2">
                  <button
                    type="button"
                    data-testid="home-score-dec"
                    aria-label={`Diminuir placar de ${homeTeam.name}`}
                    onClick={() => setScoreValue('home', homeScore - 1)}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-[#121A18] font-mono-num text-lg text-[#C6CFD9] transition-colors hover:border-white/25 hover:text-white sm:h-11 sm:w-11"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    data-testid="home-score-picker-btn"
                    aria-label={`Escolher placar de ${homeTeam.name}`}
                    onClick={() => setActivePopup({ type: 'score', side: 'home' })}
                    className="flex h-11 min-w-[48px] cursor-pointer flex-col items-center justify-center rounded-xl border border-[#1CE86B]/35 bg-[#091812] px-2 transition-all hover:border-[#1CE86B]/80 hover:bg-[#0D231A] active:scale-[0.97] sm:h-14 sm:min-w-[64px] sm:px-2.5"
                  >
                    <span
                      data-testid="home-score-value"
                      className="font-mono-num text-2xl font-extrabold leading-none text-white sm:text-3xl"
                    >
                      {homeScore}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="home-score-inc"
                    aria-label={`Aumentar placar de ${homeTeam.name}`}
                    onClick={() => setScoreValue('home', homeScore + 1)}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#1CE86B]/40 bg-[#0A2518] font-mono-num text-lg font-bold text-[#1CE86B] transition-colors hover:bg-[#1CE86B] hover:text-[#06130B] sm:h-11 sm:w-11"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Center Glowing VS Circle */}
              <div className="flex flex-col items-center justify-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#1CE86B]/35 bg-[#08150F] font-mono-num text-[11px] font-extrabold tracking-[0.08em] text-[#1CE86B] shadow-[0_0_24px_rgba(28,232,107,0.18)] sm:h-12 sm:w-12 sm:text-sm">
                  VS
                </div>
              </div>

              {/* Away Club */}
              <div className="flex flex-col items-center gap-2 text-center min-w-0">
                <ClubShieldBadge
                  shortName={awayTeam.shortName}
                  clubName={awayTeam.name}
                  color={awayTeam.color}
                  size="lg"
                />
                <span
                  className="max-w-full truncate font-display text-[15px] font-extrabold tracking-tight uppercase sm:text-xl"
                  style={{ color: awayColor }}
                >
                  {awayTeam.name}
                </span>

                {/* Big Interactive Score Control */}
                <div className="mt-1 flex items-center gap-1 sm:gap-2">
                  <button
                    type="button"
                    data-testid="away-score-dec"
                    aria-label={`Diminuir placar de ${awayTeam.name}`}
                    onClick={() => setScoreValue('away', awayScore - 1)}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-[#121A18] font-mono-num text-lg text-[#C6CFD9] transition-colors hover:border-white/25 hover:text-white sm:h-11 sm:w-11"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    data-testid="away-score-picker-btn"
                    aria-label={`Escolher placar de ${awayTeam.name}`}
                    onClick={() => setActivePopup({ type: 'score', side: 'away' })}
                    className="flex h-11 min-w-[48px] cursor-pointer flex-col items-center justify-center rounded-xl border border-[#1CE86B]/35 bg-[#091812] px-2 transition-all hover:border-[#1CE86B]/80 hover:bg-[#0D231A] active:scale-[0.97] sm:h-14 sm:min-w-[64px] sm:px-2.5"
                  >
                    <span
                      data-testid="away-score-value"
                      className="font-mono-num text-2xl font-extrabold leading-none text-white sm:text-3xl"
                    >
                      {awayScore}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="away-score-inc"
                    aria-label={`Aumentar placar de ${awayTeam.name}`}
                    onClick={() => setScoreValue('away', awayScore + 1)}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#1CE86B]/40 bg-[#0A2518] font-mono-num text-lg font-bold text-[#1CE86B] transition-colors hover:bg-[#1CE86B] hover:text-[#06130B] sm:h-11 sm:w-11"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* "Também na Rodada" — Matching Reference Card */}
            {roundSiblings.length > 0 && (
              <div
                data-testid="also-in-round-section"
                className="relative z-10 mt-5 border-t border-[#1CE86B]/14 pt-3.5"
              >
                <div className="mb-2 font-mono-num text-[10px] font-bold tracking-[0.14em] text-[#7F9489] uppercase">
                  Também na Rodada
                </div>
                <div className="flex flex-col gap-1.5">
                  {roundSiblings.map((sib) => {
                    const sibHomeColor = getReadableClubColor(
                      sib.homeTeam.color,
                      sib.homeTeam.trimColor,
                    );
                    const sibAwayColor = getReadableClubColor(
                      sib.awayTeam.color,
                      sib.awayTeam.trimColor,
                    );
                    const canSwitch = Boolean(onSelectFixture);
                    return (
                      <button
                        key={sib.fixture.id}
                        type="button"
                        disabled={!canSwitch}
                        onClick={() => onSelectFixture?.(sib.fixture.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors ${
                          canSwitch
                            ? 'cursor-pointer hover:bg-[#1CE86B]/[0.07]'
                            : 'cursor-default'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <ClubShieldBadge
                            shortName={sib.homeTeam.shortName}
                            clubName={sib.homeTeam.name}
                            color={sib.homeTeam.color}
                            size="xs"
                          />
                          <span
                            className="truncate text-xs font-semibold sm:text-[13px]"
                            style={{ color: sibHomeColor }}
                          >
                            {sib.homeTeam.name}
                          </span>
                          <span className="shrink-0 font-mono-num text-[11px] font-bold text-[#6E8077]">
                            {sib.fixture.played
                              ? `${sib.fixture.homeGoals} × ${sib.fixture.awayGoals}`
                              : '×'}
                          </span>
                          <span
                            className="truncate text-xs font-semibold sm:text-[13px]"
                            style={{ color: sibAwayColor }}
                          >
                            {sib.awayTeam.name}
                          </span>
                          <ClubShieldBadge
                            shortName={sib.awayTeam.shortName}
                            clubName={sib.awayTeam.name}
                            color={sib.awayTeam.color}
                            size="xs"
                          />
                        </div>
                        {sib.fixture.played && (
                          <span className="shrink-0 rounded-md bg-[#0A2518] px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#1CE86B]">
                            OK
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Embedded Match Referee Timer + +1m Stoppage Time + Offline Whistle */}
          <MatchTimerBar />

          {/* Penalty Shootout Winner Selector for Knockout / Final Draws */}
          {needsPenaltyPick && (
            <div
              data-testid="penalty-winner-picker"
              className="mt-3.5 rounded-2xl border border-[#FACC15]/35 bg-[#1B1910] p-3.5"
            >
              <div className="mb-2.5 text-center font-display text-xs font-bold tracking-[0.06em] text-[#FDE047] uppercase">
                Vencedor nos Pênaltis
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="penalty-winner-home"
                  onClick={() => setPenaltyWinner(homeTeam.id)}
                  className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors ${
                    penaltyWinnerTeamId === homeTeam.id
                      ? 'border-[#1CE86B] bg-[#0A2518] text-[#1CE86B]'
                      : 'border-white/[0.1] bg-[#13171F] text-[#C6CFD9] hover:border-white/25'
                  }`}
                >
                  <ClubShieldBadge
                    shortName={homeTeam.shortName}
                    clubName={homeTeam.name}
                    color={homeTeam.color}
                    size="xs"
                  />
                  <span className="truncate">{homeTeam.name}</span>
                </button>
                <button
                  type="button"
                  data-testid="penalty-winner-away"
                  onClick={() => setPenaltyWinner(awayTeam.id)}
                  className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors ${
                    penaltyWinnerTeamId === awayTeam.id
                      ? 'border-[#1CE86B] bg-[#0A2518] text-[#1CE86B]'
                      : 'border-white/[0.1] bg-[#13171F] text-[#C6CFD9] hover:border-white/25'
                  }`}
                >
                  <ClubShieldBadge
                    shortName={awayTeam.shortName}
                    clubName={awayTeam.name}
                    color={awayTeam.color}
                    size="xs"
                  />
                  <span className="truncate">{awayTeam.name}</span>
                </button>
              </div>
            </div>
          )}

          {/* Spacious Goals & Assists Section */}
          <div className="mt-4">
            <div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
              <h3 className="font-display text-sm font-bold tracking-wide text-[#F4F6F9] uppercase">
                Gols & Assistências
              </h3>
              <span className="font-mono-num text-[10.5px] text-[#7A8494]">
                Toque para escolher o número
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {renderSquadScorers(
                'home',
                homeTeam,
                homeColor,
                homeScore,
                homePlayerGoals,
                homePlayerAssists,
              )}
              {renderSquadScorers(
                'away',
                awayTeam,
                awayColor,
                awayScore,
                awayPlayerGoals,
                awayPlayerAssists,
              )}
            </div>
          </div>
        </div>

        {/* Sticky Footer CTA */}
        <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] bg-[#0D1015] px-4 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:justify-end sm:px-5 sm:py-4">
          <button
            type="button"
            onClick={onClose}
            className="btn-carbon min-h-[50px] flex-1 cursor-pointer rounded-xl px-5 text-sm font-semibold sm:flex-none"
          >
            Cancelar
          </button>
          <button
            type="button"
            data-testid="save-fixture-score-btn"
            disabled={isInvalidDraw}
            onClick={handleSave}
            className={`flex min-h-[50px] flex-[1.6] cursor-pointer items-center justify-center gap-2 rounded-xl px-6 font-display text-[15px] font-extrabold tracking-[0.04em] uppercase sm:flex-none ${
              isInvalidDraw
                ? 'cursor-not-allowed bg-[#1A2029] text-[#5B6961]'
                : 'btn-emerald'
            }`}
          >
            <CheckMarkIcon className="h-4 w-4" />
            Salvar Placar
          </button>
        </div>

        {/* Clean Dedicated Pop-Up (Score, Goals-only, or Assists-only) */}
        {activePopup && popupTeam && (
          <div
            data-testid="stat-picker-popup"
            data-popup-kind={activePopup.type}
            onClick={() => setActivePopup(null)}
            className="absolute inset-0 z-30 flex items-end justify-center bg-[#05070A]/80 p-3 backdrop-blur-sm sm:items-center sm:p-5"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-sheet-up flex max-h-[88dvh] w-full max-w-sm flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0D121E] shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
            >
              {/* Pop-up Header */}
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] bg-[#090D16] px-4 py-3.5 sm:px-5">
                {activePopup.type === 'goals' && popupPlayer ? (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#1CE86B]/35 bg-[#0A2215] text-[#1CE86B]">
                      <SoccerBallMiniIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono-num text-[10px] font-bold tracking-[0.12em] text-[#1CE86B] uppercase">
                        Gols na partida
                      </div>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="truncate font-display text-base font-extrabold leading-tight text-white">
                          {popupPlayer.name}
                        </span>
                        <span className="text-[#5C6675]">·</span>
                        <span
                          className="truncate text-xs font-semibold"
                          style={{ color: popupTeamColor }}
                        >
                          {popupTeam.name}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : activePopup.type === 'assists' && popupPlayer ? (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#38BDF8]/35 bg-[#0A1E2D] text-[#7DD3FC]">
                      <AssistPassIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono-num text-[10px] font-bold tracking-[0.12em] text-[#7DD3FC] uppercase">
                        Assistências na partida
                      </div>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="truncate font-display text-base font-extrabold leading-tight text-white">
                          {popupPlayer.name}
                        </span>
                        <span className="text-[#5C6675]">·</span>
                        <span
                          className="truncate text-xs font-semibold"
                          style={{ color: popupTeamColor }}
                        >
                          {popupTeam.name}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ClubShieldBadge
                      shortName={popupTeam.shortName}
                      clubName={popupTeam.name}
                      color={popupTeam.color}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="font-mono-num text-[10px] font-bold tracking-[0.12em] text-[#1CE86B] uppercase">
                        Placar da Partida
                      </div>
                      <div
                        className="truncate font-display text-lg font-extrabold leading-tight uppercase"
                        style={{ color: popupTeamColor }}
                      >
                        {popupTeam.name}
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  aria-label="Fechar seletor"
                  onClick={() => setActivePopup(null)}
                  className="btn-carbon flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl"
                >
                  <CloseCrossIcon className="h-4 w-4" />
                </button>
              </div>

              {/* Pop-up Body */}
              <div className="street-scroll flex-1 overflow-y-auto p-4 sm:p-5">
                {activePopup.type === 'score' && (
                  <div className="flex flex-col gap-3.5">
                    <div className="grid grid-cols-4 gap-2">
                      {SCORE_QUICK_NUMBERS.map((num) => {
                        const currentScore =
                          activePopup.side === 'home' ? homeScore : awayScore;
                        const selected = currentScore === num;
                        return (
                          <button
                            key={num}
                            type="button"
                            data-testid={`popup-score-${num}`}
                            onClick={() => {
                              setScoreValue(activePopup.side, num);
                              setActivePopup(null);
                            }}
                            className={`flex h-13 cursor-pointer items-center justify-center rounded-2xl border font-mono-num text-xl font-extrabold transition-all active:scale-95 ${
                              selected
                                ? 'border-[#1CE86B] bg-[#1CE86B] text-[#06130B] shadow-[0_0_20px_rgba(28,232,107,0.35)]'
                                : 'border-white/[0.1] bg-[#181F2A] text-white hover:border-[#1CE86B]/55 hover:bg-[#10251A]'
                            }`}
                          >
                            {num}
                          </button>
                        );
                      })}
                    </div>

                    {/* Fine Stepper for scores > 11 */}
                    <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#0C1016] px-3.5 py-2.5">
                      <span className="text-xs font-medium text-[#8F99A8]">Outro placar</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setScoreValue(
                              activePopup.side,
                              (activePopup.side === 'home' ? homeScore : awayScore) - 1,
                            )
                          }
                          className="btn-carbon flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg font-mono-num text-base"
                        >
                          −
                        </button>
                        <span className="w-8 text-center font-mono-num text-base font-bold text-white">
                          {activePopup.side === 'home' ? homeScore : awayScore}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setScoreValue(
                              activePopup.side,
                              (activePopup.side === 'home' ? homeScore : awayScore) + 1,
                            )
                          }
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#1CE86B]/45 bg-[#0A2518] font-mono-num text-base font-bold text-[#1CE86B]"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {activePopup.type === 'goals' && (
                  <div className="flex flex-col gap-3.5">
                    <div className="grid grid-cols-5 gap-2">
                      {QUICK_NUMBERS.map((num) => {
                        const selected = popupPlayerGoals === num;
                        return (
                          <button
                            key={num}
                            type="button"
                            data-testid={`popup-goals-${num}`}
                            onClick={() => {
                              setPlayerGoalsExact(activePopup.side, activePopup.playerId, num);
                              setActivePopup(null);
                            }}
                            className={`flex h-12 cursor-pointer items-center justify-center rounded-xl border font-mono-num text-lg font-extrabold transition-all active:scale-95 ${
                              selected
                                ? 'border-[#1CE86B] bg-[#1CE86B] text-[#06130B] shadow-[0_0_16px_rgba(28,232,107,0.35)]'
                                : 'border-white/[0.1] bg-[#151C29] text-white hover:border-[#1CE86B]/55 hover:bg-[#0D2318]'
                            }`}
                          >
                            {num}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="font-mono-num text-xs text-[#8F99A8]">
                        Atual: <strong className="text-[#1CE86B]">{popupPlayerGoals}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPlayerGoalsExact(
                            activePopup.side,
                            activePopup.playerId,
                            popupPlayerGoals + 1,
                          );
                          setActivePopup(null);
                        }}
                        className="cursor-pointer rounded-full border border-[#1CE86B]/35 bg-[#0A2217] px-3.5 py-1.5 font-mono-num text-xs font-bold text-[#1CE86B] transition-colors hover:bg-[#1CE86B] hover:text-[#06130B]"
                      >
                        +1 Gol ({popupPlayerGoals + 1})
                      </button>
                    </div>
                  </div>
                )}

                {activePopup.type === 'assists' && (
                  <div className="flex flex-col gap-3.5">
                    <div className="grid grid-cols-5 gap-2">
                      {QUICK_NUMBERS.map((num) => {
                        const selected = popupPlayerAssists === num;
                        return (
                          <button
                            key={num}
                            type="button"
                            data-testid={`popup-assists-${num}`}
                            onClick={() => {
                              setPlayerAssistsExact(activePopup.side, activePopup.playerId, num);
                              setActivePopup(null);
                            }}
                            className={`flex h-12 cursor-pointer items-center justify-center rounded-xl border font-mono-num text-lg font-extrabold transition-all active:scale-95 ${
                              selected
                                ? 'border-[#38BDF8] bg-[#38BDF8] text-[#05131E] shadow-[0_0_16px_rgba(56,189,248,0.35)]'
                                : 'border-white/[0.1] bg-[#151C29] text-white hover:border-[#38BDF8]/55 hover:bg-[#0D2130]'
                            }`}
                          >
                            {num}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="font-mono-num text-xs text-[#8F99A8]">
                        Atual: <strong className="text-[#7DD3FC]">{popupPlayerAssists}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPlayerAssistsExact(
                            activePopup.side,
                            activePopup.playerId,
                            popupPlayerAssists + 1,
                          );
                          setActivePopup(null);
                        }}
                        className="cursor-pointer rounded-full border border-[#38BDF8]/35 bg-[#0D202E] px-3.5 py-1.5 font-mono-num text-xs font-bold text-[#7DD3FC] transition-colors hover:bg-[#38BDF8] hover:text-[#05131E]"
                      >
                        +1 Ass ({popupPlayerAssists + 1})
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
