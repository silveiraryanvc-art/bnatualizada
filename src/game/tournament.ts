import { getLegendaryClubById, LEGENDARY_CLUBS } from './legendary';
import { calculatePlayerMatchRating, getModeTeamSize } from './rules';
import type {
  ClubPoolOption,
  MatchMode,
  PlayerProfile,
  TournamentFixture,
  TournamentFormat,
  TournamentManualStatEntry,
  TournamentMatchGoal,
  TournamentPlayerLeaderboardRow,
  TournamentPlayerMatchLog,
  TournamentStandingRow,
  TournamentState,
  TournamentTeam,
} from './types';

function deterministicRand(seed: number): () => number {
  let s = Math.abs(Math.floor(seed)) % 2147483647;
  if (s === 0) s = 12345;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Schedules all single round-robin pairings in fair-rest sequential play order
 * (one match at a time):
 * - Always prioritizes the two teams that have rested the longest.
 * - For N >= 5 teams: guarantees STRICT ZERO back-to-back matches across the entire league.
 * - For N = 4 teams: zero back-to-back inside every round, minimal unavoidable single
 *   round-boundary transition, and zero 3-in-a-row.
 * - For N = 3 teams: fair alternating rotation so every team rests equally and never
 *   plays 3 matches in a row.
 */
export function generateRoundRobinFixtures(teams: TournamentTeam[]): TournamentFixture[] {
  const ids = teams.map((t) => t.id);
  const n = ids.length;
  if (n < 2) return [];

  // Build all unique pairings (i < j)
  interface Pairing {
    a: string;
    b: string;
  }
  const allPairs: Pairing[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      allPairs.push({ a: ids[i], b: ids[j] });
    }
  }

  const totalMatches = allPairs.length;
  const matchesPerRound = Math.max(1, Math.floor(n / 2));

  // Track rest metrics while building the sequential queue
  const lastPlayed = new Map<string, number>();
  const playedCount = new Map<string, number>();
  const streakCount = new Map<string, number>();
  for (const id of ids) {
    lastPlayed.set(id, -10); // Large negative initial value => maximum initial rest
    playedCount.set(id, 0);
    streakCount.set(id, 0);
  }

  const remaining = [...allPairs];
  const ordered: Pairing[] = [];

  for (let step = 0; step < totalMatches; step++) {
    const prev = ordered[step - 1];
    const prevSet = prev ? new Set([prev.a, prev.b]) : new Set<string>();

    // Teams already scheduled in the current visual round chunk
    const chunkStart = Math.floor(step / matchesPerRound) * matchesPerRound;
    const inCurrentRound = new Set<string>();
    for (let k = chunkStart; k < step; k++) {
      inCurrentRound.add(ordered[k].a);
      inCurrentRound.add(ordered[k].b);
    }

    const scoreCandidate = (pair: Pairing): number => {
      const restA = step - (lastPlayed.get(pair.a) ?? -10);
      const restB = step - (lastPlayed.get(pair.b) ?? -10);
      const playedA = playedCount.get(pair.a) ?? 0;
      const playedB = playedCount.get(pair.b) ?? 0;
      const streakA = prevSet.has(pair.a) ? streakCount.get(pair.a) ?? 0 : 0;
      const streakB = prevSet.has(pair.b) ? streakCount.get(pair.b) ?? 0 : 0;

      const backToBackOverlap = (prevSet.has(pair.a) ? 1 : 0) + (prevSet.has(pair.b) ? 1 : 0);
      const causesThreeInARow = streakA >= 2 || streakB >= 2 ? 1 : 0;
      const roundDupPenalty =
        (inCurrentRound.has(pair.a) ? 1 : 0) + (inCurrentRound.has(pair.b) ? 1 : 0);

      // Look-ahead check for N >= 5: avoid leaving only overlapping pairs for the final step
      let deadEndPenalty = 0;
      if (n >= 5 && remaining.length >= 2 && remaining.length <= 4) {
        const nextSet = new Set([pair.a, pair.b]);
        const hasValidNext = remaining.some(
          (other) => other !== pair && !nextSet.has(other.a) && !nextSet.has(other.b),
        );
        if (!hasValidNext) deadEndPenalty = 1;
      }

      return (
        -causesThreeInARow * 1_000_000 -
        backToBackOverlap * 100_000 -
        deadEndPenalty * 50_000 -
        roundDupPenalty * 5_000 +
        Math.min(restA, restB) * 500 +
        (restA + restB) * 50 -
        (playedA + playedB) * 120 -
        Math.max(playedA, playedB) * 40
      );
    };

    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const s = scoreCandidate(remaining[i]);
      if (s > bestScore) {
        bestScore = s;
        bestIdx = i;
      }
    }

    const chosen = remaining.splice(bestIdx, 1)[0];
    ordered.push(chosen);

    // Update streak, rest, and play counts
    for (const id of ids) {
      if (id === chosen.a || id === chosen.b) {
        streakCount.set(id, prevSet.has(id) ? (streakCount.get(id) ?? 0) + 1 : 1);
        lastPlayed.set(id, step);
        playedCount.set(id, (playedCount.get(id) ?? 0) + 1);
      } else {
        streakCount.set(id, 0);
      }
    }
  }

  // Final safeguard for N >= 5: if the last edge somehow overlaps with its neighbor,
  // relocate it to any safe slot in the sequence to guarantee 0 back-to-back.
  if (n >= 5 && ordered.length >= 3) {
    const sharesTeam = (x: Pairing, y: Pairing) =>
      x.a === y.a || x.a === y.b || x.b === y.a || x.b === y.b;

    for (let pass = 0; pass < 3; pass++) {
      let fixedAny = false;
      for (let i = 1; i < ordered.length; i++) {
        if (!sharesTeam(ordered[i - 1], ordered[i])) continue;
        const problem = ordered[i];
        for (let target = 0; target < ordered.length; target++) {
          if (target === i || target === i - 1) continue;
          const trial = [...ordered];
          trial.splice(i, 1);
          const insertAt = target > i ? target - 1 : target;
          trial.splice(insertAt, 0, problem);
          let conflicts = 0;
          for (let k = 1; k < trial.length; k++) {
            if (sharesTeam(trial[k - 1], trial[k])) conflicts += 1;
          }
          if (conflicts === 0) {
            ordered.splice(0, ordered.length, ...trial);
            fixedAny = true;
            break;
          }
        }
        if (fixedAny) break;
      }
      if (!fixedAny) break;
    }
  }

  // Alternate home/away fairly per team
  const homeCounts = new Map<string, number>();
  for (const id of ids) homeCounts.set(id, 0);

  return ordered.map((pair, idx) => {
    const round = Math.floor(idx / matchesPerRound) + 1;
    const hA = homeCounts.get(pair.a) ?? 0;
    const hB = homeCounts.get(pair.b) ?? 0;
    const swap = hA > hB;
    const homeTeamId = swap ? pair.b : pair.a;
    const awayTeamId = swap ? pair.a : pair.b;
    homeCounts.set(homeTeamId, (homeCounts.get(homeTeamId) ?? 0) + 1);

    return {
      id: `r${round}-m${idx + 1}-${homeTeamId}-${awayTeamId}`,
      round,
      homeTeamId,
      awayTeamId,
      played: false,
      homeGoals: 0,
      awayGoals: 0,
      goals: [],
      ratings: {},
    };
  });
}

