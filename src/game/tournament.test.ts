import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ROSTER } from './roster';
import { LEGENDARY_CLUBS } from './legendary';
import {
  addFixtureToRound,
  addRoundToTournament,
  assignOrSwapDraftPlayer,
  computeAutoTeamCount,
  computeSeasonSummary,
  computeStandings,
  computeTournamentPlayerStats,
  createRandomTournamentTeams,
  createTeamsFromSelectedClubs,
  createTournament,
  generateRoundRobinFixtures,
  getFinalFixture,
  getKnockoutStagesPreview,
  getKnockoutStartPhaseOptions,
  getMaxTeamsForMode,
  getTeamRoundOutcome,
  getTournamentQueueStatus,
  moveFixtureInRound,
  recordFixtureResult,
  removeDraftPlayer,
  removeFixtureFromTournament,
  removeRoundFromTournament,
  shuffleKnockoutBracket,
  swapRoundsInTournament,
} from './tournament';

test('createTeamsFromSelectedClubs supports any count of Brasil & Europa clubs with ONLY Elenco players', () => {
  assert.equal(getMaxTeamsForMode(DEFAULT_ROSTER.length, '2v2', 'all'), 12);
  const chosen = ['flamengo', 'real-madrid', 'barcelona', 'corinthians', 'liverpool'];
  const teams = createTeamsFromSelectedClubs(chosen, DEFAULT_ROSTER, '2v2', 19, 'flamengo');
  assert.equal(teams.length, 5);
  assert.equal(teams.find((t) => t.clubId === 'flamengo')?.isUser, true);

  const rosterIds = new Set(DEFAULT_ROSTER.map((p) => p.id));
  const clubIds = new Set(LEGENDARY_CLUBS.map((c) => c.id));
  const seenPlayers = new Set<string>();

  for (const t of teams) {
    assert.ok(t.clubId && clubIds.has(t.clubId));
    assert.equal(t.playerIds.length, 2);
    for (const pid of t.playerIds) {
      assert.ok(rosterIds.has(pid));
      assert.ok(!seenPlayers.has(pid));
      seenPlayers.add(pid);
    }
  }
});

test('Fair-Rest Queue: N>=5 guarantees ZERO back-to-back matches, N=3 & N=4 guarantee fair rotation and zero 3-in-a-row', () => {
  const sharesTeam = (
    a: { homeTeamId: string; awayTeamId: string },
    b: { homeTeamId: string; awayTeamId: string },
  ) =>
    a.homeTeamId === b.homeTeamId ||
    a.homeTeamId === b.awayTeamId ||
    a.awayTeamId === b.homeTeamId ||
    a.awayTeamId === b.awayTeamId;

  // Test N = 5, 6, 7, 8 => STRICTLY ZERO back-to-back across entire tournament!
  for (const count of [5, 6, 7, 8]) {
    const teams = createRandomTournamentTeams(DEFAULT_ROSTER, '1v1', count, 9 + count, 'all');
    const fixtures = generateRoundRobinFixtures(teams);
    assert.equal(fixtures.length, (count * (count - 1)) / 2);

    // Every unique pairing appears exactly once
    const pairKeys = new Set(
      fixtures.map((f) => [f.homeTeamId, f.awayTeamId].sort().join('|')),
    );
    assert.equal(pairKeys.size, fixtures.length);

    for (let i = 1; i < fixtures.length; i++) {
      assert.equal(
        sharesTeam(fixtures[i - 1], fixtures[i]),
        false,
        `Back-to-back detected for N=${count} at match ${i + 1}`,
      );
    }
  }

  // Test N = 4 => 6 unique matches, 0 back-to-back inside each round, never 3 in a row
  const teams4 = createRandomTournamentTeams(DEFAULT_ROSTER, '2v2', 4, 15, 'all');
  const fixtures4 = generateRoundRobinFixtures(teams4);
  assert.equal(fixtures4.length, 6);
  for (const round of [1, 2, 3]) {
    const rf = fixtures4.filter((f) => f.round === round);
    assert.equal(rf.length, 2);
    assert.equal(sharesTeam(rf[0], rf[1]), false, `N=4 round ${round} must have disjoint matches`);
  }

  // Test N = 3 => 3 unique matches, everyone rests once and never plays 3 in a row
  const teams3 = createRandomTournamentTeams(DEFAULT_ROSTER, '2v2', 3, 12, 'all');
  const fixtures3 = generateRoundRobinFixtures(teams3);
  assert.equal(fixtures3.length, 3);
  const restCounts = new Map<string, number>();
  for (const t of teams3) restCounts.set(t.id, 0);
  for (const f of fixtures3) {
    for (const t of teams3) {
      if (t.id !== f.homeTeamId && t.id !== f.awayTeamId) {
        restCounts.set(t.id, (restCounts.get(t.id) ?? 0) + 1);
      }
    }
  }
  for (const t of teams3) {
    assert.equal(restCounts.get(t.id), 1, `Team ${t.name} must rest exactly once in 3-team league`);
  }

  // Test getTournamentQueueStatus tracks Rolando Agora, Próximo da Fila, and Descansando Agora
  const teams5 = createRandomTournamentTeams(DEFAULT_ROSTER, '2v2', 5, 29, 'all');
  let tourney = createTournament('Liga Justa', '2v2', teams5, 'league');
  const q1 = getTournamentQueueStatus(tourney);
  assert.ok(q1.currentFixture);
  assert.ok(q1.nextFixture);
  assert.equal(q1.restingTeamIds.length, 3);
  assert.equal(sharesTeam(q1.currentFixture, q1.nextFixture), false);

  // Record first match => queue advances to previous nextFixture!
  tourney = recordFixtureResult(tourney, q1.currentFixture.id, {
    homeGoals: 2,
    awayGoals: 1,
    goals: [],
  });
  const q2 = getTournamentQueueStatus(tourney);
  assert.equal(q2.currentFixture?.id, q1.nextFixture.id);
  assert.equal(q2.playedCount, 1);
});

