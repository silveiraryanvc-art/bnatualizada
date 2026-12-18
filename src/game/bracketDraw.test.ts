import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ROSTER } from './roster';
import {
  createTeamsFromSelectedClubs,
  createTournament,
  shuffleKnockoutBracket,
} from './tournament';
import {
  extractBracketDrawSequence,
  initDrumBalls,
  stepDrumPhysics,
} from './bracketDraw';

test('extractBracketDrawSequence extracts every active club once and skips BYE away slots', () => {
  // 4 clubs -> 2 Semifinal matchups, 4 balls drawn
  const teams4 = createTeamsFromSelectedClubs(
    ['flamengo', 'real-madrid', 'corinthians', 'barcelona'],
    DEFAULT_ROSTER,
    '2v2',
    11,
  );
  const t4 = shuffleKnockoutBracket(
    createTournament('Copa 4', '2v2', teams4, 'knockout'),
    42,
  );
  const seq4 = extractBracketDrawSequence(t4);
  assert.equal(seq4.matchups.length, 2);
  assert.equal(seq4.drawOrder.length, 4);
  assert.equal(new Set(seq4.drawOrder.map((s) => s.teamId)).size, 4);

  // 6 clubs -> 4 Quarterfinal matchups (2 real + 2 BYEs), 6 balls drawn total
  const teams6 = createTeamsFromSelectedClubs(
    ['flamengo', 'real-madrid', 'corinthians', 'barcelona', 'palmeiras', 'psg'],
    DEFAULT_ROSTER,
    '2v2',
    19,
  );
  const t6 = shuffleKnockoutBracket(
    createTournament('Copa 6', '2v2', teams6, 'knockout'),
    99,
  );
  const seq6 = extractBracketDrawSequence(t6);
  assert.equal(seq6.matchups.length, 4);
  assert.equal(seq6.drawOrder.length, 6);
  assert.equal(new Set(seq6.drawOrder.map((s) => s.teamId)).size, 6);
  assert.equal(seq6.matchups.filter((m) => m.isBye).length, 2);
  assert.ok(seq6.drawOrder.every((slot) => Boolean(slot.teamId)));
});

test('initDrumBalls and stepDrumPhysics keep all club balls safely inside the glass globe', () => {
  const teamIds = ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'];
  const drumRadius = 116;
  const ballRadius = 22;

  let balls = initDrumBalls(teamIds, drumRadius, ballRadius, 777);
  assert.equal(balls.length, 8);

  // Simulate 120 frames (~2 seconds) under turbo swirl
  for (let frame = 0; frame < 120; frame++) {
    balls = stepDrumPhysics(balls, drumRadius, 1 / 60, true, frame / 60);
    for (const b of balls) {
      assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y), 'ball position must remain finite');
      assert.ok(
        Math.hypot(b.x, b.y) <= drumRadius - ballRadius + 0.5,
        `ball ${b.teamId} escaped glass globe radius`,
      );
    }
  }
});