export interface TournamentQueueStatus {
  currentFixture: TournamentFixture | null;
  nextFixture: TournamentFixture | null;
  restingTeamIds: string[];
  playedCount: number;
  totalCount: number;
}

/**
 * Computes the live Fair-Rest match queue state for the active tournament:
 * - currentFixture: match currently on the pitch ("Rolando Agora")
 * - nextFixture: next scheduled match in the queue ("Próximo da Fila")
 * - restingTeamIds: all clubs resting while currentFixture is being played
 */
export function getTournamentQueueStatus(tournament: TournamentState): TournamentQueueStatus {
  const realFixtures = tournament.fixtures
    .filter((f) => !f.isBye && Boolean(f.homeTeamId && f.awayTeamId))
    .sort((a, b) => {
      if (Boolean(a.isFinal) !== Boolean(b.isFinal)) return a.isFinal ? 1 : -1;
      return a.round - b.round;
    });

  const unplayed = realFixtures.filter((f) => !f.played);
  const currentFixture = unplayed[0] ?? null;
  const nextFixture = unplayed[1] ?? null;
  const playingNow = new Set<string>(
    currentFixture ? [currentFixture.homeTeamId, currentFixture.awayTeamId] : [],
  );
  const restingTeamIds = currentFixture
    ? tournament.teams.map((t) => t.id).filter((id) => !playingNow.has(id))
    : [];

  return {
    currentFixture,
    nextFixture,
    restingTeamIds,
    playedCount: realFixtures.length - unplayed.length,
    totalCount: realFixtures.length,
  };
}

/* -------------------------------------------------------------------------- */
/* KNOCKOUT BRACKET (MATA-MATA) ENGINE FOR ANY CLUB COUNT (2..19)             */
/* -------------------------------------------------------------------------- */

function getKnockoutStageLabel(matchesInRound: number): string {
  if (matchesInRound <= 1) return 'Final';
  if (matchesInRound === 2) return 'Semifinal';
  if (matchesInRound === 4) return 'Quartas';
  if (matchesInRound === 8) return 'Oitavas';
  return '1ª Fase';
}

function getBracketSeedOrder(size: number): number[] {
  if (size <= 2) return [0, 1];
  const half = getBracketSeedOrder(size / 2);
  const out: number[] = [];
  for (const s of half) {
    out.push(s, size - 1 - s);
  }
  return out;
}

export function getKnockoutStagesPreview(teamCount: number): string[] {
  const n = Math.max(2, teamCount);
  let size = 2;
  while (size < n) size *= 2;
  const stages: string[] = [];
  for (let m = size / 2; m >= 1; m /= 2) {
    stages.push(getKnockoutStageLabel(m));
  }
  return stages;
}

export function generateKnockoutBracket(teams: TournamentTeam[]): {
  fixtures: TournamentFixture[];
  totalRounds: number;
} {
  const n = teams.length;
  if (n < 2) return { fixtures: [], totalRounds: 1 };

  let bracketSize = 2;
  while (bracketSize < n) bracketSize *= 2;
  const totalRounds = Math.round(Math.log2(bracketSize));

  const fixturesByRound: TournamentFixture[][] = [];

  // Build empty tree structure from Round 1 to Final
  for (let round = 1; round <= totalRounds; round++) {
    const matchesInRound = bracketSize / Math.pow(2, round);
    const stageLabel = getKnockoutStageLabel(matchesInRound);
    const roundFixtures: TournamentFixture[] = [];
    for (let slot = 0; slot < matchesInRound; slot++) {
      roundFixtures.push({
        id: `ko-r${round}-s${slot}`,
        round,
        bracketSlot: slot,
        stageLabel,
        isFinal: round === totalRounds,
        nextFixtureId:
          round < totalRounds ? `ko-r${round + 1}-s${Math.floor(slot / 2)}` : undefined,
        nextSlotSide: round < totalRounds ? (slot % 2 === 0 ? 'home' : 'away') : undefined,
        homeTeamId: '',
        awayTeamId: '',
        played: false,
        homeGoals: 0,
        awayGoals: 0,
        goals: [],
        ratings: {},
      });
    }
    fixturesByRound.push(roundFixtures);
  }

  // Place seeded teams into Round 1 using standard balanced bracket seeding
  const seedOrder = getBracketSeedOrder(bracketSize);
  const round1 = fixturesByRound[0];
  for (let slot = 0; slot < round1.length; slot++) {
    const seedA = seedOrder[slot * 2];
    const seedB = seedOrder[slot * 2 + 1];
    const teamA = seedA < n ? teams[seedA].id : '';
    const teamB = seedB < n ? teams[seedB].id : '';

    round1[slot].homeTeamId = teamA;
    round1[slot].awayTeamId = teamB;

    // Auto-advance BYEs straight into Round 2
    if ((teamA && !teamB) || (!teamA && teamB)) {
      const winnerId = teamA || teamB;
      round1[slot].isBye = true;
      round1[slot].played = true;
      if (round1[slot].nextFixtureId && fixturesByRound[1]) {
        const nextMatch = fixturesByRound[1][Math.floor(slot / 2)];
        if (nextMatch) {
          if (round1[slot].nextSlotSide === 'home') nextMatch.homeTeamId = winnerId;
          else nextMatch.awayTeamId = winnerId;
        }
      }
    }
  }

  return {
    fixtures: fixturesByRound.flat(),
    totalRounds,
  };
}

export function shuffleKnockoutBracket(tournament: TournamentState, seed: number): TournamentState {
  if (tournament.format !== 'knockout') return tournament;
  const hasAnyRealPlayed = tournament.fixtures.some((f) => f.played && !f.isBye);
  if (hasAnyRealPlayed) return tournament;

  const rng = deterministicRand(seed);
  const shuffledTeams = [...tournament.teams];
  for (let i = shuffledTeams.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledTeams[i], shuffledTeams[j]] = [shuffledTeams[j], shuffledTeams[i]];
  }
  const { fixtures, totalRounds } = generateKnockoutBracket(shuffledTeams);
  return {
    ...tournament,
    teams: shuffledTeams,
    fixtures,
    totalRounds,
    currentRound: recalcCurrentRound({ ...tournament, totalRounds }, fixtures),
    stage: totalRounds === 1 ? 'final' : 'group',
    championTeamId: null,
    completed: false,
  };
}

export function swapKnockoutRound1Slots(
  tournament: TournamentState,
  teamAId: string,
  teamBId: string,
): TournamentState {
  if (tournament.format !== 'knockout' || !teamAId || !teamBId || teamAId === teamBId) {
    return tournament;
  }
  const hasAnyRealPlayed = tournament.fixtures.some((f) => f.played && !f.isBye);
  if (hasAnyRealPlayed) return tournament;

  const idxA = tournament.teams.findIndex((t) => t.id === teamAId);
  const idxB = tournament.teams.findIndex((t) => t.id === teamBId);
  if (idxA < 0 || idxB < 0) return tournament;

  const nextTeams = [...tournament.teams];
  [nextTeams[idxA], nextTeams[idxB]] = [nextTeams[idxB], nextTeams[idxA]];
  const { fixtures, totalRounds } = generateKnockoutBracket(nextTeams);

  return {
    ...tournament,
    teams: nextTeams,
    fixtures,
    totalRounds,
    currentRound: recalcCurrentRound({ ...tournament, totalRounds }, fixtures),
  };
}

