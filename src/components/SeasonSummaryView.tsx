import React from 'react';
import { getReadableClubColor } from '../game/legendary';
import type { SeasonSummaryData } from '../game/tournament';
import type { PlayerProfile, TournamentTeam } from '../game/types';
import {
  ClubShieldBadge,
  CountryFlagIcon,
  ResetArcIcon,
  SoccerBallColorIcon,
  SoccerCleatColorIcon,
  TrophyBracketIcon,
} from './GameIcons';
import { FifaPlayerCard } from './PlayerCardShowcase';

interface SeasonSummaryViewProps {
  summary: SeasonSummaryData;
  tournamentName: string;
  teams: TournamentTeam[];
  rosterMap: Map<string, PlayerProfile>;
  summaryDate?: Date;
  onStartNewSeason: () => void;
  onNavigateTab: (tab: 'primary' | 'fixtures' | 'stats') => void;
}

const RANK_BADGE_STYLES = [
  {
    medal: 'bg-[#FDE047] text-[#0A0C0F]',
    text: 'text-[#FDE047]',
    topBar: 'border-t-[#FDE047]',
    cardBg:
      'border-[#FDE047]/30 bg-gradient-to-b from-[#1E1C11] via-[#111318] to-[#0C0F14]',
    label: '1º',
    heightClass: 'sm:pt-8 sm:pb-12',
    orderClass: 'order-1 sm:order-2',
    shieldSize: 'lg' as const,
  },
  {
    medal: 'bg-[#CBD5E1] text-[#0A0C0F]',
    text: 'text-[#CBD5E1]',
    topBar: 'border-t-[#CBD5E1]/75',
    cardBg:
      'border-white/[0.11] bg-gradient-to-b from-[#161920] via-[#101318] to-[#0C0F14]',
    label: '2º',
    heightClass: 'sm:pt-6 sm:pb-7',
    orderClass: 'order-2 sm:order-1',
    shieldSize: 'md' as const,
  },
  {
    medal: 'bg-[#C2926A] text-[#0A0C0F]',
    text: 'text-[#C2926A]',
    topBar: 'border-t-[#C2926A]/80',
    cardBg:
      'border-white/[0.09] bg-gradient-to-b from-[#161311] via-[#101318] to-[#0C0F14]',
    label: '3º',
    heightClass: 'sm:pt-5 sm:pb-4',
    orderClass: 'order-3 sm:order-3',
    shieldSize: 'md' as const,
  },
] as const;

const PT_WEEKDAYS = [
  'DOMINGO',
  'SEGUNDA',
  'TERÇA',
  'QUARTA',
  'QUINTA',
  'SEXTA',
  'SÁBADO',
];

function formatBroadcastDateBadge(date: Date): string {
  const weekday = PT_WEEKDAYS[date.getDay()] ?? 'DIA';
  const day = String(date.getDate()).padStart(2, '0');
  return `${weekday} · DIA ${day}`;
}

