import React from 'react';
import { getReadableClubColor } from '../game/legendary';
import type { SeasonSummaryData } from '../game/tournament';
import type { PlayerProfile, TournamentTeam } from '../game/types';
import {
  ClubShieldBadge,
  CountryFlagIcon,
  ResetArcIcon,
  SoccerBallMiniIcon,
  TrophyBracketIcon,
} from './GameIcons';
import { FifaPlayerCard } from './PlayerCardShowcase';

interface SeasonSummaryViewProps {
  summary: SeasonSummaryData;
  tournamentName: string;
  teams: TournamentTeam[];
  rosterMap: Map<string, PlayerProfile>;
  onStartNewSeason: () => void;
  onNavigateTab: (tab: 'primary' | 'fixtures' | 'stats') => void;
}

const RANK_STYLES = [
  {
    ring: 'border-[#D4AF37]/30 bg-[#121316]',
    medal: 'bg-[#D4AF37] text-[#0A0C0F]',
    accentText: 'text-[#D4AF37]',
    label: '1º',
  },
  {
    ring: 'border-white/[0.1] bg-[#101318]',
    medal: 'bg-[#CBD5E1] text-[#0A0C0F]',
    accentText: 'text-[#CBD5E1]',
    label: '2º',
  },
  {
    ring: 'border-white/[0.07] bg-[#101318]',
    medal: 'bg-[#B4835A] text-[#0A0C0F]',
    accentText: 'text-[#C2926A]',
    label: '3º',
  },
] as const;