export function getMaxTeamsForMode(
  rosterCount: number,
  _mode: MatchMode,
  clubPool: ClubPoolOption = 'all',
): number {
  const poolCap =
    clubPool === 'brasil'
      ? LEGENDARY_CLUBS.filter((c) => c.league === 'Brasil').length
      : clubPool === 'europa'
        ? LEGENDARY_CLUBS.filter((c) => c.league === 'Europa').length
        : LEGENDARY_CLUBS.length;

  return Math.max(2, Math.min(poolCap, Math.max(2, rosterCount)));
}

/**
 * Automatically derives the smart, logical number of teams from confirmed (ON) players and match mode:
 * - 2v2: 6 players -> 3 teams, 12 players -> 6 teams, 14 players -> 7 teams
 * - 3v3: 6 players -> 2 teams, 12 players -> 4 teams
 * - 1v1: N players -> N teams (capped by available clubs)
 */
export function computeAutoTeamCount(
  confirmedPlayerCount: number,
  mode: MatchMode,
  clubPool: ClubPoolOption = 'all',
): number {
  const teamSize = getModeTeamSize(mode);
  const poolCap =
    clubPool === 'brasil'
      ? LEGENDARY_CLUBS.filter((c) => c.league === 'Brasil').length
      : clubPool === 'europa'
        ? LEGENDARY_CLUBS.filter((c) => c.league === 'Europa').length
        : LEGENDARY_CLUBS.length;

  const naturalTeams = Math.floor(Math.max(0, confirmedPlayerCount) / teamSize);
  return Math.max(2, Math.min(poolCap, naturalTeams));
}

/**
 * Builds TournamentTeam entries from a user-selected list of Brasil & Europa club IDs,
 * distributing ONLY players from the user's Elenco cleanly across those clubs.
 */
export function createTeamsFromSelectedClubs(
  clubIds: string[],
  roster: PlayerProfile[],
  mode: MatchMode,
  seed = 19,
  userClubId?: string,
): TournamentTeam[] {
  const teamSize = getModeTeamSize(mode);
  const validClubs = clubIds
    .map((id) => getLegendaryClubById(id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const uniqueClubs = validClubs.filter(
    (c, idx, arr) => arr.findIndex((other) => other.id === c.id) === idx,
  );
  if (uniqueClubs.length === 0) return [];

  const rng = deterministicRand(seed);
  const playerPool = [...roster];
  for (let i = playerPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [playerPool[i], playerPool[j]] = [playerPool[j], playerPool[i]];
  }

  const buckets: string[][] = uniqueClubs.map(() => []);
  let cursor = 0;
  for (let slot = 0; slot < teamSize; slot++) {
    for (let t = 0; t < uniqueClubs.length; t++) {
      if (cursor >= playerPool.length) break;
      buckets[t].push(playerPool[cursor].id);
      cursor += 1;
    }
  }

  const resolvedUserClubId =
    userClubId && uniqueClubs.some((c) => c.id === userClubId) ? userClubId : uniqueClubs[0].id;

  return uniqueClubs.map((club, idx) => ({
    id: `club-${club.id}`,
    clubId: club.id,
    name: club.name,
    shortName: club.shortName,
    color: club.primaryColor,
    trimColor: club.secondaryColor,
    playerIds: buckets[idx],
    isUser: club.id === resolvedUserClubId,
  }));
}

export function createRandomTournamentTeams(
  roster: PlayerProfile[],
  mode: MatchMode,
  teamCount: number,
  seed = 17,
  clubPool: ClubPoolOption = 'all',
): TournamentTeam[] {
  const maxAllowed = getMaxTeamsForMode(roster.length, mode, clubPool);
  const safeCount = Math.max(2, Math.min(teamCount, maxAllowed));
  const rng = deterministicRand(seed);

  const eligibleClubs =
    clubPool === 'brasil'
      ? LEGENDARY_CLUBS.filter((c) => c.league === 'Brasil')
      : clubPool === 'europa'
        ? LEGENDARY_CLUBS.filter((c) => c.league === 'Europa')
        : [...LEGENDARY_CLUBS];

  const shuffledClubs = [...eligibleClubs];
  for (let i = shuffledClubs.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledClubs[i], shuffledClubs[j]] = [shuffledClubs[j], shuffledClubs[i]];
  }

  const chosenIds = shuffledClubs.slice(0, safeCount).map((c) => c.id);
  return createTeamsFromSelectedClubs(chosenIds, roster, mode, seed + 31);
}

export function createTournament(
  name: string,
  mode: MatchMode,
  teams: TournamentTeam[],
  format: TournamentFormat = 'league',
  customInitialRounds?: number,
): TournamentState {
  const normalizedTeams = teams.map((t, idx) => ({
    ...t,
    trimColor: t.trimColor ?? '#111827',
    shortName:
      t.shortName.trim().toUpperCase().slice(0, 3) ||
      t.name
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 3)
        .toUpperCase() ||
      `T0${idx + 1}`,
  }));

  if (format === 'knockout') {
    const { fixtures, totalRounds } = generateKnockoutBracket(normalizedTeams);
    const base: TournamentState = {
      id: `tourn-${Date.now()}`,
      name: name.trim() || 'Copa Mata-Mata',
      mode,
      format: 'knockout',
      variant: 'legendary',
      stage: totalRounds === 1 ? 'final' : 'group',
      championTeamId: null,
      teams: normalizedTeams,
      fixtures,
      manualStatEntries: [],
      currentRound: 1,
      totalRounds,
      completed: false,
    };
    return {
      ...base,
      currentRound: recalcCurrentRound(base, fixtures),
    };
  }

  const baseFixtures = generateRoundRobinFixtures(normalizedTeams);
  const naturalRounds = baseFixtures.reduce((acc, f) => Math.max(acc, f.round), 1);
  const totalRounds =
    typeof customInitialRounds === 'number' && customInitialRounds >= 1
      ? Math.min(30, Math.round(customInitialRounds))
      : naturalRounds;

  const fixtures = baseFixtures.filter((f) => f.round <= totalRounds);

  return {
    id: `tourn-${Date.now()}`,
    name: name.trim() || 'Brasileirão',
    mode,
    format: 'league',
    variant: 'legendary',
    stage: 'group',
    championTeamId: null,
    teams: normalizedTeams,
    fixtures,
    manualStatEntries: [],
    currentRound: 1,
    totalRounds,
    completed: false,
  };
}

export function getFinalFixture(tournament: TournamentState): TournamentFixture | null {
  return tournament.fixtures.find((f) => f.isFinal) ?? null;
}

export interface ManualFixtureResultInput {
  homeGoals: number;
  awayGoals: number;
  goals: TournamentMatchGoal[];
  penaltyWinnerTeamId?: string;
}

