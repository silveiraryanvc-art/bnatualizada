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
    ring: 'border-[#FACC15]/45 bg-gradient-to-b from-[#201C0E] to-[#13171F]',
    medal: 'bg-[#FACC15] text-[#090B0E]',
    accentText: 'text-[#FACC15]',
    label: '1º',
  },
  {
    ring: 'border-[#CBD5E1]/30 bg-gradient-to-b from-[#1A2029] to-[#13171F]',
    medal: 'bg-[#CBD5E1] text-[#090B0E]',
    accentText: 'text-[#E2E8F0]',
    label: '2º',
  },
  {
    ring: 'border-[#F59E0B]/30 bg-gradient-to-b from-[#1E1710] to-[#13171F]',
    medal: 'bg-[#D97706] text-[#090B0E]',
    accentText: 'text-[#FBBF24]',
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
    : '#FACC15';

  const finalHome = finalFixture ? teamById.get(finalFixture.homeTeamId) : undefined;
  const finalAway = finalFixture ? teamById.get(finalFixture.awayTeamId) : undefined;

  const avgFormatted = totals.avgGoalsPerMatch.toFixed(1).replace('.', ',');

  return (
    <div
      data-testid="season-summary-view"
      className="flex flex-col gap-5 sm:gap-6"
    >
      {/* ================================================================= */}
      {/* 1. CAMPEÃO DA TEMPORADA — HERO CELEBRATION                        */}
      {/* ================================================================= */}
      {champion && (
        <section
          data-testid="summary-champion-hero"
          aria-label="Campeão da Temporada"
          className="relative overflow-hidden rounded-2xl border border-[#FACC15]/40 bg-gradient-to-br from-[#1E1C10] via-[#13171F] to-[#0E1A15] p-5 sm:p-7"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2 font-mono-num text-[11px] font-extrabold tracking-[0.14em] text-[#FACC15] uppercase">
                <TrophyBracketIcon className="h-4 w-4 shrink-0" />
                <span>Campeão da Temporada · {tournamentName}</span>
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
                    className="truncate font-display text-3xl font-black tracking-tight uppercase leading-none sm:text-4xl"
                    style={{ color: championReadableColor }}
                  >
                    {champion.name}
                  </h2>

                  {finalFixture && finalFixture.played && finalHome && finalAway && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#C6CFD9] sm:text-sm">
                      <span className="font-mono-num text-[11px] font-bold tracking-[0.06em] text-[#9AA4B2] uppercase">
                        Final
                      </span>
                      <span className="font-display font-bold text-[#F4F6F9]">
                        {finalHome.name}
                      </span>
                      <span className="rounded-md bg-[#0B0E13] px-2 py-0.5 font-mono-num text-xs font-extrabold text-[#FACC15]">
                        {finalFixture.homeGoals} × {finalFixture.awayGoals}
                      </span>
                      <span className="font-display font-bold text-[#F4F6F9]">
                        {finalAway.name}
                      </span>
                      {finalFixture.penaltyWinnerTeamId && (
                        <span className="font-mono-num text-[11px] font-bold text-[#FDE047] uppercase">
                          (Pênaltis)
                        </span>
                      )}
                    </div>
                  )}

                  {runnerUp && (
                    <p className="mt-1 text-xs text-[#9AA4B2]">
                      Vice-campeão:{' '}
                      <strong className="font-semibold text-[#E2E8F0]">{runnerUp.name}</strong>
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Champion Squad Mini FIFA Cards */}
            {championPlayers.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start lg:justify-end">
                {championPlayers.map((player) => (
                  <div
                    key={player.id}
                    className="w-[104px] shrink-0 sm:w-[114px]"
                  >
                    <FifaPlayerCard
                      player={player}
                      team={champion}
                      compact
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* 2. TOP 3 DA CLASSIFICAÇÃO / PÓDIO DOS CLUBES                      */}
      {/* ================================================================= */}
      {topTeams.length > 0 && (
        <section
          data-testid="summary-top-teams"
          aria-label="Top 3 Clubes"
          className="flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-extrabold tracking-[0.03em] text-[#F4F6F9] uppercase sm:text-xl">
                {format === 'league' ? 'Top 3 da Classificação' : 'Pódio do Torneio'}
              </h3>
              <p className="text-xs text-[#8F99A8]">
                {format === 'league'
                  ? 'Os clubes que mais se destacaram na tabela geral'
                  : 'Os três melhores clubes da competição'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('primary')}
              className="min-h-[36px] shrink-0 cursor-pointer rounded-lg px-2.5 text-xs font-semibold text-[#1CE86B] transition-colors hover:bg-[#1CE86B]/10"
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
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full font-mono-num text-xs font-black ${style.medal}`}
                      >
                        {style.label}
                      </span>
                      <span
                        className={`font-mono-num text-[11px] font-bold tracking-[0.08em] uppercase ${style.accentText}`}
                      >
                        {entry.badge}
                      </span>
                    </div>
                    <span className="font-mono-num text-lg font-black text-[#F4F6F9]">
                      {standing.points}
                      <span className="ml-0.5 text-[11px] font-semibold text-[#8F99A8]">pts</span>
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
                        className="truncate font-display text-base font-extrabold uppercase leading-tight sm:text-lg"
                        style={{ color: readableColor }}
                      >
                        {entry.team.name}
                      </div>
                      <div className="mt-0.5 font-mono-num text-xs text-[#9AA4B2]">
                        {standing.wins}V · {standing.draws}E · {standing.losses}D
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-t border-white/[0.07] pt-2.5 text-center">
                    <div>
                      <div className="font-mono-num text-sm font-bold text-[#F4F6F9]">
                        {standing.played}
                      </div>
                      <div className="text-[10px] font-semibold tracking-[0.06em] text-[#7D8896] uppercase">
                        Jogos
                      </div>
                    </div>
                    <div>
                      <div className="font-mono-num text-sm font-bold text-[#1CE86B]">
                        {standing.goalsFor}
                      </div>
                      <div className="text-[10px] font-semibold tracking-[0.06em] text-[#7D8896] uppercase">
                        Gols Pró
                      </div>
                    </div>
                    <div>
                      <div
                        className={`font-mono-num text-sm font-bold ${
                          standing.goalDiff > 0
                            ? 'text-[#1CE86B]'
                            : standing.goalDiff < 0
                              ? 'text-[#F87171]'
                              : 'text-[#C6CFD9]'
                        }`}
                      >
                        {standing.goalDiff > 0 ? `+${standing.goalDiff}` : standing.goalDiff}
                      </div>
                      <div className="text-[10px] font-semibold tracking-[0.06em] text-[#7D8896] uppercase">
                        Saldo
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* 3. MÁQUINAS DE FAZER GOL & OS GARÇONS (TOP 3 GOLS / TOP 3 ASS.)   */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* TOP 3 ARTILHEIROS */}
        <section
          data-testid="summary-top-scorers"
          aria-label="Máquinas de Fazer Gol"
          className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#13171F] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FACC15]/14 text-[#FACC15]">
                <SoccerBallMiniIcon className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display text-base font-extrabold tracking-[0.03em] text-[#F4F6F9] uppercase sm:text-lg">
                  Máquinas de Fazer Gol
                </h3>
                <p className="text-xs text-[#8F99A8]">Top 3 Artilheiros da Temporada</p>
              </div>
            </div>
          </div>

          {topScorers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.08] bg-[#0D1015] px-4 py-6 text-center text-xs text-[#8F99A8]">
              Nenhum gol individual registrado nesta temporada.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {topScorers.map((row, idx) => {
                const style = RANK_STYLES[idx] ?? RANK_STYLES[2];
                const profile = rosterMap.get(row.playerId);
                const team = teamById.get(row.teamId);
                const teamColor = team
                  ? getReadableClubColor(team.color, team.trimColor)
                  : '#C6CFD9';

                return (
                  <div
                    key={row.playerId}
                    data-testid={`summary-scorer-${idx + 1}`}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 ${
                      idx === 0
                        ? 'border-[#FACC15]/35 bg-[#1B190E]'
                        : 'border-white/[0.06] bg-[#0D1015]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono-num text-xs font-black ${style.medal}`}
                      >
                        {style.label}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <CountryFlagIcon code={profile?.nationality ?? 'BR'} size="xs" />
                          <span className="truncate font-display text-[15px] font-bold text-[#F4F6F9]">
                            {row.playerName}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                          {team && (
                            <ClubShieldBadge
                              shortName={team.shortName}
                              clubName={team.name}
                              color={team.color}
                              size="xs"
                            />
                          )}
                          <span
                            className="truncate text-xs font-semibold"
                            style={{ color: teamColor }}
                          >
                            {row.teamName}
                          </span>
                          {idx === 0 && (
                            <span className="hidden font-mono-num text-[10px] font-bold text-[#FACC15] uppercase sm:inline">
                              · Chuteira de Ouro
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="font-mono-num text-xl font-black leading-none text-[#1CE86B]">
                        {row.goals}
                      </div>
                      <div className="mt-0.5 text-[10px] font-semibold tracking-[0.06em] text-[#8F99A8] uppercase">
                        {row.goals === 1 ? 'gol' : 'gols'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* TOP 3 ASSISTÊNCIAS (OS GARÇONS) */}
        <section
          data-testid="summary-top-assisters"
          aria-label="Os Garçons"
          className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#13171F] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#38BDF8]/14 font-display text-sm font-black text-[#38BDF8]">
                A
              </div>
              <div>
                <h3 className="font-display text-base font-extrabold tracking-[0.03em] text-[#F4F6F9] uppercase sm:text-lg">
                  Os Garçons
                </h3>
                <p className="text-xs text-[#8F99A8]">Top 3 Líderes em Assistências</p>
              </div>
            </div>
          </div>

          {topAssisters.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.08] bg-[#0D1015] px-4 py-6 text-center text-xs text-[#8F99A8]">
              Nenhuma assistência registrada nesta temporada.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {topAssisters.map((row, idx) => {
                const style = RANK_STYLES[idx] ?? RANK_STYLES[2];
                const profile = rosterMap.get(row.playerId);
                const team = teamById.get(row.teamId);
                const teamColor = team
                  ? getReadableClubColor(team.color, team.trimColor)
                  : '#C6CFD9';

                return (
                  <div
                    key={row.playerId}
                    data-testid={`summary-assister-${idx + 1}`}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 ${
                      idx === 0
                        ? 'border-[#38BDF8]/35 bg-[#0E1924]'
                        : 'border-white/[0.06] bg-[#0D1015]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono-num text-xs font-black ${style.medal}`}
                      >
                        {style.label}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <CountryFlagIcon code={profile?.nationality ?? 'BR'} size="xs" />
                          <span className="truncate font-display text-[15px] font-bold text-[#F4F6F9]">
                            {row.playerName}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                          {team && (
                            <ClubShieldBadge
                              shortName={team.shortName}
                              clubName={team.name}
                              color={team.color}
                              size="xs"
                            />
                          )}
                          <span
                            className="truncate text-xs font-semibold"
                            style={{ color: teamColor }}
                          >
                            {row.teamName}
                          </span>
                          {idx === 0 && (
                            <span className="hidden font-mono-num text-[10px] font-bold text-[#38BDF8] uppercase sm:inline">
                              · Rei das Assistências
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="font-mono-num text-xl font-black leading-none text-[#38BDF8]">
                        {row.assists}
                      </div>
                      <div className="mt-0.5 text-[10px] font-semibold tracking-[0.06em] text-[#8F99A8] uppercase">
                        {row.assists === 1 ? 'ass.' : 'ass.'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* ================================================================= */}
      {/* 4. DESTAQUES DA TEMPORADA (MVP, MELHOR ATAQUE, MELHOR DEFESA)     */}
      {/* ================================================================= */}
      <section
        data-testid="summary-highlights"
        aria-label="Destaques da Temporada"
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        {/* CRAQUE DA TEMPORADA (MVP) */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#13171F] p-4">
          <span className="font-mono-num text-[11px] font-bold tracking-[0.08em] text-[#FACC15] uppercase">
            Craque da Temporada
          </span>
          {mvp ? (
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <div className="truncate font-display text-lg font-extrabold text-[#F4F6F9]">
                  {mvp.playerName}
                </div>
                <div className="mt-0.5 truncate text-xs text-[#9AA4B2]">{mvp.teamName}</div>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-mono-num text-lg font-black text-[#FACC15]">
                  {mvp.goals + mvp.assists}
                </div>
                <div className="font-mono-num text-[10px] text-[#8F99A8]">
                  {mvp.goals}G · {mvp.assists}A
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#7D8896]">Sem dados</div>
          )}
        </div>

        {/* MELHOR ATAQUE */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#13171F] p-4">
          <span className="font-mono-num text-[11px] font-bold tracking-[0.08em] text-[#1CE86B] uppercase">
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
                  <div
                    className="truncate font-display text-base font-extrabold uppercase"
                    style={{
                      color: getReadableClubColor(
                        bestAttack.team.color,
                        bestAttack.team.trimColor,
                      ),
                    }}
                  >
                    {bestAttack.team.name}
                  </div>
                  <div className="text-[11px] text-[#8F99A8]">
                    {bestAttack.matches} {bestAttack.matches === 1 ? 'jogo' : 'jogos'}
                  </div>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-mono-num text-lg font-black text-[#1CE86B]">
                  {bestAttack.value}
                </div>
                <div className="text-[10px] text-[#8F99A8] uppercase">gols</div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#7D8896]">Sem dados</div>
          )}
        </div>

        {/* MELHOR DEFESA */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#13171F] p-4">
          <span className="font-mono-num text-[11px] font-bold tracking-[0.08em] text-[#38BDF8] uppercase">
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
                  <div
                    className="truncate font-display text-base font-extrabold uppercase"
                    style={{
                      color: getReadableClubColor(
                        bestDefense.team.color,
                        bestDefense.team.trimColor,
                      ),
                    }}
                  >
                    {bestDefense.team.name}
                  </div>
                  <div className="text-[11px] text-[#8F99A8]">
                    {bestDefense.matches} {bestDefense.matches === 1 ? 'jogo' : 'jogos'}
                  </div>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-mono-num text-lg font-black text-[#38BDF8]">
                  {bestDefense.value}
                </div>
                <div className="text-[10px] text-[#8F99A8] uppercase">sofridos</div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#7D8896]">Sem dados</div>
          )}
        </div>
      </section>

      {/* ================================================================= */}
      {/* 5. NÚMEROS DA TEMPORADA + NOVA TEMPORADA CTA                      */}
      {/* ================================================================= */}
      <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#101318] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="grid grid-cols-3 gap-4 sm:flex sm:items-center sm:gap-7">
          <div>
            <div className="font-mono-num text-lg font-extrabold text-[#F4F6F9]">
              {totals.matchesPlayed}
            </div>
            <div className="text-[11px] text-[#8F99A8]">
              {totals.matchesPlayed === 1 ? 'Jogo' : 'Jogos'}
            </div>
          </div>
          <div>
            <div className="font-mono-num text-lg font-extrabold text-[#1CE86B]">
              {totals.totalGoals}
            </div>
            <div className="text-[11px] text-[#8F99A8]">Gols</div>
          </div>
          <div>
            <div className="font-mono-num text-lg font-extrabold text-[#FACC15]">
              {avgFormatted}
            </div>
            <div className="text-[11px] text-[#8F99A8]">Gols / jogo</div>
          </div>
        </div>

        <button
          type="button"
          data-testid="summary-new-season-btn"
          onClick={onStartNewSeason}
          className="btn-emerald inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 font-display text-sm font-extrabold tracking-[0.04em] uppercase sm:w-auto"
        >
          <ResetArcIcon className="h-4 w-4" />
          Começar Nova Temporada
        </button>
      </div>
    </div>
  );
};
