import type { TournamentFixture } from './types';

export type BracketNodeStatus = 'empty' | 'bye-empty' | 'active' | 'winner' | 'eliminated';

export interface BracketColumnHeader {
  x: number;
  label: string;
  side: 'left' | 'center' | 'right';
  round: number;
}

export interface BracketCardNode {
  key: string;
  fixtureId: string;
  side: 'home' | 'away';
  round: number;
  wing: 'left' | 'center' | 'right';
  x: number;
  y: number;
  width: number;
  height: number;
  teamId: string;
  status: BracketNodeStatus;
  isClickable: boolean;
  isSwapEligible: boolean;
  isBye: boolean;
}

export interface BracketConnectorLine {
  id: string;
  d: string;
  active: boolean;
}

export interface BracketMatchMarker {
  fixtureId: string;
  x: number;
  y: number;
  played: boolean;
  isReady: boolean;
  isBye: boolean;
  homeGoals: number;
  awayGoals: number;
  penaltyWinnerTeamId?: string;
}

export interface BracketFinalBadge {
  fixtureId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isReady: boolean;
  played: boolean;
  homeGoals: number;
  awayGoals: number;
  penaltyWinnerTeamId?: string;
}

export interface SymmetricalBracketLayout {
  width: number;
  height: number;
  cardWidth: number;
  cardHeight: number;
  columns: BracketColumnHeader[];
  nodes: BracketCardNode[];
  connectors: BracketConnectorLine[];
  markers: BracketMatchMarker[];
  finalBadge: BracketFinalBadge | null;
}

export function getFixtureWinnerId(f: TournamentFixture): string | null {
  if (!f.played) return null;
  if (f.isBye) return f.homeTeamId || f.awayTeamId || null;
  if (f.homeGoals > f.awayGoals) return f.homeTeamId;
  if (f.awayGoals > f.homeGoals) return f.awayTeamId;
  return f.penaltyWinnerTeamId ?? null;
}

function getSlotStatus(
  fixture: TournamentFixture,
  side: 'home' | 'away',
): BracketNodeStatus {
  const teamId = side === 'home' ? fixture.homeTeamId : fixture.awayTeamId;
  if (!teamId) {
    return fixture.isBye ? 'bye-empty' : 'empty';
  }
  if (fixture.isBye) {
    return 'winner';
  }
  if (!fixture.played) {
    return 'active';
  }
  const winnerId = getFixtureWinnerId(fixture);
  if (!winnerId) return 'active';
  return winnerId === teamId ? 'winner' : 'eliminated';
}

/**
 * Computes exact pixel coordinates and crisp orthogonal SVG connector paths
 * for a symmetrical World-Cup / Champions-League style knockout bracket
 * (Left Wing -> Center Stacked Final + Gold FINAL Badge <- Right Wing).
 * Supports any knockout tournament from 2 clubs (totalRounds=1) up to 19+ clubs (totalRounds=5).
 */