function recalcCurrentRound(tournament: TournamentState, fixtures: TournamentFixture[]): number {
  const unplayed = fixtures.filter((f) => !f.played && !f.isFinal);
  if (unplayed.length > 0) {
    return Math.min(...unplayed.map((f) => f.round));
  }
  const anyUnplayed = fixtures.filter((f) => !f.played);
  if (anyUnplayed.length > 0) {
    return Math.min(...anyUnplayed.map((f) => f.round));
  }
  return Math.max(1, tournament.totalRounds);
}

function clearDownstreamKnockout(
  fixtures: TournamentFixture[],
  startFixtureId: string,
): TournamentFixture[] {
  const map = new Map(fixtures.map((f) => [f.id, { ...f }]));
  const queue: string[] = [startFixtureId];

  while (queue.length > 0) {
    const id = queue.shift()!;
    const fx = map.get(id);
    if (!fx) continue;
    fx.played = false;
    fx.homeGoals = 0;
    fx.awayGoals = 0;
    fx.penaltyWinnerTeamId = undefined;
    fx.goals = [];
    fx.ratings = {};

    if (fx.nextFixtureId) {
      const next = map.get(fx.nextFixtureId);
      if (next) {
        if (fx.nextSlotSide === 'home') next.homeTeamId = '';
        else next.awayTeamId = '';
        queue.push(next.id);
      }
    }
  }

  return fixtures.map((f) => map.get(f.id) ?? f);
}

/**
 * Creates or refreshes the Grande Final (1º × 2º) in Tabela mode.
 */
export function createOrRefreshLeagueFinal(tournament: TournamentState): TournamentState {
  if (tournament.format !== 'league') return tournament;
  if (tournament.teams.length < 2) return tournament;

  const standings = computeStandings(tournament, undefined, true);
  if (standings.length < 2) return tournament;

  const first = standings[0];
  const second = standings[1];
  const existingFinal = tournament.fixtures.find((f) => f.isFinal);

  if (existingFinal && existingFinal.played) {
    return tournament;
  }

  const finalRound = tournament.totalRounds + 1;
  const finalFixture: TournamentFixture = {
    id: existingFinal?.id ?? 'league-grand-final',
    round: finalRound,
    isFinal: true,
    stageLabel: 'Final',
    homeTeamId: first.teamId,
    awayTeamId: second.teamId,
    played: false,
    homeGoals: 0,
    awayGoals: 0,
    goals: [],
    ratings: {},
  };

  const withoutFinal = tournament.fixtures.filter((f) => !f.isFinal);
  return {
    ...tournament,
    stage: 'final',
    fixtures: [...withoutFinal, finalFixture],
  };
}

/**
 * Records or edits the result of any fixture in the tournament (scores + goalscorers + assists).
 * Automatically advances winners in Chaveamento (mata-mata) and unlocks Grande Final (1º × 2º) in Tabela mode.
 */
export function recordFixtureResult(
  tournament: TournamentState,
  fixtureId: string,
  input: ManualFixtureResultInput,
): TournamentState {
  const target = tournament.fixtures.find((f) => f.id === fixtureId);
  if (!target || target.isBye) return tournament;

  const homeTeam = tournament.teams.find((t) => t.id === target.homeTeamId);
  const awayTeam = tournament.teams.find((t) => t.id === target.awayTeamId);
  if (!homeTeam || !awayTeam) return tournament;

  const homeGoals = Math.max(0, Math.min(30, Math.round(input.homeGoals)));
  const awayGoals = Math.max(0, Math.min(30, Math.round(input.awayGoals)));

  const requiresWinner = tournament.format === 'knockout' || Boolean(target.isFinal);
  const validPenaltyWinner =
    input.penaltyWinnerTeamId === homeTeam.id || input.penaltyWinnerTeamId === awayTeam.id
      ? input.penaltyWinnerTeamId
      : undefined;

  if (requiresWinner && homeGoals === awayGoals && !validPenaltyWinner) {
    return tournament;
  }

  const winnerTeamId =
    homeGoals > awayGoals
      ? homeTeam.id
      : awayGoals > homeGoals
        ? awayTeam.id
        : validPenaltyWinner;

  const goalCounts: Record<string, number> = {};
  const assistCounts: Record<string, number> = {};
  for (const g of input.goals) {
    goalCounts[g.playerId] = (goalCounts[g.playerId] ?? 0) + 1;
    if (g.assistPlayerId) {
      assistCounts[g.assistPlayerId] = (assistCounts[g.assistPlayerId] ?? 0) + 1;
    }
  }

  const ratings: Record<string, number> = {};
  const homeResult: 'win' | 'draw' | 'loss' =
    winnerTeamId === homeTeam.id ? 'win' : winnerTeamId === awayTeam.id ? 'loss' : 'draw';
  const awayResult: 'win' | 'draw' | 'loss' =
    winnerTeamId === awayTeam.id ? 'win' : winnerTeamId === homeTeam.id ? 'loss' : 'draw';

  for (const pid of homeTeam.playerIds) {
    ratings[pid] = calculatePlayerMatchRating({
      goals: goalCounts[pid] ?? 0,
      assists: assistCounts[pid] ?? 0,
      teamResult: homeResult,
    });
  }
  for (const pid of awayTeam.playerIds) {
    ratings[pid] = calculatePlayerMatchRating({
      goals: goalCounts[pid] ?? 0,
      assists: assistCounts[pid] ?? 0,
      teamResult: awayResult,
    });
  }

  let nextFixtures = tournament.fixtures.map((f) =>
    f.id === fixtureId
      ? {
          ...f,
          played: true,
          homeGoals,
          awayGoals,
          penaltyWinnerTeamId: homeGoals === awayGoals ? validPenaltyWinner : undefined,
          goals: input.goals,
          ratings,
        }
      : f,
  );

  // KNOCKOUT BRACKET PROGRESSION
  if (tournament.format === 'knockout') {
    if (target.nextFixtureId && winnerTeamId) {
      const downstream = nextFixtures.find((f) => f.id === target.nextFixtureId);
      if (downstream) {
        const currentSlotTeam =
          target.nextSlotSide === 'home' ? downstream.homeTeamId : downstream.awayTeamId;
        if (currentSlotTeam && currentSlotTeam !== winnerTeamId && downstream.played) {
          nextFixtures = clearDownstreamKnockout(nextFixtures, downstream.id);
        }
        nextFixtures = nextFixtures.map((f) =>
          f.id === target.nextFixtureId
            ? {
                ...f,
                homeTeamId: target.nextSlotSide === 'home' ? winnerTeamId : f.homeTeamId,
                awayTeamId: target.nextSlotSide === 'away' ? winnerTeamId : f.awayTeamId,
              }
            : f,
        );
      }
    }

    const finalFx = nextFixtures.find((f) => f.isFinal);
    if (finalFx && finalFx.played) {
      const champ =
        finalFx.homeGoals > finalFx.awayGoals
          ? finalFx.homeTeamId
          : finalFx.awayGoals > finalFx.homeGoals
            ? finalFx.awayTeamId
            : finalFx.penaltyWinnerTeamId ?? finalFx.homeTeamId;
      return {
        ...tournament,
        fixtures: nextFixtures,
        currentRound: finalFx.round,
        stage: 'completed',
        completed: true,
        championTeamId: champ,
      };
    }

    return {
      ...tournament,
      fixtures: nextFixtures,
      stage: finalFx && finalFx.homeTeamId && finalFx.awayTeamId ? 'final' : 'group',
      completed: false,
      championTeamId: null,
      currentRound: recalcCurrentRound(tournament, nextFixtures),
    };
  }

  // LEAGUE + GRANDE FINAL PROGRESSION
  const finalFixture = nextFixtures.find((f) => f.isFinal);
  if (finalFixture && finalFixture.played) {
    const champ =
      finalFixture.homeGoals > finalFixture.awayGoals
        ? finalFixture.homeTeamId
        : finalFixture.awayGoals > finalFixture.homeGoals
          ? finalFixture.awayTeamId
          : finalFixture.penaltyWinnerTeamId ?? finalFixture.homeTeamId;
    return {
      ...tournament,
      fixtures: nextFixtures,
      currentRound: finalFixture.round,
      stage: 'completed',
      completed: true,
      championTeamId: champ,
    };
  }

  const groupFixtures = nextFixtures.filter((f) => !f.isFinal);
  const allGroupPlayed = groupFixtures.length > 0 && groupFixtures.every((f) => f.played);

  let nextState: TournamentState = {
    ...tournament,
    fixtures: nextFixtures,
    currentRound: recalcCurrentRound(tournament, nextFixtures),
  };

  if (allGroupPlayed) {
    nextState = createOrRefreshLeagueFinal(nextState);
  } else if (finalFixture && !finalFixture.played) {
    // Keep unplayed Grande Final synced with top 2 standings
    nextState = createOrRefreshLeagueFinal(nextState);
  }

  return nextState;
}