test('League mode auto-creates Grande Final (1º x 2º) and crowns Champion on Final win', () => {
  const teams = createTeamsFromSelectedClubs(
    ['flamengo', 'real-madrid', 'palmeiras'],
    DEFAULT_ROSTER,
    '2v2',
    21,
    'flamengo',
  );
  let tourney = createTournament('Brasileirão', '2v2', teams, 'league');
  assert.equal(tourney.format, 'league');
  assert.equal(getFinalFixture(tourney), null);

  // Play all 3 group fixtures
  for (const fx of tourney.fixtures) {
    const home = teams.find((t) => t.id === fx.homeTeamId)!;
    tourney = recordFixtureResult(tourney, fx.id, {
      homeGoals: 2,
      awayGoals: 0,
      goals: [
        { playerId: home.playerIds[0], assistPlayerId: home.playerIds[1], teamId: home.id },
        { playerId: home.playerIds[0], teamId: home.id },
      ],
    });
  }

  const standings = computeStandings(tourney, undefined, true);
  const finalFx = getFinalFixture(tourney);
  assert.ok(finalFx, 'Grande Final should unlock after all group matches');
  assert.equal(finalFx.homeTeamId, standings[0].teamId);
  assert.equal(finalFx.awayTeamId, standings[1].teamId);
  assert.equal(tourney.stage, 'final');

  // Draws without penalty winner are rejected in Final
  const rejected = recordFixtureResult(tourney, finalFx.id, {
    homeGoals: 1,
    awayGoals: 1,
    goals: [],
  });
  assert.equal(getFinalFixture(rejected)?.played, false);

  // Record Final winner via penalties
  tourney = recordFixtureResult(tourney, finalFx.id, {
    homeGoals: 1,
    awayGoals: 1,
    penaltyWinnerTeamId: finalFx.awayTeamId,
    goals: [],
  });
  assert.equal(tourney.completed, true);
  assert.equal(tourney.championTeamId, finalFx.awayTeamId);
});

