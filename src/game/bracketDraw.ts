import type { TournamentState } from './types';

export interface BracketDrawSlot {
  fixtureId: string;
  matchNumber: number;
  stageLabel: string;
  side: 'home' | 'away';
  teamId: string;
  isByeMatch: boolean;
}

export interface BracketDrawMatchup {
  fixtureId: string;
  matchNumber: number;
  stageLabel: string;
  homeTeamId: string;
  awayTeamId: string;
  isBye: boolean;
}

export interface BracketDrawSequence {
  matchups: BracketDrawMatchup[];
  drawOrder: BracketDrawSlot[];
}

export interface DrumBallBody {
  teamId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  angularVel: number;
}

function seededRand(seed: number): () => number {
  let state = (seed >>> 0) || 1337;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Extracts Round-1 matchups and the sequential ball draw order from a freshly shuffled
 * knockout TournamentState. Every active club appears exactly once; BYE away slots
 * do not generate empty balls.
 */
export function extractBracketDrawSequence(tournament: TournamentState): BracketDrawSequence {
  const round1 = tournament.fixtures
    .filter((f) => f.round === 1)
    .sort((a, b) => (a.bracketSlot ?? 0) - (b.bracketSlot ?? 0));

  const matchups: BracketDrawMatchup[] = [];
  const drawOrder: BracketDrawSlot[] = [];

  round1.forEach((fx, idx) => {
    const matchNumber = idx + 1;
    const stageLabel = fx.stageLabel ?? '1ª Fase';
    const isBye = Boolean(fx.isBye || !fx.awayTeamId);

    matchups.push({
      fixtureId: fx.id,
      matchNumber,
      stageLabel,
      homeTeamId: fx.homeTeamId,
      awayTeamId: fx.awayTeamId,
      isBye,
    });

    if (fx.homeTeamId) {
      drawOrder.push({
        fixtureId: fx.id,
        matchNumber,
        stageLabel,
        side: 'home',
        teamId: fx.homeTeamId,
        isByeMatch: isBye,
      });
    }

    if (!isBye && fx.awayTeamId) {
      drawOrder.push({
        fixtureId: fx.id,
        matchNumber,
        stageLabel,
        side: 'away',
        teamId: fx.awayTeamId,
        isByeMatch: false,
      });
    }
  });

  return { matchups, drawOrder };
}

/**
 * Initializes non-overlapping circular club-shield balls inside a lottery glass globe
 * centered at (0, 0) with inner radius `drumRadius`.
 */
export function initDrumBalls(
  teamIds: string[],
  drumRadius: number,
  ballRadius: number,
  seed = 2026,
): DrumBallBody[] {
  const rng = seededRand(seed);
  const maxOrbit = Math.max(4, drumRadius - ballRadius - 4);
  const count = teamIds.length;

  return teamIds.map((teamId, idx) => {
    const ringFraction = count <= 1 ? 0 : 0.35 + 0.52 * ((idx % 3) / 2);
    const theta = (idx / Math.max(1, count)) * Math.PI * 2 + rng() * 0.45;
    const dist = Math.min(maxOrbit, maxOrbit * ringFraction);
    const speed = 130 + rng() * 140;
    const dir = rng() * Math.PI * 2;

    return {
      teamId,
      x: Math.cos(theta) * dist,
      y: Math.sin(theta) * dist,
      vx: Math.cos(dir) * speed,
      vy: Math.sin(dir) * speed,
      radius: ballRadius,
      angle: (rng() - 0.5) * 0.5,
      angularVel: (rng() - 0.5) * 4,
    };
  });
}

/**
 * Advances 2D lottery-drum physics (gravity + rotating air-blower swirl + elastic
 * ball-to-ball collisions + circular glass sphere containment).
 */
export function stepDrumPhysics(
  balls: DrumBallBody[],
  drumRadius: number,
  dtSec: number,
  turboSpin: boolean,
  timeSec: number,
): DrumBallBody[] {
  const dt = Math.min(0.033, Math.max(0.001, dtSec));
  const gravity = turboSpin ? 240 : 420;
  const swirlStrength = turboSpin ? 540 : 210;
  const airJetStrength = turboSpin ? 760 : 290;
  const damping = turboSpin ? 0.992 : 0.985;
  const maxSpeed = turboSpin ? 460 : 280;

  const next: DrumBallBody[] = balls.map((b) => ({ ...b }));

  // 1. Apply forces (gravity, tangential drum swirl, and bottom air-jet turbulence)
  for (let i = 0; i < next.length; i++) {
    const b = next[i];
    const dist = Math.hypot(b.x, b.y) || 0.001;
    const nx = b.x / dist;
    const ny = b.y / dist;

    // Tangential swirl around the center (alternating slightly with time for lively mixing)
    const swirlDir = Math.sin(timeSec * 0.9) >= -0.65 ? 1 : -1;
    const tx = -ny * swirlDir;
    const ty = nx * swirlDir;

    let ax = tx * swirlStrength;
    let ay = ty * swirlStrength + gravity;

    // Bottom center air-blower jet pushes balls upward like a real lottery machine!
    if (b.y > drumRadius * 0.15 && Math.abs(b.x) < drumRadius * 0.58) {
      const jetFactor = 1 - Math.abs(b.x) / (drumRadius * 0.6);
      ay -= airJetStrength * (0.65 + 0.55 * jetFactor);
      ax += Math.sin(timeSec * 7.5 + i * 1.9) * (turboSpin ? 260 : 95);
    }

    b.vx = (b.vx + ax * dt) * damping;
    b.vy = (b.vy + ay * dt) * damping;

    const speed = Math.hypot(b.vx, b.vy);
    if (speed > maxSpeed) {
      const scale = maxSpeed / speed;
      b.vx *= scale;
      b.vy *= scale;
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.angularVel * dt;
    b.angularVel *= 0.985;
  }

  // 2. Elastic ball-to-ball collisions
  for (let i = 0; i < next.length; i++) {
    for (let j = i + 1; j < next.length; j++) {
      const a = next[i];
      const b = next[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = a.radius + b.radius + 1;

      if (dist < minDist) {
        const nx = dist > 0.0001 ? dx / dist : 1;
        const ny = dist > 0.0001 ? dy / dist : 0;
        const overlap = (minDist - dist) * 0.5;

        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;

        if (velAlongNormal < 0) {
          const restitution = 0.84;
          const impulse = (-(1 + restitution) * velAlongNormal) * 0.5;
          a.vx -= impulse * nx;
          a.vy -= impulse * ny;
          b.vx += impulse * nx;
          b.vy += impulse * ny;

          const spinKick = (velAlongNormal * -0.015) * (i % 2 === 0 ? 1 : -1);
          a.angularVel = Math.max(-7, Math.min(7, a.angularVel + spinKick));
          b.angularVel = Math.max(-7, Math.min(7, b.angularVel - spinKick));
        }
      }
    }
  }

  // 3. Strict containment inside the circular glass drum wall
  for (let i = 0; i < next.length; i++) {
    const b = next[i];
    const maxDist = Math.max(2, drumRadius - b.radius - 2);
    const dist = Math.hypot(b.x, b.y);
    if (dist > maxDist) {
      const nx = b.x / dist;
      const ny = b.y / dist;
      b.x = nx * maxDist;
      b.y = ny * maxDist;

      const dot = b.vx * nx + b.vy * ny;
      if (dot > 0) {
        const wallRestitution = turboSpin ? 0.88 : 0.76;
        b.vx -= (1 + wallRestitution) * dot * nx;
        b.vy -= (1 + wallRestitution) * dot * ny;
        b.angularVel = Math.max(-6, Math.min(6, (-b.vx * ny + b.vy * nx) * 0.018));
      }
    }
  }

  return next;
}