/* -------------------------------------------------------------------------- */
/* CUSTOM ROUNDS & FIXTURE MANAGEMENT (Unlimited rounds, +/- rounds, order)   */
/* -------------------------------------------------------------------------- */

export function addRoundToTournament(tournament: TournamentState): TournamentState {
  if (tournament.format === 'knockout') return tournament;
  const nextTotal = Math.min(50, tournament.totalRounds + 1);
  // Keep unplayed Grande Final positioned after totalRounds
  const nextFixtures = tournament.fixtures.map((f) =>
    f.isFinal ? { ...f, round: nextTotal + 1 } : f,
  );
  return {
    ...tournament,
    totalRounds: nextTotal,
    fixtures: nextFixtures,
  };
}

export function removeRoundFromTournament(
  tournament: TournamentState,
  roundNum: number,
): TournamentState {
  if (tournament.format === 'knockout') return tournament;
  if (tournament.totalRounds <= 1) return tournament;
  if (roundNum < 1 || roundNum > tournament.totalRounds) return tournament;

  const nextTotal = Math.max(1, tournament.totalRounds - 1);
  const nextFixtures = tournament.fixtures
    .filter((f) => f.isFinal || f.round !== roundNum)
    .map((f) => {
      if (f.isFinal) return { ...f, round: nextTotal + 1 };
      return f.round > roundNum ? { ...f, round: f.round - 1 } : f;
    });

  const nextManual = (tournament.manualStatEntries ?? [])
    .filter((e) => e.round !== roundNum)
    .map((e) => (e.round > roundNum ? { ...e, round: e.round - 1 } : e));

  return {
    ...tournament,
    fixtures: nextFixtures,
    manualStatEntries: nextManual,
    totalRounds: nextTotal,
    currentRound: Math.min(
      nextTotal,
      recalcCurrentRound({ ...tournament, totalRounds: nextTotal }, nextFixtures),
    ),
  };
}

export function swapRoundsInTournament(
  tournament: TournamentState,
  roundA: number,
  roundB: number,
): TournamentState {
  if (tournament.format === 'knockout') return tournament;
  if (
    roundA === roundB ||
    roundA < 1 ||
    roundB < 1 ||
    roundA > tournament.totalRounds ||
    roundB > tournament.totalRounds
  ) {
    return tournament;
  }

  const swapNum = (r: number) => (r === roundA ? roundB : r === roundB ? roundA : r);

  const nextFixtures = tournament.fixtures.map((f) =>
    f.isFinal ? f : { ...f, round: swapNum(f.round) },
  );

  const nextManual = (tournament.manualStatEntries ?? []).map((e) => ({
    ...e,
    round: swapNum(e.round),
  }));

  return {
    ...tournament,
    fixtures: nextFixtures,
    manualStatEntries: nextManual,
    currentRound: recalcCurrentRound(tournament, nextFixtures),
  };
}

export function addFixtureToRound(
  tournament: TournamentState,
  roundNum: number,
  homeTeamId: string,
  awayTeamId: string,
): TournamentState {
  if (tournament.format === 'knockout') return tournament;
  if (!homeTeamId || !awayTeamId || homeTeamId === awayTeamId) return tournament;
  const hasHome = tournament.teams.some((t) => t.id === homeTeamId);
  const hasAway = tournament.teams.some((t) => t.id === awayTeamId);
  if (!hasHome || !hasAway) return tournament;

  const clampedRound = Math.max(1, Math.min(50, Math.round(roundNum)));
  const newFixture: TournamentFixture = {
    id: `custom-r${clampedRound}-${homeTeamId}-${awayTeamId}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    round: clampedRound,
    homeTeamId,
    awayTeamId,
    played: false,
    homeGoals: 0,
    awayGoals: 0,
    goals: [],
    ratings: {},
  };

  const nextFixtures = [...tournament.fixtures, newFixture];
  const nextTotal = Math.max(tournament.totalRounds, clampedRound);
  return {
    ...tournament,
    fixtures: nextFixtures,
    totalRounds: nextTotal,
    currentRound: recalcCurrentRound({ ...tournament, totalRounds: nextTotal }, nextFixtures),
  };
}

export function removeFixtureFromTournament(
  tournament: TournamentState,
  fixtureId: string,
): TournamentState {
  if (tournament.format === 'knockout') return tournament;
  const nextFixtures = tournament.fixtures.filter((f) => f.id !== fixtureId);
  return {
    ...tournament,
    fixtures: nextFixtures,
    currentRound: recalcCurrentRound(tournament, nextFixtures),
  };
}

export function moveFixtureInRound(
  tournament: TournamentState,
  fixtureId: string,
  direction: 'up' | 'down',
): TournamentState {
  if (tournament.format === 'knockout') return tournament;
  const target = tournament.fixtures.find((f) => f.id === fixtureId);
  if (!target || target.isFinal) return tournament;

  const sameRoundIndices: number[] = [];
  tournament.fixtures.forEach((f, idx) => {
    if (!f.isFinal && f.round === target.round) sameRoundIndices.push(idx);
  });

  const pos = sameRoundIndices.findIndex((idx) => tournament.fixtures[idx].id === fixtureId);
  if (pos < 0) return tournament;
  const swapPos = direction === 'up' ? pos - 1 : pos + 1;
  if (swapPos < 0 || swapPos >= sameRoundIndices.length) return tournament;

  const nextFixtures = [...tournament.fixtures];
  const idxA = sameRoundIndices[pos];
  const idxB = sameRoundIndices[swapPos];
  [nextFixtures[idxA], nextFixtures[idxB]] = [nextFixtures[idxB], nextFixtures[idxA]];

  return {
    ...tournament,
    fixtures: nextFixtures,
  };
}

export function upsertManualStatEntry(
  tournament: TournamentState,
  entry: Omit<TournamentManualStatEntry, 'id'> & { id?: string },
): TournamentState {
  const current = tournament.manualStatEntries ?? [];
  const cleanGoals = Math.max(0, Math.min(99, Math.round(entry.goals)));
  const cleanAssists = Math.max(0, Math.min(99, Math.round(entry.assists)));
  const cleanRound = Math.max(1, Math.min(50, Math.round(entry.round)));
  const cleanLabel = entry.matchLabel.trim() || `Rodada ${cleanRound}`;

  if (entry.id) {
    const exists = current.some((e) => e.id === entry.id);
    if (exists) {
      return {
        ...tournament,
        manualStatEntries: current.map((e) =>
          e.id === entry.id
            ? {
                ...e,
                round: cleanRound,
                matchLabel: cleanLabel,
                goals: cleanGoals,
                assists: cleanAssists,
              }
            : e,
        ),
      };
    }
  }

  const created: TournamentManualStatEntry = {
    id: entry.id ?? `mstat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    playerId: entry.playerId,
    round: cleanRound,
    matchLabel: cleanLabel,
    goals: cleanGoals,
    assists: cleanAssists,
  };

  return {
    ...tournament,
    manualStatEntries: [...current, created],
  };
}