test('Knockout mode (Chaveamento) supports 4 clubs (Semifinal -> Final) and 6 clubs (Quartas with BYEs -> Semis -> Final)', () => {
  assert.deepEqual(getKnockoutStagesPreview(2), ['Final']);
  assert.deepEqual(getKnockoutStagesPreview(4), ['Semifinal', 'Final']);
  assert.deepEqual(getKnockoutStagesPreview(6), ['Quartas', 'Semifinal', 'Final']);
  assert.deepEqual(getKnockoutStagesPreview(9), ['Oitavas', 'Quartas', 'Semifinal', 'Final']);

  // 6 clubs => Quartas (2 BYEs + 2 real matches) -> Semifinal -> Final
  const teams6 = createTeamsFromSelectedClubs(
    ['flamengo', 'real-madrid', 'barcelona', 'corinthians', 'liverpool', 'psg'],
    DEFAULT_ROSTER,
    '2v2',
    5,
    'flamengo',
  );
  let ko = createTournament('Copa Mata-Mata', '2v2', teams6, 'knockout');
  assert.equal(ko.format, 'knockout');
  assert.equal(ko.totalRounds, 3);

  const r1 = ko.fixtures.filter((f) => f.round === 1);
  assert.equal(r1.length, 4);
  assert.equal(r1.filter((f) => f.isBye).length, 2);

  // Shuffle before matches start keeps structure intact
  ko = shuffleKnockoutBracket(ko, 42);
  const r1Playable = ko.fixtures.filter((f) => f.round === 1 && !f.isBye);
  assert.equal(r1Playable.length, 2);

  // Play both Quartas matches
  for (const fx of r1Playable) {
    const home = ko.teams.find((t) => t.id === fx.homeTeamId)!;
    ko = recordFixtureResult(ko, fx.id, {
      homeGoals: 2,
      awayGoals: 1,
      goals: [
        { playerId: home.playerIds[0], teamId: home.id },
        { playerId: home.playerIds[0], teamId: home.id },
      ],
    });
  }

  // Semifinals should now both have homeTeamId & awayTeamId populated!
  const semis = ko.fixtures.filter((f) => f.round === 2);
  assert.equal(semis.length, 2);
  assert.ok(semis.every((s) => Boolean(s.homeTeamId && s.awayTeamId)));

  // Play Semis (second semi decided on penalties)
  ko = recordFixtureResult(ko, semis[0].id, { homeGoals: 3, awayGoals: 1, goals: [] });
  ko = recordFixtureResult(ko, semis[1].id, {
    homeGoals: 2,
    awayGoals: 2,
    penaltyWinnerTeamId: semis[1].awayTeamId,
    goals: [],
  });

  const finalFx = getFinalFixture(ko)!;
  assert.equal(finalFx.homeTeamId, semis[0].homeTeamId);
  assert.equal(finalFx.awayTeamId, semis[1].awayTeamId);

  // Play Final
  ko = recordFixtureResult(ko, finalFx.id, { homeGoals: 1, awayGoals: 0, goals: [] });
  assert.equal(ko.completed, true);
  assert.equal(ko.championTeamId, finalFx.homeTeamId);
});

test('Custom rounds: add/remove rounds, reorder rounds, custom fixtures, and player stats match provenance', () => {
  const teams = createTeamsFromSelectedClubs(
    ['flamengo', 'corinthians', 'barcelona'],
    DEFAULT_ROSTER,
    '2v2',
    11,
  );
  let tourney = createTournament('Liga Livre', '2v2', teams, 'league');
  const initialRounds = tourney.totalRounds;

  tourney = addRoundToTournament(tourney);
  assert.equal(tourney.totalRounds, initialRounds + 1);

  const newRoundNum = tourney.totalRounds;
  tourney = addFixtureToRound(tourney, newRoundNum, teams[0].id, teams[2].id);
  tourney = addFixtureToRound(tourney, newRoundNum, teams[1].id, teams[2].id);
  const newRoundFixtures = tourney.fixtures.filter((f) => f.round === newRoundNum);
  assert.equal(newRoundFixtures.length, 2);

  tourney = moveFixtureInRound(tourney, newRoundFixtures[1].id, 'up');
  const reordered = tourney.fixtures.filter((f) => f.round === newRoundNum);
  assert.equal(reordered[0].id, newRoundFixtures[1].id);

  tourney = swapRoundsInTournament(tourney, 1, newRoundNum);
  assert.equal(tourney.currentRound, 1);

  const r1First = tourney.fixtures.find((f) => f.round === 1)!;
  const h = teams.find((t) => t.id === r1First.homeTeamId)!;
  tourney = recordFixtureResult(tourney, r1First.id, {
    homeGoals: 2,
    awayGoals: 0,
    goals: [
      { playerId: h.playerIds[0], teamId: h.id },
      { playerId: h.playerIds[0], teamId: h.id },
    ],
  });
  const outcome = getTeamRoundOutcome(tourney, h.id, 1);
  assert.equal(outcome?.outcome, 'V');

  const stats = computeTournamentPlayerStats(tourney, DEFAULT_ROSTER);
  const scorer = stats.find((s) => s.playerId === h.playerIds[0])!;
  assert.equal(scorer.goals, 2);
  assert.equal(scorer.matchLogs[0].round, 1);

  tourney = removeFixtureFromTournament(tourney, r1First.id);
  const beforeRemove = tourney.totalRounds;
  tourney = removeRoundFromTournament(tourney, tourney.totalRounds);
  assert.equal(tourney.totalRounds, beforeRemove - 1);
});