export function computeSymmetricalBracketLayout(
  fixtures: TournamentFixture[],
  totalRounds: number,
  canRearrange = false,
): SymmetricalBracketLayout {
  const byRound = new Map<number, TournamentFixture[]>();
  for (let r = 1; r <= totalRounds; r++) {
    const list = fixtures
      .filter((f) => f.round === r)
      .sort((a, b) => (a.bracketSlot ?? 0) - (b.bracketSlot ?? 0));
    byRound.set(r, list);
  }

  const finalFixtures = byRound.get(totalRounds) ?? [];
  const finalFixture = finalFixtures[0] ?? null;

  const padX = 24;
  const padTop = 42;
  const padBottom = 26;

  // Case 1: Only the Final (2 clubs)
  if (totalRounds <= 1) {
    const cardW = 128;
    const cardH = 74;
    const centerX = padX + 96;
    const width = centerX * 2 + cardW;
    const topY = padTop + 14;
    const botY = topY + cardH + 14;
    const badgeH = 30;
    const badgeY = botY + cardH + 16;
    const height = badgeY + badgeH + padBottom;

    const nodes: BracketCardNode[] = [];
    let finalBadge: BracketFinalBadge | null = null;
    if (finalFixture) {
      const isReady = Boolean(finalFixture.homeTeamId && finalFixture.awayTeamId);
      nodes.push(
        {
          key: `${finalFixture.id}-home`,
          fixtureId: finalFixture.id,
          side: 'home',
          round: 1,
          wing: 'center',
          x: centerX,
          y: topY,
          width: cardW,
          height: cardH,
          teamId: finalFixture.homeTeamId,
          status: getSlotStatus(finalFixture, 'home'),
          isClickable: isReady,
          isSwapEligible: canRearrange && Boolean(finalFixture.homeTeamId),
          isBye: false,
        },
        {
          key: `${finalFixture.id}-away`,
          fixtureId: finalFixture.id,
          side: 'away',
          round: 1,
          wing: 'center',
          x: centerX,
          y: botY,
          width: cardW,
          height: cardH,
          teamId: finalFixture.awayTeamId,
          status: getSlotStatus(finalFixture, 'away'),
          isClickable: isReady,
          isSwapEligible: canRearrange && Boolean(finalFixture.awayTeamId),
          isBye: false,
        },
      );
      finalBadge = {
        fixtureId: finalFixture.id,
        x: centerX + cardW / 2,
        y: badgeY + badgeH / 2,
        width: cardW + 8,
        height: badgeH,
        isReady,
        played: finalFixture.played,
        homeGoals: finalFixture.homeGoals,
        awayGoals: finalFixture.awayGoals,
        penaltyWinnerTeamId: finalFixture.penaltyWinnerTeamId,
      };
    }

    return {
      width,
      height,
      cardWidth: cardW,
      cardHeight: cardH,
      columns: [
        {
          x: centerX + cardW / 2,
          label: finalFixture?.stageLabel ?? 'Final',
          side: 'center',
          round: 1,
        },
      ],
      nodes,
      connectors: [],
      markers: [],
      finalBadge,
    };
  }

  // Case 2+: Symmetrical Left Wing -> Center Final <- Right Wing
  const wingCols = totalRounds - 1;
  const totalCols = wingCols * 2 + 1;
  const centerColIdx = wingCols;

  const cardW = totalRounds === 2 ? 112 : totalRounds === 3 ? 100 : totalRounds === 4 ? 88 : 80;
  const cardH = totalRounds === 2 ? 68 : totalRounds === 3 ? 64 : totalRounds === 4 ? 56 : 48;
  const colGap = totalRounds === 2 ? 68 : totalRounds === 3 ? 58 : totalRounds === 4 ? 46 : 38;
  const pairGap = totalRounds === 2 ? 176 : totalRounds === 3 ? 18 : totalRounds === 4 ? 12 : 10;
  const groupGap = totalRounds === 3 ? 96 : totalRounds === 4 ? 26 : 18;
  const finalCardGap = totalRounds >= 4 ? 12 : 14;
  const badgeH = 28;

  const colLeftX = (colIdx: number) => padX + colIdx * (cardW + colGap);
  const width = padX * 2 + totalCols * cardW + (totalCols - 1) * colGap;

  // Build column headers
  const columns: BracketColumnHeader[] = [];
  for (let r = 1; r <= wingCols; r++) {
    const label = byRound.get(r)?.[0]?.stageLabel ?? `Fase ${r}`;
    columns.push({
      x: colLeftX(r - 1) + cardW / 2,
      label,
      side: 'left',
      round: r,
    });
  }
  columns.push({
    x: colLeftX(centerColIdx) + cardW / 2,
    label: finalFixture?.stageLabel ?? 'Final',
    side: 'center',
    round: totalRounds,
  });
  for (let r = wingCols; r >= 1; r--) {
    const label = byRound.get(r)?.[0]?.stageLabel ?? `Fase ${r}`;
    const colIdx = totalCols - r;
    columns.push({
      x: colLeftX(colIdx) + cardW / 2,
      label,
      side: 'right',
      round: r,
    });
  }

  // Compute Y centers for each wing's round-by-round card slots.
  // Round 1 on each wing has halfM1 fixtures => 2 * halfM1 slots.
  const round1Fixtures = byRound.get(1) ?? [];
  const halfM1 = Math.max(1, Math.floor(round1Fixtures.length / 2));

  // slotCenterY[r][slotIdx] where r in 1..wingCols, slotIdx in 0..(2^(wingCols - r + 1) - 1)
  const slotCenterY = new Map<number, number[]>();
  const r1Centers: number[] = [];
  let cursorY = padTop + cardH / 2;
  for (let m = 0; m < halfM1; m++) {
    r1Centers.push(cursorY);
    cursorY += cardH + pairGap;
    r1Centers.push(cursorY);
    cursorY += cardH + groupGap;
  }
  slotCenterY.set(1, r1Centers);

  // Subsequent wing rounds sit at the exact vertical midpoint of their feeding pair
  for (let r = 2; r <= wingCols; r++) {
    const prev = slotCenterY.get(r - 1)!;
    const next: number[] = [];
    for (let i = 0; i < prev.length; i += 2) {
      next.push((prev[i] + prev[i + 1]) / 2);
    }
    slotCenterY.set(r, next);
  }

  const semiCenters = slotCenterY.get(wingCols)!;
  const semiTopY = semiCenters[0];
  const semiBotY = semiCenters[semiCenters.length - 1];
  const midY = (semiTopY + semiBotY) / 2;

  const finalTopCenterY = midY - (cardH / 2 + finalCardGap / 2);
  const finalBotCenterY = midY + (cardH / 2 + finalCardGap / 2);
  const finalBadgeCenterY = finalBotCenterY + cardH / 2 + 14 + badgeH / 2;

  const maxR1Bottom = r1Centers[r1Centers.length - 1] + cardH / 2;
  const maxBadgeBottom = finalBadgeCenterY + badgeH / 2;
  const height = Math.ceil(Math.max(maxR1Bottom, maxBadgeBottom) + padBottom);

  const nodes: BracketCardNode[] = [];
  const connectors: BracketConnectorLine[] = [];
  const markers: BracketMatchMarker[] = [];

  // Populate Left & Right wing rounds
  for (let r = 1; r <= wingCols; r++) {
    const roundFxs = byRound.get(r) ?? [];
    const halfCount = Math.max(1, Math.floor(roundFxs.length / 2));
    const centers = slotCenterY.get(r)!;
    const isSemiRound = r === wingCols;

    for (const wing of ['left', 'right'] as const) {
      const colIdx = wing === 'left' ? r - 1 : totalCols - r;
      const x = colLeftX(colIdx);
      const wingFxs =
        wing === 'left' ? roundFxs.slice(0, halfCount) : roundFxs.slice(halfCount, halfCount * 2);

      wingFxs.forEach((fx, localIdx) => {
        const yHomeCenter = centers[localIdx * 2];
        const yAwayCenter = centers[localIdx * 2 + 1];
        const isReady = Boolean(fx.homeTeamId && fx.awayTeamId) && !fx.isBye;

        nodes.push(
          {
            key: `${fx.id}-home`,
            fixtureId: fx.id,
            side: 'home',
            round: r,
            wing,
            x,
            y: yHomeCenter - cardH / 2,
            width: cardW,
            height: cardH,
            teamId: fx.homeTeamId,
            status: getSlotStatus(fx, 'home'),
            isClickable: isReady,
            isSwapEligible: canRearrange && r === 1 && Boolean(fx.homeTeamId),
            isBye: Boolean(fx.isBye),
          },
          {
            key: `${fx.id}-away`,
            fixtureId: fx.id,
            side: 'away',
            round: r,
            wing,
            x,
            y: yAwayCenter - cardH / 2,
            width: cardW,
            height: cardH,
            teamId: fx.awayTeamId,
            status: getSlotStatus(fx, 'away'),
            isClickable: isReady,
            isSwapEligible: canRearrange && r === 1 && Boolean(fx.awayTeamId),
            isBye: Boolean(fx.isBye),
          },
        );

        const connectorActive = Boolean(fx.played);

        if (!isSemiRound) {
          // Classic crisp orthogonal fork into next column's target card
          const nextColIdx = wing === 'left' ? colIdx + 1 : colIdx - 1;
          const nextX = colLeftX(nextColIdx);
          const stubGap = 6;
          const midYMatch = (yHomeCenter + yAwayCenter) / 2;

          if (wing === 'left') {
            const xStart = x + cardW + stubGap;
            const xEnd = nextX - stubGap;
            const xFork = Math.round((xStart + xEnd) / 2);
            connectors.push({
              id: `conn-${fx.id}`,
              d: `M ${xStart} ${yHomeCenter} H ${xFork} V ${yAwayCenter} H ${xStart} M ${xFork} ${midYMatch} H ${xEnd}`,
              active: connectorActive,
            });
            markers.push({
              fixtureId: fx.id,
              x: xFork,
              y: midYMatch,
              played: fx.played,
              isReady,
              isBye: Boolean(fx.isBye),
              homeGoals: fx.homeGoals,
              awayGoals: fx.awayGoals,
              penaltyWinnerTeamId: fx.penaltyWinnerTeamId,
            });
          } else {
            const xStart = x - stubGap;
            const xEnd = nextX + cardW + stubGap;
            const xFork = Math.round((xStart + xEnd) / 2);
            connectors.push({
              id: `conn-${fx.id}`,
              d: `M ${xStart} ${yHomeCenter} H ${xFork} V ${yAwayCenter} H ${xStart} M ${xFork} ${midYMatch} H ${xEnd}`,
              active: connectorActive,
            });
            markers.push({
              fixtureId: fx.id,
              x: xFork,
              y: midYMatch,
              played: fx.played,
              isReady,
              isBye: Boolean(fx.isBye),
              homeGoals: fx.homeGoals,
              awayGoals: fx.awayGoals,
              penaltyWinnerTeamId: fx.penaltyWinnerTeamId,
            });
          }
        } else {
          // Iconic vertical spine from bottom-center of top Semi card straight down
          // to top-center of bottom Semi card, teeing horizontally into the Center Final card!
          const spineX = Math.round(x + cardW / 2);
          const spineTopY = yHomeCenter + cardH / 2 + 6;
          const spineBotY = yAwayCenter - cardH / 2 - 6;
          const centerX = colLeftX(centerColIdx);
          const teeY = wing === 'left' ? finalTopCenterY : finalBotCenterY;
          const teeEndX = wing === 'left' ? centerX - 6 : centerX + cardW + 6;

          connectors.push({
            id: `conn-${fx.id}`,
            d: `M ${spineX} ${spineTopY} V ${spineBotY} M ${spineX} ${teeY} H ${teeEndX}`,
            active: connectorActive,
          });
          markers.push({
            fixtureId: fx.id,
            x: spineX,
            y: midY,
            played: fx.played,
            isReady,
            isBye: Boolean(fx.isBye),
            homeGoals: fx.homeGoals,
            awayGoals: fx.awayGoals,
            penaltyWinnerTeamId: fx.penaltyWinnerTeamId,
          });
        }
      });
    }
  }

  // Center Final nodes & Golden FINAL Badge
  let finalBadge: BracketFinalBadge | null = null;
  if (finalFixture) {
    const centerX = colLeftX(centerColIdx);
    const isReady = Boolean(finalFixture.homeTeamId && finalFixture.awayTeamId);
    nodes.push(
      {
        key: `${finalFixture.id}-home`,
        fixtureId: finalFixture.id,
        side: 'home',
        round: totalRounds,
        wing: 'center',
        x: centerX,
        y: finalTopCenterY - cardH / 2,
        width: cardW,
        height: cardH,
        teamId: finalFixture.homeTeamId,
        status: getSlotStatus(finalFixture, 'home'),
        isClickable: isReady,
        isSwapEligible: false,
        isBye: false,
      },
      {
        key: `${finalFixture.id}-away`,
        fixtureId: finalFixture.id,
        side: 'away',
        round: totalRounds,
        wing: 'center',
        x: centerX,
        y: finalBotCenterY - cardH / 2,
        width: cardW,
        height: cardH,
        teamId: finalFixture.awayTeamId,
        status: getSlotStatus(finalFixture, 'away'),
        isClickable: isReady,
        isSwapEligible: false,
        isBye: false,
      },
    );

    finalBadge = {
      fixtureId: finalFixture.id,
      x: centerX + cardW / 2,
      y: finalBadgeCenterY,
      width: Math.max(cardW + 8, 98),
      height: badgeH,
      isReady,
      played: finalFixture.played,
      homeGoals: finalFixture.homeGoals,
      awayGoals: finalFixture.awayGoals,
      penaltyWinnerTeamId: finalFixture.penaltyWinnerTeamId,
    };
  }

  return {
    width,
    height,
    cardWidth: cardW,
    cardHeight: cardH,
    columns,
    nodes,
    connectors,
    markers,
    finalBadge,
  };
}