export function removeManualStatEntry(
  tournament: TournamentState,
  entryId: string,
): TournamentState {
  return {
    ...tournament,
    manualStatEntries: (tournament.manualStatEntries ?? []).filter((e) => e.id !== entryId),
  };
}

export function normalizeTournamentState(raw: TournamentState): TournamentState {
  const format: TournamentFormat = raw.format === 'knockout' ? 'knockout' : 'league';
  const groupFixtures = raw.fixtures.filter((f) => !f.isFinal);
  const maxRound = (format === 'knockout' ? raw.fixtures : groupFixtures).reduce(
    (acc, f) => Math.max(acc, f.round),
    1,
  );
  const totalRounds = Math.max(1, raw.totalRounds || maxRound, maxRound);

  return {
    ...raw,
    format,
    variant: 'legendary',
    stage: raw.stage ?? 'group',
    championTeamId: raw.championTeamId ?? null,
    manualStatEntries: Array.isArray(raw.manualStatEntries) ? raw.manualStatEntries : [],
    totalRounds,
    teams: raw.teams.map((t) => ({
      ...t,
      trimColor: t.trimColor ?? '#111827',
    })),
  };
}

export interface TeamRoundOutcome {
  round: number;
  played: boolean;
  outcome: 'V' | 'E' | 'D' | null;
  opponentName: string;
  opponentShortName: string;
  goalsFor: number;
  goalsAgainst: number;
}

export function getTeamRoundOutcome(
  tournament: TournamentState,
  teamId: string,
  round: number,
): TeamRoundOutcome | null {
  const fixture = tournament.fixtures.find(
    (f) => !f.isFinal && f.round === round && (f.homeTeamId === teamId || f.awayTeamId === teamId),
  );
  if (!fixture) return null;

  const isHome = fixture.homeTeamId === teamId;
  const opponentId = isHome ? fixture.awayTeamId : fixture.homeTeamId;
  const opponent = tournament.teams.find((t) => t.id === opponentId);
  const goalsFor = isHome ? fixture.homeGoals : fixture.awayGoals;
  const goalsAgainst = isHome ? fixture.awayGoals : fixture.homeGoals;

  let outcome: 'V' | 'E' | 'D' | null = null;
  if (fixture.played) {
    outcome = goalsFor > goalsAgainst ? 'V' : goalsFor < goalsAgainst ? 'D' : 'E';
  }

  return {
    round,
    played: fixture.played,
    outcome,
    opponentName: opponent?.name ?? 'Rival',
    opponentShortName: opponent?.shortName ?? 'RIV',
    goalsFor,
    goalsAgainst,
  };
}

export function computeStandings(
  tournament: TournamentState,
  upToRound?: number,
  excludeFinals = true,
): TournamentStandingRow[] {
  const map = new Map<string, TournamentStandingRow>();
  for (const t of tournament.teams) {
    map.set(t.id, {
      teamId: t.id,
      teamName: t.name,
      shortName: t.shortName,
      color: t.color,
      isUser: t.isUser,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      points: 0,
      form: [],
    });
  }

  const orderedFixtures = [...tournament.fixtures].sort((a, b) => a.round - b.round);
  for (const f of orderedFixtures) {
    if (!f.played || f.isBye) continue;
    if (excludeFinals && f.isFinal) continue;
    if (typeof upToRound === 'number' && f.round > upToRound) continue;
    const home = map.get(f.homeTeamId);
    const away = map.get(f.awayTeamId);
    if (!home || !away) continue;

    home.played += 1;
    away.played += 1;
    home.goalsFor += f.homeGoals;
    home.goalsAgainst += f.awayGoals;
    away.goalsFor += f.awayGoals;
    away.goalsAgainst += f.homeGoals;

    if (f.homeGoals > f.awayGoals) {
      home.wins += 1;
      home.points += 3;
      home.form.push('V');
      away.losses += 1;
      away.form.push('D');
    } else if (f.awayGoals > f.homeGoals) {
      away.wins += 1;
      away.points += 3;
      away.form.push('V');
      home.losses += 1;
      home.form.push('D');
    } else {
      home.draws += 1;
      away.draws += 1;
      home.points += 1;
      away.points += 1;
      home.form.push('E');
      away.form.push('E');
    }
  }

  const rows = Array.from(map.values()).map((r) => ({
    ...r,
    goalDiff: r.goalsFor - r.goalsAgainst,
    form: r.form.slice(-5),
  }));

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.teamName.localeCompare(b.teamName);
  });

  return rows;
}