test('assignOrSwapDraftPlayer preserves players on full-club swaps and never duplicates players', () => {
  const teams = createTeamsFromSelectedClubs(
    ['flamengo', 'real-madrid', 'corinthians', 'barcelona'],
    DEFAULT_ROSTER,
    '2v2',
    19,
  );
  const fla = teams[0];
  const rma = teams[1];
  const flaP2 = fla.playerIds[1];
  const rmaP1 = rma.playerIds[0];

  // Full club without explicit replacePlayerId -> swaps displaced player cleanly back into source club!
  const swapped = assignOrSwapDraftPlayer(teams, fla.id, rmaP1, 2);
  const nextFla = swapped.find((t) => t.id === fla.id)!;
  const nextRma = swapped.find((t) => t.id === rma.id)!;

  assert.equal(nextFla.playerIds.length, 2);
  assert.equal(nextRma.playerIds.length, 2);
  assert.ok(nextFla.playerIds.includes(rmaP1));
  assert.ok(nextRma.playerIds.includes(flaP2));

  // Verify no duplicates across all clubs
  const allAssigned = swapped.flatMap((t) => t.playerIds);
  assert.equal(new Set(allAssigned).size, allAssigned.length);

  // Removing a player and adding a free player works cleanly
  const afterRemove = removeDraftPlayer(swapped, fla.id, rmaP1);
  assert.equal(afterRemove.find((t) => t.id === fla.id)!.playerIds.length, 1);
  const freePlayer = DEFAULT_ROSTER.find((p) => !allAssigned.includes(p.id))!;
  const afterAdd = assignOrSwapDraftPlayer(afterRemove, fla.id, freePlayer.id, 2);
  assert.equal(afterAdd.find((t) => t.id === fla.id)!.playerIds.length, 2);
  assert.ok(afterAdd.find((t) => t.id === fla.id)!.playerIds.includes(freePlayer.id));

  // Knockout starting phase options adapt to maxTeams
  const phases13 = getKnockoutStartPhaseOptions(13);
  assert.equal(phases13.find((p) => p.id === 'semifinal')?.targetClubs, 4);
  assert.equal(phases13.find((p) => p.id === 'quartas')?.targetClubs, 8);
  assert.equal(phases13.find((p) => p.id === 'oitavas')?.enabled, true);
  assert.equal(phases13.find((p) => p.id === 'oitavas')?.targetClubs, 13);

  const phases4 = getKnockoutStartPhaseOptions(4);
  assert.equal(phases4.find((p) => p.id === 'quartas')?.enabled, false);
});

test('computeAutoTeamCount derives logical team count automatically from confirmed players and mode', () => {
  assert.equal(computeAutoTeamCount(4, '2v2'), 2);
  assert.equal(computeAutoTeamCount(6, '2v2'), 3);
  assert.equal(computeAutoTeamCount(8, '2v2'), 4);
  assert.equal(computeAutoTeamCount(12, '2v2'), 6);
  assert.equal(computeAutoTeamCount(14, '2v2'), 7);
  assert.equal(computeAutoTeamCount(6, '3v3'), 2);
  assert.equal(computeAutoTeamCount(9, '3v3'), 3);
  assert.equal(computeAutoTeamCount(12, '3v3'), 4);
  assert.equal(computeAutoTeamCount(6, '1v1'), 6);
  assert.equal(computeAutoTeamCount(12, '1v1'), 12);
  // Clamps cleanly at pool cap (19) and minimum 2
  assert.equal(computeAutoTeamCount(50, '1v1'), LEGENDARY_CLUBS.length);
  assert.equal(computeAutoTeamCount(1, '2v2'), 2);
});

