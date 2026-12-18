import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSymmetricalBracketLayout } from './bracketLayout';
import { DEFAULT_ROSTER } from './roster';
import {
  createTeamsFromSelectedClubs,
  createTournament,
  recordFixtureResult,
} from './tournament';

const CLUBS_16 = [
  'flamengo',
  'palmeiras',
  'corinthians',
  'vasco',
  'santos',
  'fluminense',
  'cruzeiro',
  'sao-paulo',
  'real-madrid',
  'barcelona',
  'atletico-madrid',
  'arsenal',
  'psg',
  'milan',
  'liverpool',
  'chelsea',
];

function assertNoOverlappingNodes(
  nodes: Array<{ key: string; x: number; y: number; width: number; height: number }>,
) {
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      const overlapX = a.x < b.x + b.width && a.x + a.width > b.x;
      const overlapY = a.y < b.y + b.height && a.y + a.height > b.y;
      assert.equal(
        overlapX && overlapY,
        false,
        `Nodes ${a.key} and ${b.key} overlap geometrically`,
      );
    }
  }
}

test('computeSymmetricalBracketLayout handles 2-club Final-only bracket cleanly', () => {
  const teams = createTeamsFromSelectedClubs(CLUBS_16.slice(0, 2), DEFAULT_ROSTER, '2v2', 11);
  const t = createTournament('Final Única', '2v2', teams, 'knockout');
  const layout = computeSymmetricalBracketLayout(t.fixtures, t.totalRounds, true);

  assert.equal(layout.columns.length, 1);
  assert.equal(layout.nodes.length, 2);
  assert.ok(layout.finalBadge);
  assert.equal(layout.finalBadge.isReady, true);
  assertNoOverlappingNodes(layout.nodes);
});

test('computeSymmetricalBracketLayout builds symmetrical 4-club Semi -> Final tree', () => {
  const teams = createTeamsFromSelectedClubs(CLUBS_16.slice(0, 4), DEFAULT_ROSTER, '2v2', 13);
  const t = createTournament('Copa 4', '2v2', teams, 'knockout');
  const layout = computeSymmetricalBracketLayout(t.fixtures, t.totalRounds, true);

  assert.equal(layout.columns.length, 3);
  assert.deepEqual(
    layout.columns.map((c) => c.side),
    ['left', 'center', 'right'],
  );
  // 2 left semi + 2 right semi + 2 center final = 6 nodes
  assert.equal(layout.nodes.length, 6);
  assert.equal(layout.connectors.length, 2);
  assert.ok(layout.finalBadge);
  assert.equal(layout.finalBadge.isReady, false);
  assertNoOverlappingNodes(layout.nodes);
});

test('computeSymmetricalBracketLayout builds 8-club Quartas -> Semi -> Final tree and reflects winner/eliminated status', () => {
  const teams = createTeamsFromSelectedClubs(CLUBS_16.slice(0, 8), DEFAULT_ROSTER, '1v1', 17);
  let t = createTournament('Copa 8', '1v1', teams, 'knockout');

  const before = computeSymmetricalBracketLayout(t.fixtures, t.totalRounds, true);
  assert.equal(before.columns.length, 5);
  assert.deepEqual(
    before.columns.map((c) => c.label),
    ['Quartas', 'Semifinal', 'Final', 'Semifinal', 'Quartas'],
  );
  // 8 quartas + 4 semi + 2 final = 14 nodes
  assert.equal(before.nodes.length, 14);
  assert.equal(before.connectors.length, 6);
  assertNoOverlappingNodes(before.nodes);

  // Record first quarterfinal win (home wins 2 x 1)
  const q1 = t.fixtures.find((f) => f.round === 1 && f.bracketSlot === 0)!;
  t = recordFixtureResult(t, q1.id, { homeGoals: 2, awayGoals: 1, goals: [] });

  const after = computeSymmetricalBracketLayout(t.fixtures, t.totalRounds, false);
  const homeNode = after.nodes.find((n) => n.fixtureId === q1.id && n.side === 'home')!;
  const awayNode = after.nodes.find((n) => n.fixtureId === q1.id && n.side === 'away')!;
  const semiNode = after.nodes.find((n) => n.round === 2 && n.wing === 'left' && n.side === 'home')!;

  assert.equal(homeNode.status, 'winner');
  assert.equal(awayNode.status, 'eliminated');
  assert.equal(semiNode.teamId, q1.homeTeamId);
  assert.equal(semiNode.status, 'active');
});

test('computeSymmetricalBracketLayout handles 6-club BYEs and 16-club Oitavas without overlaps', () => {
  const teams6 = createTeamsFromSelectedClubs(CLUBS_16.slice(0, 6), DEFAULT_ROSTER, '1v1', 19);
  const t6 = createTournament('Copa 6', '1v1', teams6, 'knockout');
  const layout6 = computeSymmetricalBracketLayout(t6.fixtures, t6.totalRounds, true);
  assert.equal(layout6.columns.length, 5);
  assert.ok(layout6.nodes.some((n) => n.status === 'bye-empty'));
  assertNoOverlappingNodes(layout6.nodes);

  const roster16 = [...DEFAULT_ROSTER, ...DEFAULT_ROSTER.slice(0, 3).map((p, i) => ({ ...p, id: `extra-${i}` }))];
  const teams16 = createTeamsFromSelectedClubs(CLUBS_16, roster16, '1v1', 23);
  const t16 = createTournament('Copa 16', '1v1', teams16, 'knockout');
  const layout16 = computeSymmetricalBracketLayout(t16.fixtures, t16.totalRounds, true);
  assert.equal(layout16.columns.length, 7);
  assert.equal(layout16.nodes.length, 30);
  assertNoOverlappingNodes(layout16.nodes);
});