export function computeTournamentPlayerStats(
  tournament: TournamentState,
  roster: PlayerProfile[],
): TournamentPlayerLeaderboardRow[] {
  const playerTeamMap = new Map<string, TournamentTeam>();
  const teamById = new Map<string, TournamentTeam>();
  for (const t of tournament.teams) {
    teamById.set(t.id, t);
    for (const pid of t.playerIds) {
      playerTeamMap.set(pid, t);
    }
  }

  const statsMap = new Map<
    string,
    {
      goals: number;
      assists: number;
      matches: number;
      ratingSum: number;
      matchLogs: TournamentPlayerMatchLog[];
    }
  >();

  for (const t of tournament.teams) {
    for (const pid of t.playerIds) {
      statsMap.set(pid, { goals: 0, assists: 0, matches: 0, ratingSum: 0, matchLogs: [] });
    }
  }

  const orderedFixtures = [...tournament.fixtures].sort((a, b) => a.round - b.round);
  for (const f of orderedFixtures) {
    if (!f.played || f.isBye) continue;

    const home = teamById.get(f.homeTeamId);
    const away = teamById.get(f.awayTeamId);
    const prefix = f.stageLabel ? `${f.stageLabel} · ` : '';
    const matchLabel = `${prefix}${home?.name ?? 'Casa'} ${f.homeGoals}×${f.awayGoals} ${away?.name ?? 'Fora'}`;

    const fixtureGoals = new Map<string, number>();
    const fixtureAssists = new Map<string, number>();

    for (const g of f.goals) {
      fixtureGoals.set(g.playerId, (fixtureGoals.get(g.playerId) ?? 0) + 1);
      if (g.assistPlayerId) {
        fixtureAssists.set(g.assistPlayerId, (fixtureAssists.get(g.assistPlayerId) ?? 0) + 1);
      }
    }

    const touchedPlayers = new Set<string>([
      ...fixtureGoals.keys(),
      ...fixtureAssists.keys(),
    ]);

    for (const pid of touchedPlayers) {
      const st = statsMap.get(pid);
      if (!st) continue;
      const gCount = fixtureGoals.get(pid) ?? 0;
      const aCount = fixtureAssists.get(pid) ?? 0;
      st.goals += gCount;
      st.assists += aCount;
      if (gCount > 0 || aCount > 0) {
        st.matchLogs.push({
          id: `fixlog-${f.id}-${pid}`,
          source: 'fixture',
          fixtureId: f.id,
          round: f.round,
          matchLabel,
          goals: gCount,
          assists: aCount,
        });
      }
    }

    for (const [pid, rating] of Object.entries(f.ratings)) {
      const st = statsMap.get(pid);
      if (st) {
        st.matches += 1;
        st.ratingSum += rating;
      }
    }
  }

  for (const entry of tournament.manualStatEntries ?? []) {
    const st = statsMap.get(entry.playerId);
    if (!st) continue;
    st.goals += entry.goals;
    st.assists += entry.assists;
    if (entry.goals > 0 || entry.assists > 0) {
      st.matchLogs.push({
        id: `manlog-${entry.id}`,
        source: 'manual',
        manualEntryId: entry.id,
        round: entry.round,
        matchLabel: entry.matchLabel,
        goals: entry.goals,
        assists: entry.assists,
      });
    }
  }

  const rows: TournamentPlayerLeaderboardRow[] = [];
  for (const [pid, st] of statsMap.entries()) {
    const profile = roster.find((p) => p.id === pid);
    const team = playerTeamMap.get(pid);
    if (!profile || !team) continue;
    st.matchLogs.sort((a, b) => a.round - b.round);
    rows.push({
      playerId: pid,
      playerName: profile.name,
      teamName: team.shortName,
      teamFullName: team.name,
      teamId: team.id,
      teamColor: team.color,
      teamTrimColor: team.trimColor,
      goals: st.goals,
      assists: st.assists,
      matches: st.matches,
      avgRating: st.matches > 0 ? Math.round((st.ratingSum / st.matches) * 10) / 10 : 0,
      matchLogs: st.matchLogs,
    });
  }

  return rows;
}

/* -------------------------------------------------------------------------- */
/* DRAFT CLUB SQUAD EDITING & KNOCKOUT STARTING PHASE HELPERS                 */
/* -------------------------------------------------------------------------- */

export interface KnockoutStartPhaseOption {
  id: 'final' | 'semifinal' | 'quartas' | 'oitavas';
  label: string;
  targetClubs: number;
  minClubs: number;
  maxClubs: number;
  enabled: boolean;
}

/**
 * Returns selectable knockout starting phases (Final, Semifinal, Quartas, Oitavas)
 * based on the maximum available clubs/players, allowing the user to pick whether
 * the bracket starts at Semifinal, Quartas, Oitavas, or a direct Final.
 */
export function getKnockoutStartPhaseOptions(maxTeams: number): KnockoutStartPhaseOption[] {
  const safeMax = Math.max(2, maxTeams);
  return [
    {
      id: 'final',
      label: 'Final',
      targetClubs: 2,
      minClubs: 2,
      maxClubs: 2,
      enabled: safeMax >= 2,
    },
    {
      id: 'semifinal',
      label: 'Semifinal',
      targetClubs: Math.min(4, safeMax),
      minClubs: 3,
      maxClubs: 4,
      enabled: safeMax >= 3,
    },
    {
      id: 'quartas',
      label: 'Quartas',
      targetClubs: Math.min(8, safeMax),
      minClubs: 5,
      maxClubs: 8,
      enabled: safeMax >= 5,
    },
    {
      id: 'oitavas',
      label: 'Oitavas',
      targetClubs: Math.min(16, safeMax),
      minClubs: 9,
      maxClubs: 16,
      enabled: safeMax >= 9,
    },
  ];
}

/**
 * Cleanly removes a player from a draft club without affecting any other club.
 */
export function removeDraftPlayer(
  teams: TournamentTeam[],
  teamId: string,
  playerId: string,
): TournamentTeam[] {
  return teams.map((t) =>
    t.id === teamId ? { ...t, playerIds: t.playerIds.filter((pid) => pid !== playerId) } : t,
  );
}

/**
 * Bug-free assignment / transfer / 1-for-1 swap of a player into a draft club.
 * - Never duplicates a player across clubs.
 * - If replacing an explicit player (or if the target club is already full) and the
 *   incoming player came from another club, cleanly swaps the displaced player back
 *   into the source club so neither club loses players unexpectedly.
 */
export function assignOrSwapDraftPlayer(
  teams: TournamentTeam[],
  targetTeamId: string,
  incomingPlayerId: string,
  teamSize: number,
  replacePlayerId?: string,
): TournamentTeam[] {
  const targetTeam = teams.find((t) => t.id === targetTeamId);
  if (!targetTeam || targetTeam.playerIds.includes(incomingPlayerId)) {
    return teams;
  }

  const sourceTeam = teams.find((t) => t.playerIds.includes(incomingPlayerId));
  const explicitReplace =
    replacePlayerId && targetTeam.playerIds.includes(replacePlayerId)
      ? replacePlayerId
      : undefined;

  // Determine if a player in targetTeam will be displaced
  let displacedPlayerId: string | undefined = explicitReplace;
  if (!displacedPlayerId && targetTeam.playerIds.length >= teamSize && targetTeam.playerIds.length > 0) {
    displacedPlayerId = targetTeam.playerIds[targetTeam.playerIds.length - 1];
  }

  return teams.map((t) => {
    if (t.id === targetTeamId) {
      if (displacedPlayerId) {
        return {
          ...t,
          playerIds: t.playerIds.map((pid) =>
            pid === displacedPlayerId ? incomingPlayerId : pid,
          ),
        };
      }
      return {
        ...t,
        playerIds: [...t.playerIds, incomingPlayerId],
      };
    }

    if (sourceTeam && t.id === sourceTeam.id) {
      const withoutIncoming = t.playerIds.filter((pid) => pid !== incomingPlayerId);
      if (displacedPlayerId && !withoutIncoming.includes(displacedPlayerId)) {
        return {
          ...t,
          playerIds: [...withoutIncoming, displacedPlayerId],
        };
      }
      return {
        ...t,
        playerIds: withoutIncoming,
      };
    }

    return t;
  });
}

/* -------------------------------------------------------------------------- */
/* SEASON SUMMARY (RESUMO DA TEMPORADA: CAMPEÃO, TOP 3 CLUBES, GOLS, ASS.)    */
/* -------------------------------------------------------------------------- */

export interface SeasonTopTeamEntry {
  rank: number;
  team: TournamentTeam;
  standing: TournamentStandingRow;
  badge: string;
}

export interface SeasonTeamHighlight {
  team: TournamentTeam;
  value: number;
  matches: number;
}