export const SeasonSummaryView: React.FC<SeasonSummaryViewProps> = ({
  summary,
  tournamentName,
  teams,
  rosterMap,
  summaryDate,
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
    : '#FDE047';

  const finalHome = finalFixture ? teamById.get(finalFixture.homeTeamId) : undefined;
  const finalAway = finalFixture ? teamById.get(finalFixture.awayTeamId) : undefined;

  const avgFormatted = totals.avgGoalsPerMatch.toFixed(1).replace('.', ',');
  const dateBadgeText = formatBroadcastDateBadge(summaryDate ?? new Date());

  return (
    <div
      data-testid="season-summary-view"
      className="mx-auto flex w-full max-w-4xl flex-col gap-6 sm:gap-8"
    >
      {/* 1. Champion Hero — Broadcast Tape Date + Overlapping Champion/Vice Crests + Final Score */}
      {champion && (
        <section
          data-testid="summary-champion-hero"
          aria-label="Campeão da Temporada"
          className="relative overflow-hidden rounded-3xl border border-[#FDE047]/22 bg-gradient-to-b from-[#171611] via-[#0C1016] to-[#080B10] px-5 py-7 text-center sm:px-8 sm:py-10"
        >
          {/* Ambient warm spotlight behind crests */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-24 h-56 w-56 -translate-x-1/2 rounded-full bg-[#FDE047]/[0.07] blur-3xl sm:h-72 sm:w-72"
          />

          <div className="relative z-10 flex flex-col items-center">
            {/* Iconic Slanted Yellow Date Ribbon (e.g. SÁBADO · DIA 19) */}
            <div
              data-testid="summary-date-badge"
              className="mb-5 inline-flex -rotate-[1.5deg] items-center bg-[#FDE047] px-5 py-1.5 shadow-[0_6px_22px_rgba(253,224,71,0.22)] sm:mb-6 sm:px-7 sm:py-2"
              style={{
                clipPath: 'polygon(3% 0%, 97% 6%, 100% 100%, 0% 94%)',
              }}
            >
              <span className="font-display text-[13px] font-black tracking-[0.06em] text-[#090B0E] uppercase sm:text-[15px]">
                {dateBadgeText}
              </span>
            </div>

            {/* Champion Crest (Foreground, sharp & vibrant) + Runner-Up Crest (Behind, faded) */}
            <div className="relative flex items-end justify-center">
              <div className="relative z-10 drop-shadow-[0_14px_30px_rgba(0,0,0,0.65)]">
                <ClubShieldBadge
                  shortName={champion.shortName}
                  clubName={champion.name}
                  color={champion.color}
                  size="xl"
                />
              </div>

              {runnerUp && (
                <div
                  className="relative z-0 -ml-6 mb-1 scale-[0.82] opacity-55 grayscale-[60%] transition-opacity sm:-ml-7 sm:scale-[0.85]"
                  aria-label={`Vice: ${runnerUp.name}`}
                >
                  <ClubShieldBadge
                    shortName={runnerUp.shortName}
                    clubName={runnerUp.name}
                    color={runnerUp.color}
                    size="xl"
                  />
                </div>
              )}
            </div>

            {/* Eyebrow */}
            <div className="mt-5 inline-flex items-center gap-1.5 font-mono-num text-[11px] font-semibold tracking-[0.14em] text-[#FDE047] uppercase">
              <TrophyBracketIcon className="h-3.5 w-3.5 shrink-0" />
              <span>Campeão · {tournamentName}</span>
            </div>

            {/* Giant Champion Club Name */}
            <h2
              className="mt-2 max-w-full truncate font-display text-4xl font-black tracking-tight uppercase leading-none sm:text-5xl"
              style={{ color: championReadableColor }}
            >
              {champion.name}
            </h2>

            {runnerUp && (
              <p className="mt-2 text-xs font-medium text-[#7F8A9A] sm:text-[13px]">
                Vice-campeão:{' '}
                <span className="font-semibold text-[#CBD5E1]">{runnerUp.name}</span>
              </p>
            )}

            {/* Broadcast Final Score Strip (matching reference: [Crest] 0 - 4 [Crest] + TEAM x TEAM) */}
            {finalFixture && finalFixture.played && finalHome && finalAway && (
              <div
                data-testid="summary-final-scoreboard"
                className="mt-6 w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#070B12]/90 px-5 py-5 sm:mt-7 sm:px-7 sm:py-6"
              >
                <div className="mb-3 font-mono-num text-[10px] font-semibold tracking-[0.16em] text-[#6E7887] uppercase">
                  Final
                  {finalFixture.penaltyWinnerTeamId
                    ? ` · Pênaltis (${teamById.get(finalFixture.penaltyWinnerTeamId)?.shortName ?? ''})`
                    : ''}
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-5">
                  <div className="flex justify-center">
                    <ClubShieldBadge
                      shortName={finalHome.shortName}
                      clubName={finalHome.name}
                      color={finalHome.color}
                      size="lg"
                    />
                  </div>

                  <div className="font-display text-4xl font-black tracking-tight text-[#22D3EE] tabular-nums leading-none sm:text-5xl">
                    {finalFixture.homeGoals} - {finalFixture.awayGoals}
                  </div>

                  <div className="flex justify-center">
                    <ClubShieldBadge
                      shortName={finalAway.shortName}
                      clubName={finalAway.name}
                      color={finalAway.color}
                      size="lg"
                    />
                  </div>
                </div>

                <div className="mt-3 font-display text-xs font-extrabold tracking-[0.06em] text-[#E5E9F0] uppercase sm:text-sm">
                  {finalHome.name}{' '}
                  <span className="mx-1 font-normal text-[#647082]">x</span>{' '}
                  {finalAway.name}
                </div>
              </div>
            )}

            {/* Champion Player Cards */}
            {championPlayers.length > 0 && (
              <div className="mt-7 flex w-full flex-wrap items-center justify-center gap-3 sm:mt-8 sm:gap-4">
                {championPlayers.map((player) => (
                  <div
                    key={player.id}
                    className="w-[116px] shrink-0 sm:w-[132px]"
                  >
                    <FifaPlayerCard player={player} team={champion} compact />
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. Elevated Clean Podium (2º left, 1º center elevated, 3º right on tablet/desktop) */}
      {topTeams.length > 0 && (
        <section
          data-testid="summary-top-teams"
          aria-label="Pódio"
          className="scroll-mt-28 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-3 px-0.5">
            <h3 className="font-display text-xl font-extrabold tracking-tight text-[#F2F4F7] sm:text-2xl">
              {format === 'league' ? 'Pódio da Tabela' : 'Pódio'}
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('primary')}
              className="min-h-[36px] shrink-0 cursor-pointer rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 text-xs font-semibold text-[#CBD5E1] transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              {format === 'league' ? 'Ver tabela' : 'Ver chave'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end sm:gap-4">
            {topTeams.map((entry, idx) => {
              const style = RANK_BADGE_STYLES[idx] ?? RANK_BADGE_STYLES[2];
              const readableColor = getReadableClubColor(
                entry.team.color,
                entry.team.trimColor,
              );
              const { standing } = entry;

              return (
                <div
                  key={entry.team.id}
                  data-testid={`summary-top-team-${entry.rank}`}
                  className={`flex flex-row items-center justify-between gap-4 rounded-2xl border border-t-2 px-5 py-4 sm:flex-col sm:justify-end sm:gap-3 sm:px-4 sm:text-center ${style.cardBg} ${style.topBar} ${style.heightClass} ${style.orderClass}`}
                >
                  {/* Rank Medal */}
                  <div className="flex items-center gap-3.5 sm:flex-col sm:gap-3 min-w-0">
                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-xs font-black shadow-sm sm:h-9 sm:w-9 sm:text-[13px] ${style.medal}`}
                    >
                      {style.label}
                    </span>

                    <ClubShieldBadge
                      shortName={entry.team.shortName}
                      clubName={entry.team.name}
                      color={entry.team.color}
                      size={style.shieldSize}
                    />

                    <div className="min-w-0 sm:mt-0.5">
                      <div
                        className="truncate font-display text-base font-extrabold uppercase leading-tight sm:text-lg"
                        style={{ color: readableColor }}
                      >
                        {entry.team.name}
                      </div>
                      <div className="mt-1 font-mono-num text-[11px] font-medium text-[#7F8A9A]">
                        {standing.wins}V · {standing.draws}E · {standing.losses}D
                      </div>
                    </div>
                  </div>

                  {/* Clean Primary Points Callout */}
                  <div className="shrink-0 text-right sm:mt-1 sm:w-full sm:border-t sm:border-white/[0.06] sm:pt-3 sm:text-center">
                    <div
                      className={`font-display text-2xl font-black leading-none tabular-nums sm:text-3xl ${
                        idx === 0 ? 'text-[#FDE047]' : 'text-[#F2F4F7]'
                      }`}
                    >
                      {standing.points}
                    </div>
                    <div className="mt-0.5 font-mono-num text-[10px] font-semibold tracking-[0.08em] text-[#6E7887] uppercase">
                      pontos
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Top 3 Scorers & Assisters (Clean with new color ball & cleat icons) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
        {/* Top 3 Artilheiros */}
        <section
          data-testid="summary-top-scorers"
          aria-label="Artilheiros"
          className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E1217]"
        >
          <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
            <h3 className="flex items-center gap-2.5 font-display text-base font-extrabold tracking-tight text-[#F2F4F7]">
              <SoccerBallColorIcon className="h-[19px] w-[19px]" />
              Artilheiros
            </h3>
            <span className="font-mono-num text-[10.5px] font-semibold tracking-[0.08em] text-[#6E7887] uppercase">
              Top 3
            </span>
          </div>

          {topScorers.length === 0 ? (
            <div className="px-5 py-7 text-center text-xs text-[#6E7887]">
              Nenhum gol registrado.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {topScorers.map((row, idx) => {
                const style = RANK_BADGE_STYLES[idx] ?? RANK_BADGE_STYLES[2];
                const profile = rosterMap.get(row.playerId);
                const team = teamById.get(row.teamId);

                return (
                  <div
                    key={row.playerId}
                    data-testid={`summary-scorer-${idx + 1}`}
                    className="flex items-center justify-between gap-3 px-5 py-3.5"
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
                          <span className="truncate text-sm font-bold text-[#F2F4F7]">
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
                        className={`font-display text-2xl font-black leading-none tabular-nums ${
                          idx === 0 ? 'text-[#FDE047]' : 'text-[#F2F4F7]'
                        }`}
                      >
                        {row.goals}
                      </div>
                      <div className="mt-0.5 text-[10px] font-medium text-[#6E7887] uppercase">
                        {row.goals === 1 ? 'gol' : 'gols'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Top 3 Garçons */}
        <section
          data-testid="summary-top-assisters"
          aria-label="Assistências"
          className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E1217]"
        >
          <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
            <h3 className="flex items-center gap-2.5 font-display text-base font-extrabold tracking-tight text-[#F2F4F7]">
              <SoccerCleatColorIcon className="h-[19px] w-[19px]" />
              Garçons
            </h3>
            <span className="font-mono-num text-[10.5px] font-semibold tracking-[0.08em] text-[#6E7887] uppercase">
              Top 3
            </span>
          </div>

          {topAssisters.length === 0 ? (
            <div className="px-5 py-7 text-center text-xs text-[#6E7887]">
              Nenhuma assistência registrada.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {topAssisters.map((row, idx) => {
                const style = RANK_BADGE_STYLES[idx] ?? RANK_BADGE_STYLES[2];
                const profile = rosterMap.get(row.playerId);
                const team = teamById.get(row.teamId);

                return (
                  <div
                    key={row.playerId}
                    data-testid={`summary-assister-${idx + 1}`}
                    className="flex items-center justify-between gap-3 px-5 py-3.5"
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
                          <span className="truncate text-sm font-bold text-[#F2F4F7]">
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
                        className={`font-display text-2xl font-black leading-none tabular-nums ${
                          idx === 0 ? 'text-[#22D3EE]' : 'text-[#F2F4F7]'
                        }`}
                      >
                        {row.assists}
                      </div>
                      <div className="mt-0.5 text-[10px] font-medium text-[#6E7887] uppercase">
                        ass.
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* 4. Highlights (Craque, Melhor Ataque, Melhor Defesa) */}
      <section
        data-testid="summary-highlights"
        aria-label="Destaques da Temporada"
        className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4"
      >
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0E1217] p-4 sm:p-5">
          <span className="font-mono-num text-[10.5px] font-semibold tracking-[0.08em] text-[#7F8A9A] uppercase">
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
                <div className="font-display text-xl font-black text-[#FDE047] tabular-nums">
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

        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0E1217] p-4 sm:p-5">
          <span className="font-mono-num text-[10.5px] font-semibold tracking-[0.08em] text-[#7F8A9A] uppercase">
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
                <div className="font-display text-xl font-black text-[#F2F4F7] tabular-nums">
                  {bestAttack.value}
                </div>
                <div className="text-[10px] text-[#6E7887] uppercase">gols</div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#647082]">—</div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0E1217] p-4 sm:p-5">
          <span className="font-mono-num text-[10.5px] font-semibold tracking-[0.08em] text-[#7F8A9A] uppercase">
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
                <div className="font-display text-xl font-black text-[#F2F4F7] tabular-nums">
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
      <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#0E1217] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-3 gap-4 text-center sm:flex sm:items-center sm:gap-9 sm:text-left">
          <div>
            <div className="font-display text-xl font-black text-[#F2F4F7] tabular-nums">
              {totals.matchesPlayed}
            </div>
            <div className="text-[11px] text-[#7F8A9A]">
              {totals.matchesPlayed === 1 ? 'Jogo' : 'Jogos'}
            </div>
          </div>
          <div>
            <div className="font-display text-xl font-black text-[#F2F4F7] tabular-nums">
              {totals.totalGoals}
            </div>
            <div className="text-[11px] text-[#7F8A9A]">Gols</div>
          </div>
          <div>
            <div className="font-display text-xl font-black text-[#22D3EE] tabular-nums">
              {avgFormatted}
            </div>
            <div className="text-[11px] text-[#7F8A9A]">Média / jogo</div>
          </div>
        </div>

        <button
          type="button"
          data-testid="summary-new-season-btn"
          onClick={onStartNewSeason}
          className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F2F4F7] px-6 text-sm font-bold text-[#0A0C0F] transition-colors hover:bg-white sm:w-auto"
        >
          <ResetArcIcon className="h-4 w-4" />
          Nova Temporada
        </button>
      </div>
    </div>
  );
};
