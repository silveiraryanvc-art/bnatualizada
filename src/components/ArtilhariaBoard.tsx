import React, { useMemo, useState } from 'react';
import type {
  PlayerProfile,
  TournamentPlayerLeaderboardRow,
  TournamentState,
} from '../game/types';
import {
  CloseCrossIcon,
  ClubShieldBadge,
  CountryFlagIcon,
  SoccerBallMiniIcon,
} from './GameIcons';

interface ArtilhariaBoardProps {
  tournament: TournamentState;
  rows: TournamentPlayerLeaderboardRow[];
  rosterMap: Map<string, PlayerProfile>;
  onOpenFixtureEditor: (fixtureId: string) => void;
}

type BoardMetric = 'goals' | 'assists';

export const ArtilhariaBoard: React.FC<ArtilhariaBoardProps> = ({
  tournament,
  rows,
  rosterMap,
  onOpenFixtureEditor,
}) => {
  const [metric, setMetric] = useState<BoardMetric>('goals');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  const sortedRows = useMemo(() => {
    return [...rows].sort((a, b) => {
      if (metric === 'goals') {
        return (
          b.goals - a.goals ||
          b.assists - a.assists ||
          a.playerName.localeCompare(b.playerName)
        );
      }
      return (
        b.assists - a.assists ||
        b.goals - a.goals ||
        a.playerName.localeCompare(b.playerName)
      );
    });
  }, [rows, metric]);

  // Tied positive values omit repeating the rank number (Brazilian broadcast style)
  const displayRanks = useMemo(() => {
    const ranks: Array<number | null> = [];
    let currentRank = 0;
    for (let i = 0; i < sortedRows.length; i++) {
      const val = metric === 'goals' ? sortedRows[i].goals : sortedRows[i].assists;
      const prevVal =
        i > 0 ? (metric === 'goals' ? sortedRows[i - 1].goals : sortedRows[i - 1].assists) : -1;
      if (i === 0 || val !== prevVal || val === 0) {
        currentRank = i + 1;
        ranks.push(currentRank);
      } else {
        ranks.push(null);
      }
    }
    return ranks;
  }, [sortedRows, metric]);

  return (
    <div data-testid="artilharia-board" className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      {/* Centered Metric Switcher (Gols | Assistências) */}
      <div className="flex justify-center">
        <div className="inline-flex items-center gap-1 rounded-2xl border border-white/[0.08] bg-[#10141B] p-1">
          <button
            type="button"
            data-testid="artilharia-metric-goals"
            onClick={() => setMetric('goals')}
            className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-5 text-sm font-bold transition-colors whitespace-nowrap sm:px-6 ${
              metric === 'goals'
                ? 'bg-[#D9F928] text-[#090B0E]'
                : 'text-[#9AA4B2] hover:text-white'
            }`}
          >
            <SoccerBallMiniIcon className="h-4 w-4" />
            Gols
          </button>
          <button
            type="button"
            data-testid="artilharia-metric-assists"
            onClick={() => setMetric('assists')}
            className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors whitespace-nowrap sm:px-6 ${
              metric === 'assists'
                ? 'bg-[#D9F928] font-bold text-[#090B0E]'
                : 'text-[#9AA4B2] hover:text-white'
            }`}
          >
            Assistências
          </button>
        </div>
      </div>

      {/* Broadcast Poster Card */}
      <div
        className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#10141B] px-4 py-6 sm:px-7 sm:py-8"
        style={{
          backgroundImage:
            'radial-gradient(circle at 82% 8%, rgba(217, 249, 40, 0.08) 0%, rgba(16, 20, 27, 0) 48%)',
        }}
      >
        {/* Centered Stacked Poster Heading */}
        <div className="mb-5 text-center sm:mb-6">
          <div className="font-display text-lg font-extrabold tracking-[0.04em] text-[#F2F4F7] uppercase sm:text-[22px]">
            {metric === 'goals' ? 'Artilharia do' : 'Assistências do'}
          </div>
          <h2 className="mt-0.5 font-display text-2xl font-black tracking-[0.02em] text-[#D9F928] uppercase sm:text-[32px] leading-tight">
            {tournament.name}
          </h2>
        </div>

        {/* Column Header aligned over the right yellow score tiles */}
        <div className="mb-2 flex justify-end">
          <span className="w-[62px] text-center font-display text-[11px] font-extrabold tracking-[0.08em] text-[#F2F4F7] uppercase sm:w-[72px] sm:text-xs">
            {metric === 'goals' ? 'Gols' : 'Ass'}
          </span>
        </div>

        {/* Capsule Rows + Right Volt Score Blocks */}
        <div className="flex flex-col gap-3">
          {sortedRows.map((row, idx) => {
            const rankNum = displayRanks[idx];
            const player = rosterMap.get(row.playerId);
            const value = metric === 'goals' ? row.goals : row.assists;
            const isExpanded = selectedPlayerId === row.playerId;

            const roundSummary = row.matchLogs
              .filter((l) => (metric === 'goals' ? l.goals > 0 : l.assists > 0))
              .map((l) => {
                const count = metric === 'goals' ? l.goals : l.assists;
                return count > 1 ? `R${l.round} (${count})` : `R${l.round}`;
              })
              .join(' · ');

            return (
              <div key={row.playerId} className="flex flex-col gap-2">
                <button
                  type="button"
                  data-testid={`artilharia-row-${row.playerId}`}
                  onClick={() =>
                    setSelectedPlayerId((prev) => (prev === row.playerId ? null : row.playerId))
                  }
                  className="group flex w-full cursor-pointer items-stretch gap-2.5 text-left transition-transform active:scale-[0.99] sm:gap-3"
                >
                  {/* Bordered Player Capsule */}
                  <div
                    className={`flex flex-1 min-w-0 items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2.5 transition-colors sm:px-5 sm:py-3 ${
                      isExpanded
                        ? 'border-[#D9F928]/80 bg-[#141A21]'
                        : 'border-[#DCE2EA]/80 bg-[#0D1219] group-hover:border-white group-hover:bg-[#131922]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 sm:gap-4">
                      {/* Rank */}
                      <span className="w-7 shrink-0 font-display text-lg font-black text-[#D9F928] sm:w-8 sm:text-xl">
                        {rankNum !== null ? `${rankNum}.` : ''}
                      </span>

                      {/* Name + Flag + Club */}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-display text-[15px] font-extrabold tracking-[0.02em] text-[#F2F4F7] uppercase leading-tight sm:text-lg">
                            {row.playerName}
                          </span>
                          <CountryFlagIcon code={player?.nationality ?? 'BR'} size="xs" />
                        </div>
                        <div className="mt-0.5 truncate text-xs text-[#8B95A5] sm:text-[13px]">
                          <span>{row.teamFullName}</span>
                          {roundSummary && (
                            <span className="font-mono-num text-[#B6C0CE]"> · {roundSummary}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Club Crest */}
                    <div className="shrink-0">
                      <ClubShieldBadge
                        shortName={row.teamName}
                        clubName={row.teamFullName}
                        color={row.teamColor}
                        size="md"
                      />
                    </div>
                  </div>

                  {/* Bold Volt Score Block */}
                  <div className="flex w-[62px] shrink-0 items-center justify-center rounded-2xl bg-[#D9F928] font-mono-num text-[26px] font-black leading-none text-[#090B0E] sm:w-[72px] sm:text-[30px]">
                    {value}
                  </div>
                </button>

                {/* Expandable Match Log Drawer */}
                {isExpanded && (
                  <div
                    data-testid={`artilharia-detail-${row.playerId}`}
                    className="rounded-2xl border border-white/[0.08] bg-[#0B0F15] px-4 py-3 sm:px-5"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#8B95A5]">
                        Histórico de {row.playerName}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedPlayerId(null)}
                        aria-label="Fechar"
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#7F8A9A] transition-colors hover:bg-white/[0.06] hover:text-white"
                      >
                        <CloseCrossIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {row.matchLogs.length === 0 ? (
                      <div className="py-2 text-xs text-[#647082]">Sem registros</div>
                    ) : (
                      <div className="divide-y divide-white/[0.05]">
                        {row.matchLogs.map((log) => (
                          <div
                            key={log.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="shrink-0 font-mono-num font-semibold text-[#D9F928]">
                                R{log.round}
                              </span>
                              <span className="truncate text-[#DCE2EA]">{log.matchLabel}</span>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                              {log.goals > 0 && (
                                <span className="font-mono-num font-semibold text-[#D9F928]">
                                  {log.goals} {log.goals === 1 ? 'gol' : 'gols'}
                                </span>
                              )}
                              {log.assists > 0 && (
                                <span className="font-mono-num font-medium text-[#CBD5E1]">
                                  {log.assists} ass
                                </span>
                              )}
                              {log.source === 'fixture' && log.fixtureId && (
                                <button
                                  type="button"
                                  onClick={() => onOpenFixtureEditor(log.fixtureId!)}
                                  className="cursor-pointer rounded-md border border-white/[0.12] px-2.5 py-1 text-[11px] font-semibold text-[#E2E8F0] transition-colors hover:border-white/30 hover:text-white"
                                >
                                  Editar
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