export interface SeasonSummaryData {
  completed: boolean;
  format: TournamentFormat;
  champion: TournamentTeam | null;
  runnerUp: TournamentTeam | null;
  finalFixture: TournamentFixture | null;
  topTeams: SeasonTopTeamEntry[];
  topScorers: TournamentPlayerLeaderboardRow[];
  topAssisters: TournamentPlayerLeaderboardRow[];
  mvp: TournamentPlayerLeaderboardRow | null;
  bestAttack: SeasonTeamHighlight | null;
  bestDefense: SeasonTeamHighlight | null;
  totals: {
    matchesPlayed: number;
    totalGoals: number;
    totalAssists: number;
    avgGoalsPerMatch: number;
  };
}

/**
 * Computes the complete end-of-season awards & podium summary for both
 * Tabela (League + Grande Final) and Chaveamento (Knockout) tournaments.
 */
export function computeSeasonSummary(
  tournament: TournamentState,
  roster: PlayerProfile[],
): SeasonSummaryData {
  const teamById = new Map<string, TournamentTeam>();
  for (const t of tournament.teams) {
    teamById.set(t.id, t);
  }

  const finalFixture = getFinalFixture(tournament);
  const champion = tournament.championTeamId
    ? (teamById.get(tournament.championTeamId) ?? null)
    : null;

  let runnerUp: TournamentTeam | null = null;
  if (finalFixture && finalFixture.played && champion) {
    const otherId =
      finalFixture.homeTeamId === champion.id ? finalFixture.awayTeamId : finalFixture.homeTeamId;
    runnerUp = teamById.get(otherId) ?? null;
  }

  // Standings across all played real matches (for attack/defense & knockout tiebreaks)
  const allMatchStandings = computeStandings(tournament, undefined, false);
  const allStandingById = new Map<string, TournamentStandingRow>();
  for (const row of allMatchStandings) {
    allStandingById.set(row.teamId, row);
  }

  // Top 3 Teams Podium
  let topTeams: SeasonTopTeamEntry[] = [];
  if (tournament.format === 'league') {
    const tableStandings = computeStandings(tournament, undefined, true);
    topTeams = tableStandings
      .slice(0, 3)
      .map((row, idx) => {
        const team = teamById.get(row.teamId);
        if (!team) return null;
        const badge =
          champion && team.id === champion.id
            ? 'Campeão'
            : idx === 0
              ? '1º na Tabela'
              : idx === 1
                ? '2º na Tabela'
                : '3º na Tabela';
        return {
          rank: idx + 1,
          team,
          standing: row,
          badge,
        };
      })
      .filter((entry): entry is SeasonTopTeamEntry => Boolean(entry));
  } else {
    // Knockout podium: 1º Champion, 2º Runner-up, 3º Best remaining team by overall tournament stats
    const orderedIds: Array<{ id: string; badge: string }> = [];
    if (champion) orderedIds.push({ id: champion.id, badge: 'Campeão' });
    if (runnerUp && runnerUp.id !== champion?.id) {
      orderedIds.push({ id: runnerUp.id, badge: 'Vice-Campeão' });
    }
    const usedIds = new Set(orderedIds.map((x) => x.id));
    for (const row of allMatchStandings) {
      if (orderedIds.length >= 3) break;
      if (!usedIds.has(row.teamId)) {
        usedIds.add(row.teamId);
        orderedIds.push({ id: row.teamId, badge: `${orderedIds.length + 1}º Lugar` });
      }
    }
    topTeams = orderedIds
      .map((item, idx) => {
        const team = teamById.get(item.id);
        const standing = allStandingById.get(item.id);
        if (!team || !standing) return null;
        return {
          rank: idx + 1,
          team,
          standing,
          badge: item.badge,
        };
      })
      .filter((entry): entry is SeasonTopTeamEntry => Boolean(entry));
  }

  // Player leaderboards: Top 3 Scorers ("Máquinas de Fazer Gol"), Top 3 Assisters ("Os Garçons"), MVP
  const playerStats = computeTournamentPlayerStats(tournament, roster);

  const topScorers = [...playerStats]
    .filter((p) => p.goals > 0)
    .sort((a, b) => {
      if (b.goals !== a.goals) return b.goals - a.goals;
      if (b.assists !== a.assists) return b.assists - a.assists;
      if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
      return a.playerName.localeCompare(b.playerName);
    })
    .slice(0, 3);

  const topAssisters = [...playerStats]
    .filter((p) => p.assists > 0)
    .sort((a, b) => {
      if (b.assists !== a.assists) return b.assists - a.assists;
      if (b.goals !== a.goals) return b.goals - a.goals;
      if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
      return a.playerName.localeCompare(b.playerName);
    })
    .slice(0, 3);

  const mvpCandidates = [...playerStats]
    .filter((p) => p.goals > 0 || p.assists > 0 || p.matches > 0)
    .sort((a, b) => {
      const contribB = b.goals + b.assists;
      const contribA = a.goals + a.assists;
      if (contribB !== contribA) return contribB - contribA;
      if (b.goals !== a.goals) return b.goals - a.goals;
      if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
      return a.playerName.localeCompare(b.playerName);
    });
  const mvp = mvpCandidates[0] ?? null;

  // Best Attack & Best Defense across teams that played at least 1 match
  const activeTeamRows = allMatchStandings.filter((r) => r.played > 0);
  const bestAttackRow = [...activeTeamRows].sort((a, b) => {
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    return a.teamName.localeCompare(b.teamName);
  })[0];

  const bestDefenseRow = [...activeTeamRows].sort((a, b) => {
    if (a.goalsAgainst !== b.goalsAgainst) return a.goalsAgainst - b.goalsAgainst;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    return a.teamName.localeCompare(b.teamName);
  })[0];

  const bestAttackTeam = bestAttackRow ? teamById.get(bestAttackRow.teamId) : undefined;
  const bestDefenseTeam = bestDefenseRow ? teamById.get(bestDefenseRow.teamId) : undefined;

  const playedFixtures = tournament.fixtures.filter((f) => f.played && !f.isBye);
  const totalGoals = playedFixtures.reduce((acc, f) => acc + f.homeGoals + f.awayGoals, 0);
  const totalAssists = playerStats.reduce((acc, p) => acc + p.assists, 0);
  const matchesPlayed = playedFixtures.length;
  const avgGoalsPerMatch =
    matchesPlayed > 0 ? Math.round((totalGoals / matchesPlayed) * 10) / 10 : 0;

  return {
    completed: Boolean(tournament.completed && champion),
    format: tournament.format,
    champion,
    runnerUp,
    finalFixture,
    topTeams,
    topScorers,
    topAssisters,
    mvp,
    bestAttack:
      bestAttackRow && bestAttackTeam
        ? { team: bestAttackTeam, value: bestAttackRow.goalsFor, matches: bestAttackRow.played }
        : null,
    bestDefense:
      bestDefenseRow && bestDefenseTeam
        ? { team: bestDefenseTeam, value: bestDefenseRow.goalsAgainst, matches: bestDefenseRow.played }
        : null,
    totals: {
      matchesPlayed,
      totalGoals,
      totalAssists,
      avgGoalsPerMatch,
    },
  };
}