export const SeasonSummaryView: React.FC<SeasonSummaryViewProps> = ({
  summary,
  tournamentName,
  teams,
  rosterMap,
  onStartNewSeason,
  onNavigateTab,
}) => {
  const {
    champion,
    runnerUp,
    finalFixture,
    topTeams,
    topScorers,
    topAssisters,
    mvp,
    bestAttack,
    bestDefense,
    totals,
    format,
  } = summary;

  const teamById = new Map<string, TournamentTeam>();
  for (const t of teams) {
    teamById.set(t.id, t);
  }

  const championPlayers = champion
    ? champion.playerIds
        .map((id) => rosterMap.get(id))
        .filter((p): p is PlayerProfile => Boolean(p))
    : [];

  const championReadableColor = champion
    ? getReadableClubColor(champion.color, champion.trimColor)
    : '#D4AF37';

  const finalHome = finalFixture ? teamById.get(finalFixture.homeTeamId) : undefined;
  const finalAway = finalFixture ? teamById.get(finalFixture.awayTeamId) : undefined;

  const avgFormatted = totals.avgGoalsPerMatch.toFixed(1).replace('.', ',');

  return (
    <div
      data-testid="season-summary-view"
      className="flex flex-col gap-5 sm:gap-6"
    >
      {/* 1. Champion Hero */}
      {champion && (
        <section
          data-testid="summary-champion-hero"
          aria-label="Campeão da Temporada"
          className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-gradient-to-br from-[#17150E] via-[#101318] to-[#0E1116] p-5 sm:p-7"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2 font-mono-num text-[11px] font-semibold tracking-[0.12em] text-[#D4AF37] uppercase">
                <TrophyBracketIcon className="h-3.5 w-3.5 shrink-0" />
                <span>Campeão · {tournamentName}</span>
              </div>

              <div className="flex items-center gap-4">
                <ClubShieldBadge
                  shortName={champion.shortName}
                  clubName={champion.name}
                  color={champion.color}
                  size="lg"
                />
                <div className="min-w-0">
                  <h2
                    className="truncate font-display text-3xl font-extrabold tracking-tight uppercase leading-none sm:text-4xl"
                    style={{ color: championReadableColor }}
                  >
                    {champion.name}
                  </h2>

                  {finalFixture && finalFixture.played && finalHome && finalAway && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#9AA4B2] sm:text-sm">
                      <span className="font-mono-num text-[10px] font-semibold tracking-[0.08em] uppercase">
                        Final
                      </span>
                      <span className="font-semibold text-[#F2F4F7]">{finalHome.name}</span>
                      <span className="font-mono-num font-bold text-[#D4AF37]">
                        {finalFixture.homeGoals} × {finalFixture.awayGoals}
                      </span>
                      <span className="font-semibold text-[#F2F4F7]">{finalAway.name}</span>
                      {finalFixture.penaltyWinnerTeamId && (
                        <span className="font-mono-num text-[11px] text-[#D4AF37]">(Pên.)</span>
                      )}
                    </div>
                  )}

                  {runnerUp && (
                    <p className="mt-1 text-xs text-[#7F8A9A]">
                      Vice: <span className="font-medium text-[#CBD5E1]">{runnerUp.name}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            {championPlayers.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start lg:justify-end">
                {championPlayers.map((player) => (
                  <div key={player.id} className="w-[100px] shrink-0 sm:w-[110px]">
                    <FifaPlayerCard player={player} team={champion} compact />
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. Top 3 Clubs */}
      {topTeams.length > 0 && (
        <section
          data-testid="summary-top-teams"
          aria-label="Top 3 Clubes"
          className="flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold tracking-tight text-[#F2F4F7]">
              {format === 'league' ? 'Top 3 da Tabela' : 'Pódio'}
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('primary')}
              className="min-h-[34px] shrink-0 cursor-pointer rounded-lg px-2.5 text-xs font-medium text-[#9AA4B2] transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              {format === 'league' ? 'Ver tabela' : 'Ver chave'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {topTeams.map((entry, idx) => {
              const style = RANK_STYLES[idx] ?? RANK_STYLES[2];
              const readableColor = getReadableClubColor(entry.team.color, entry.team.trimColor);
              const { standing } = entry;
              return (
                <div
                  key={entry.team.id}
                  data-testid={`summary-top-team-${entry.rank}`}
                  className={`flex flex-col gap-3.5 rounded-2xl border p-4 ${style.ring}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono-num text-[11px] font-bold ${style.medal}`}
                    >
                      {style.label}
                    </span>
                    <span className="font-mono-num text-base font-bold text-[#F2F4F7]">
                      {standing.points}
                      <span className="ml-1 text-[11px] font-normal text-[#7F8A9A]">pts</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-3 min-w-0">
                    <ClubShieldBadge
                      shortName={entry.team.shortName}
                      clubName={entry.team.name}
                      color={entry.team.color}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div
                        className="truncate font-display text-base font-bold uppercase leading-tight"
                        style={{ color: readableColor }}
                      >
                        {entry.team.name}
                      </div>
                      <div className="mt-0.5 font-mono-num text-xs text-[#7F8A9A]">
                        {standing.wins}V · {standing.draws}E · {standing.losses}D
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-2.5 text-center">
                    <div>
                      <div className="font-mono-num text-sm font-semibold text-[#F2F4F7]">
                        {standing.played}
                      </div>
                      <div className="text-[10px] text-[#6E7887] uppercase">Jogos</div>
                    </div>
                    <div>
                      <div className="font-mono-num text-sm font-semibold text-[#F2F4F7]">
                        {standing.goalsFor}
                      </div>
                      <div className="text-[10px] text-[#6E7887] uppercase">Gols</div>
                    </div>
                    <div>
                      <div
                        className={`font-mono-num text-sm font-semibold ${
                          standing.goalDiff > 0
                            ? 'text-[#4ADE80]'
                            : standing.goalDiff < 0
                              ? 'text-[#F87171]'
                              : 'text-[#9AA4B2]'
                        }`}
                      >
                        {standing.goalDiff > 0 ? `+${standing.goalDiff}` : standing.goalDiff}
                      </div>
                      <div className="text-[10px] text-[#6E7887] uppercase">SG</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Top 3 Scorers & Assisters */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Top 3 Artilheiros */}
        <section
          data-testid="summary-top-scorers"
          aria-label="Artilheiros"
          className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101318]"
        >
          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3 sm:px-5">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#F2F4F7]">
              <SoccerBallMiniIcon className="h-4 w-4 text-[#9AA4B2]" />
              Artilheiros
            </h3>
            <span className="font-mono-num text-[11px] text-[#6E7887] uppercase">Top 3</span>
          </div>

          {topScorers.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-[#6E7887]">
              Nenhum gol registrado.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {topScorers.map((row, idx) => {
                const style = RANK_STYLES[idx] ?? RANK_STYLES[2];
                const profile = rosterMap.get(row.playerId);
                const team = teamById.get(row.teamId);

                return (
                  <div
                    key={row.playerId}
                    data-testid={`summary-scorer-${idx + 1}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono-num text-[11px] font-bold ${style.medal}`}
                      >
                        {style.label}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <CountryFlagIcon code={profile?.nationality ?? 'BR'} size="xs" />
                          <span className="truncate text-sm font-semibold text-[#F2F4F7]">
                            {row.playerName}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 min-w-0 text-xs text-[#7F8A9A]">
                          {team && (
                            <ClubShieldBadge
                              shortName={team.shortName}
                              clubName={team.name}
                              color={team.color}
                              size="xs"
                            />
                          )}
                          <span className="truncate">{row.teamName}</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div
                        className={`font-mono-num text-xl font-bold leading-none ${
                          idx === 0 ? 'text-[#D4AF37]' : 'text-[#F2F4F7]'
                        }`}
                      >
                        {row.goals}
                      </div>
                      <div className="mt-0.5 text-[10px] text-[#6E7887] uppercase">
                        {row.goals === 1 ? 'gol' : 'gols'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Top 3 Assistências */}
        <section
          data-testid="summary-top-assisters"
          aria-label="Assistências"
          className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101318]"
        >
          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3 sm:px-5">
            <h3 className="font-display text-base font-bold text-[#F2F4F7]">Garçons</h3>
            <span className="font-mono-num text-[11px] text-[#6E7887] uppercase">Top 3</span>
          </div>

          {topAssisters.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-[#6E7887]">
              Nenhuma assistência registrada.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {topAssisters.map((row, idx) => {
                const style = RANK_STYLES[idx] ?? RANK_STYLES[2];
                const profile = rosterMap.get(row.playerId);
                const team = teamById.get(row.teamId);

                return (
                  <div
                    key={row.playerId}
                    data-testid={`summary-assister-${idx + 1}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono-num text-[11px] font-bold ${style.medal}`}
                      >
                        {style.label}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <CountryFlagIcon code={profile?.nationality ?? 'BR'} size="xs" />
                          <span className="truncate text-sm font-semibold text-[#F2F4F7]">
                            {row.playerName}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 min-w-0 text-xs text-[#7F8A9A]">
                          {team && (
                            <ClubShieldBadge
                              shortName={team.shortName}
                              clubName={team.name}
                              color={team.color}
                              size="xs"
                            />
                          )}
                          <span className="truncate">{row.teamName}</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div
                        className={`font-mono-num text-xl font-bold leading-none ${
                          idx === 0 ? 'text-[#D4AF37]' : 'text-[#F2F4F7]'
                        }`}
                      >
                        {row.assists}
                      </div>
                      <div className="mt-0.5 text-[10px] text-[#6E7887] uppercase">ass.</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* 4. Highlights (MVP, Melhor Ataque, Melhor Defesa) */}
      <section
        data-testid="summary-highlights"
        aria-label="Destaques da Temporada"
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#101318] p-4">
          <span className="font-mono-num text-[11px] font-medium tracking-[0.06em] text-[#7F8A9A] uppercase">
            Craque
          </span>
          {mvp ? (
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <div className="truncate font-display text-base font-bold text-[#F2F4F7]">
                  {mvp.playerName}
                </div>
                <div className="mt-0.5 truncate text-xs text-[#7F8A9A]">{mvp.teamName}</div>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-mono-num text-lg font-bold text-[#D4AF37]">
                  {mvp.goals + mvp.assists}
                </div>
                <div className="font-mono-num text-[10px] text-[#6E7887]">
                  {mvp.goals}G · {mvp.assists}A
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#647082]">—</div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#101318] p-4">
          <span className="font-mono-num text-[11px] font-medium tracking-[0.06em] text-[#7F8A9A] uppercase">
            Melhor Ataque
          </span>
          {bestAttack ? (
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <ClubShieldBadge
                  shortName={bestAttack.team.shortName}
                  clubName={bestAttack.team.name}
                  color={bestAttack.team.color}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-bold text-[#F2F4F7] uppercase">
                    {bestAttack.team.name}
                  </div>
                  <div className="text-[11px] text-[#7F8A9A]">
                    {bestAttack.matches} {bestAttack.matches === 1 ? 'jogo' : 'jogos'}
                  </div>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-mono-num text-lg font-bold text-[#F2F4F7]">
                  {bestAttack.value}
                </div>
                <div className="text-[10px] text-[#6E7887] uppercase">gols</div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#647082]">—</div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#101318] p-4">
          <span className="font-mono-num text-[11px] font-medium tracking-[0.06em] text-[#7F8A9A] uppercase">
            Melhor Defesa
          </span>
          {bestDefense ? (
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <ClubShieldBadge
                  shortName={bestDefense.team.shortName}
                  clubName={bestDefense.team.name}
                  color={bestDefense.team.color}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-bold text-[#F2F4F7] uppercase">
                    {bestDefense.team.name}
                  </div>
                  <div className="text-[11px] text-[#7F8A9A]">
                    {bestDefense.matches} {bestDefense.matches === 1 ? 'jogo' : 'jogos'}
                  </div>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-mono-num text-lg font-bold text-[#F2F4F7]">
                  {bestDefense.value}
                </div>
                <div className="text-[10px] text-[#6E7887] uppercase">sofridos</div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#647082]">—</div>
          )}
        </div>
      </section>

      {/* 5. Totals + New Season CTA */}
      <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-[#101318] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="grid grid-cols-3 gap-4 sm:flex sm:items-center sm:gap-8">
          <div>
            <div className="font-mono-num text-lg font-bold text-[#F2F4F7]">
              {totals.matchesPlayed}
            </div>
            <div className="text-[11px] text-[#7F8A9A]">
              {totals.matchesPlayed === 1 ? 'Jogo' : 'Jogos'}
            </div>
          </div>
          <div>
            <div className="font-mono-num text-lg font-bold text-[#F2F4F7]">
              {totals.totalGoals}
            </div>
            <div className="text-[11px] text-[#7F8A9A]">Gols</div>
          </div>
          <div>
            <div className="font-mono-num text-lg font-bold text-[#F2F4F7]">
              {avgFormatted}
            </div>
            <div className="text-[11px] text-[#7F8A9A]">Média / jogo</div>
          </div>
        </div>

        <button
          type="button"
          data-testid="summary-new-season-btn"
          onClick={onStartNewSeason}
          className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F2F4F7] px-5 text-sm font-semibold text-[#0A0C0F] transition-colors hover:bg-white sm:w-auto"
        >
          <ResetArcIcon className="h-4 w-4" />
          Nova Temporada
        </button>
      </div>
    </div>
  );
};