test('computeSeasonSummary calculates champion, runner-up, top 3 teams, top 3 scorers, top 3 assisters, MVP, and highlights', () => {
  const teams = createTeamsFromSelectedClubs(
    ['flamengo', 'real-madrid', 'palmeiras', 'barcelona'],
    DEFAULT_ROSTER,
    '2v2',
    27,
    'flamengo',
  );
  let tourney = createTournament('Torneio Arena BN', '2v2', teams, 'league');

  // Play all 6 league fixtures with varied scores, scorers, and assists
  const t0 = teams[0];
  const t1 = teams[1];
  const t2 = teams[2];
  const t3 = teams[3];

  for (const fx of tourney.fixtures) {
    const home = teams.find((t) => t.id === fx.homeTeamId)!;
    const away = teams.find((t) => t.id === fx.awayTeamId)!;

    // Make t0 win every match (3-0), t1 beat t2 & t3 (2-1), t2 beat t3 (2-0)
    const rankOrder = [t0.id, t1.id, t2.id, t3.id];
    const homeRank = rankOrder.indexOf(home.id);
    const awayRank = rankOrder.indexOf(away.id);
    const homeWins = homeRank < awayRank;
    const winner = homeWins ? home : away;
    const loser = homeWins ? away : home;

    const winGoals = winner.id === t0.id ? 3 : 2;
    const loseGoals = winner.id === t0.id ? 0 : 1;

    const goals = [
      ...Array.from({ length: winGoals }, () => ({
        playerId: winner.playerIds[0],
        assistPlayerId: winner.playerIds[1],
        teamId: winner.id,
      })),
      ...Array.from({ length: loseGoals }, () => ({
        playerId: loser.playerIds[0],
        assistPlayerId: loser.playerIds[1],
        teamId: loser.id,
      })),
    ];

    tourney = recordFixtureResult(tourney, fx.id, {
      homeGoals: homeWins ? winGoals : loseGoals,
      awayGoals: homeWins ? loseGoals : winGoals,
      goals,
    });
  }

  // Grande Final should unlock with t0 (1º) vs t1 (2º)
  const finalFx = getFinalFixture(tourney)!;
  assert.ok(finalFx);
  assert.equal(finalFx.homeTeamId, t0.id);
  assert.equal(finalFx.awayTeamId, t1.id);

  // Play Grande Final: t0 wins 2-1
  tourney = recordFixtureResult(tourney, finalFx.id, {
    homeGoals: 2,
    awayGoals: 1,
    goals: [
      { playerId: t0.playerIds[0], assistPlayerId: t0.playerIds[1], teamId: t0.id },
      { playerId: t0.playerIds[0], assistPlayerId: t0.playerIds[1], teamId: t0.id },
      { playerId: t1.playerIds[0], teamId: t1.id },
    ],
  });

  const summary = computeSeasonSummary(tourney, DEFAULT_ROSTER);
  assert.equal(summary.completed, true);
  assert.equal(summary.champion?.id, t0.id);
  assert.equal(summary.runnerUp?.id, t1.id);

  // Top 3 standings clubs: t0 (1º), t1 (2º), t2 (3º)
  assert.equal(summary.topTeams.length, 3);
  assert.deepEqual(
    summary.topTeams.map((e) => e.team.id),
    [t0.id, t1.id, t2.id],
  );
  assert.equal(summary.topTeams[0].badge, 'Campeão');

  // Top 3 Scorers ("Máquinas de Fazer Gol") & Top 3 Assisters ("Os Garçons")
  assert.equal(summary.topScorers.length, 3);
  assert.equal(summary.topScorers[0].playerId, t0.playerIds[0]);
  assert.equal(summary.topScorers[0].goals, 11); // 3*3 league + 2 final

  assert.equal(summary.topAssisters.length, 3);
  assert.equal(summary.topAssisters[0].playerId, t0.playerIds[1]);
  assert.equal(summary.topAssisters[0].assists, 11);

  // MVP, Best Attack, Best Defense, Totals
  assert.equal(summary.mvp?.playerId, t0.playerIds[0]);
  assert.equal(summary.bestAttack?.team.id, t0.id);
  assert.equal(summary.bestAttack?.value, 11);
  assert.equal(summary.bestDefense?.team.id, t0.id);
  assert.equal(summary.bestDefense?.value, 1); // only 1 goal conceded in Final
  assert.equal(summary.totals.matchesPlayed, 7);
  assert.ok(summary.totals.totalGoals > 0);
});
