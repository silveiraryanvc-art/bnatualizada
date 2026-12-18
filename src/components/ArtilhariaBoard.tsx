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
    <div data-testid="artilharia-board" className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {/* Metric Switcher */}
      <div className="flex items-center justify-center">
        <div className="inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#101318] p-1">
          <button
            type="button"
            data-testid="artilharia-metric-goals"
            onClick={() => setMetric('goals')}
            className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg px-5 text-[13px] font-bold transition-colors whitespace-nowrap sm:text-sm ${
              metric === 'goals'
                ? 'bg-[#D9F928] text-[#0B0D10]'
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
            className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg px-5 text-[13px] font-bold transition-colors whitespace-nowrap sm:text-sm ${
              metric === 'assists'
                ? 'bg-[#D9F928] text-[#0B0D10]'
                : 'text-[#9AA4B2] hover:text-white'
            }`}
          >
            Assistências
          </button>
        </div>
      </div>

      {/* Broadcast Artilharia Poster Frame */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#11151D] via-[#0D1016] to-[#0A0D12] p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.55)] sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#D9F928]/[0.06] blur-3xl"
        />

        {/* Two-line Championship Headline */}
        <div className="relative z-10 mb-3 text-center">
          <div className="font-display text-lg font-black tracking-[0.04em] text-white uppercase leading-none sm:text-2xl">
            {metric === 'goals' ? 'Artilharia do' : 'Garçons do'}
          </div>
          <div className="mt-1 font-display text-2xl font-black tracking-[0.02em] text-[#D9F928] uppercase leading-none sm:text-4xl">
            {tournament.name}
          </div>
        </div>

        {/* Column Header ("GOLS" / "ASS") */}
        <div className="relative z-10 mb-1.5 grid grid-cols-[1fr_58px] items-end gap-2 sm:grid-cols-[1fr_72px] sm:gap-2.5">
          <div />
          <div className="text-center font-display text-xs font-extrabold tracking-[0.08em] text-[#E6EBF2] uppercase">
            {metric === 'goals' ? 'Gols' : 'Ass'}
          </div>
        </div>

        {/* Rows List */}
        <div className="relative z-10 flex flex-col gap-2">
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
                  className="group grid w-full cursor-pointer grid-cols-[1fr_58px] items-stretch gap-2 text-left sm:grid-cols-[1fr_72px] sm:gap-2.5"
                >
                  {/* Dark Broadcast Capsule */}
                  <div
                    className={`flex min-h-[60px] items-center justify-between gap-2.5 rounded-xl border-2 px-3.5 py-2.5 transition-all sm:min-h-[66px] sm:gap-3 sm:px-4 ${
                      isExpanded
                        ? 'border-[#D9F928] bg-gradient-to-r from-[#1E242E] via-[#151A22] to-[#1F2718]'
                        : 'border-white/75 bg-gradient-to-r from-[#1A1F28] via-[#13171F] to-[#1E2430] group-hover:border-[#D9F928]/85'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 sm:gap-3.5">
                      <span className="w-7 shrink-0 font-display text-[22px] font-black leading-none text-[#D9F928] sm:w-9 sm:text-[28px]">
                        {rankNum !== null ? `${rankNum}.` : ''}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-display text-[15px] font-extrabold tracking-[0.02em] text-white uppercase leading-tight sm:text-lg">
                            {row.playerName}
                          </span>
                          <CountryFlagIcon code={player?.nationality ?? 'BR'} size="xs" />
                        </div>
                        <div className="mt-0.5 truncate font-mono-num text-xs text-[#9AA4B2]">
                          {roundSummary ? (
                            <span className="text-[#D9F928]/90">{roundSummary}</span>
                          ) : (
                            <span>{row.teamFullName}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center">
                      <ClubShieldBadge
                        shortName={row.teamName}
                        clubName={row.teamFullName}
                        color={row.teamColor}
                        size="md"
                      />
                    </div>
                  </div>

                  {/* Volt-Yellow Chunky Score Box */}
                  <div className="flex items-center justify-center rounded-xl bg-[#D9F928] font-display text-[28px] font-black tracking-tight tabular-nums leading-none text-[#0B0D10] shadow-[0_4px_16px_rgba(217,249,40,0.22)] transition-transform group-hover:scale-[1.03] sm:text-[34px]">
                    {value}
                  </div>
                </button>

                {/* Clean Per-Round / Per-Match History Drawer (no manual form clutter) */}
                {isExpanded && (
                  <div
                    data-testid={`artilharia-detail-${row.playerId}`}
                    className="rounded-xl border border-[#D9F928]/35 bg-[#0E1218] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <ClubShieldBadge
                          shortName={row.teamName}
                          clubName={row.teamFullName}
                          color={row.teamColor}
                          size="xs"
                        />
                        <span className="truncate font-display text-xs font-bold text-white uppercase sm:text-sm">
                          {row.playerName} · {row.teamFullName}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedPlayerId(null)}
                        aria-label="Fechar"
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/[0.08] bg-[#161B23] text-[#9AA4B2] hover:text-white"
                      >
                        <CloseCrossIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-2.5">
                      {row.matchLogs.length === 0 ? (
                        <div className="py-2 text-center text-xs text-[#7A8494]">
                          Sem registros
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1.5">
                          {row.matchLogs.map((log) => (
                            <div
                              key={log.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#151A22] px-3 py-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="shrink-0 rounded bg-[#D9F928]/15 px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#D9F928]">
                                  R{log.round}
                                </span>
                                <span className="truncate text-[#E4ECE7]">{log.matchLabel}</span>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {log.goals > 0 && (
                                  <span className="font-mono-num font-semibold text-[#1CE86B]">
                                    {log.goals} {log.goals === 1 ? 'gol' : 'gols'}
                                  </span>
                                )}
                                {log.assists > 0 && (
                                  <span className="font-mono-num font-semibold text-[#93C5FD]">
                                    {log.assists} ass
                                  </span>
                                )}
                                {log.source === 'fixture' && log.fixtureId && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenFixtureEditor(log.fixtureId!)}
                                    className="cursor-pointer rounded-md border border-white/[0.1] bg-[#0D1015] px-2 py-0.5 text-[10px] font-medium text-[#C6CFD9] hover:border-[#1CE86B]/50 hover:text-[#1CE86B]"
                                  >
                                    Editar jogo
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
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
