import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  extractBracketDrawSequence,
  initDrumBalls,
  stepDrumPhysics,
  type DrumBallBody,
} from '../game/bracketDraw';
import { getClubLogoUrl } from '../game/clubLogos';
import { getReadableClubColor } from '../game/legendary';
import type { TournamentState, TournamentTeam } from '../game/types';
import {
  CloseCrossIcon,
  ClubShieldBadge,
  ShuffleCleanIcon,
  TrophyBracketIcon,
} from './GameIcons';

interface BracketDrawModalProps {
  tournament: TournamentState;
  onRedraw: () => void;
  onFinish: () => void;
}

type DrawPhase = 'mixing' | 'revealing' | 'done';

/**
 * Plays a lightweight synthesized lottery ball pop / broadcast chime via Web Audio API.
 * Fails silently if audio is blocked or unavailable.
 */
function playDrawTone(kind: 'tick' | 'pop' | 'done', muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'tick') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520 + Math.random() * 180, now);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.045);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (kind === 'pop') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.11);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.24);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      osc.frequency.setValueAtTime(783.99, now + 0.18);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.48);
    }

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore audio context restrictions
  }
}

export const BracketDrawModal: React.FC<BracketDrawModalProps> = ({
  tournament,
  onRedraw,
  onFinish,
}) => {
  const { matchups, drawOrder } = useMemo(
    () => extractBracketDrawSequence(tournament),
    [tournament],
  );

  const teamMap = useMemo(() => {
    const map = new Map<string, TournamentTeam>();
    for (const t of tournament.teams) {
      map.set(t.id, t);
    }
    return map;
  }, [tournament.teams]);

  const totalBalls = drawOrder.length;
  const [phase, setPhase] = useState<DrawPhase>(totalBalls > 0 ? 'mixing' : 'done');
  const [drawnCount, setDrawnCount] = useState(0);
  const [activeRevealIdx, setActiveRevealIdx] = useState<number | null>(null);
  const [muted, setMuted] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ballsRef = useRef<DrumBallBody[]>([]);
  const logoImgMapRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const phaseRef = useRef<DrawPhase>(phase);
  const ejectingBallRef = useRef<{
    teamId: string;
    startTime: number;
  } | null>(null);

  phaseRef.current = phase;

  // Dynamic ball radius scales nicely whether there are 2, 4, 6, 8, or 16 clubs
  const drumRadius = 112;
  const ballRadius = useMemo(() => {
    if (totalBalls <= 4) return 26;
    if (totalBalls <= 8) return 22;
    if (totalBalls <= 12) return 19;
    return 16.5;
  }, [totalBalls]);

  // Preload official club PNG logos onto Image objects for crisp canvas rendering
  useEffect(() => {
    const cache = logoImgMapRef.current;
    for (const team of tournament.teams) {
      const url = getClubLogoUrl(team.clubId) ?? getClubLogoUrl(team.name) ?? getClubLogoUrl(team.shortName);
      if (!url || cache.has(team.id)) continue;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = url;
      cache.set(team.id, img);
    }
  }, [tournament.teams]);

  // Reset physics balls when a fresh draw starts (tournament changes via Redraw)
  useEffect(() => {
    const initialIds = drawOrder.map((slot) => slot.teamId);
    ballsRef.current = initDrumBalls(initialIds, drumRadius, ballRadius, Date.now() % 99999);
    ejectingBallRef.current = null;
    setDrawnCount(0);
    setActiveRevealIdx(null);
    setPhase(initialIds.length > 0 ? 'mixing' : 'done');
  }, [drawOrder, ballRadius]);

  // Slower, dramatic broadcast pacing so each club & matchup reveal breathes cleanly
  const firstMixMs = 1500;
  const nextMixMs = totalBalls > 8 ? 820 : 1050;
  const revealHoldMs = totalBalls > 8 ? 1100 : 1400;

  // State machine: mixing -> revealing (eject ball & reveal club) -> next mixing -> done
  useEffect(() => {
    if (phase === 'done') return;

    if (phase === 'mixing') {
      if (drawnCount >= totalBalls) {
        setPhase('done');
        playDrawTone('done', muted);
        return;
      }

      const mixDuration = drawnCount === 0 ? firstMixMs : nextMixMs;
      const tickInterval = window.setInterval(() => {
        playDrawTone('tick', muted);
      }, 150);

      const timer = window.setTimeout(() => {
        const nextSlot = drawOrder[drawnCount];
        if (!nextSlot) {
          setPhase('done');
          return;
        }
        // Pull this club's ball out of the tumbling glass drum and launch it up the chute
        ballsRef.current = ballsRef.current.filter((b) => b.teamId !== nextSlot.teamId);
        ejectingBallRef.current = {
          teamId: nextSlot.teamId,
          startTime: performance.now(),
        };
        setActiveRevealIdx(drawnCount);
        setDrawnCount((prev) => prev + 1);
        setPhase('revealing');
        playDrawTone('pop', muted);
      }, mixDuration);

      return () => {
        window.clearInterval(tickInterval);
        window.clearTimeout(timer);
      };
    }

    if (phase === 'revealing') {
      const timer = window.setTimeout(() => {
        ejectingBallRef.current = null;
        if (drawnCount >= totalBalls) {
          setActiveRevealIdx(null);
          setPhase('done');
          playDrawTone('done', muted);
        } else {
          setPhase('mixing');
        }
      }, revealHoldMs);

      return () => window.clearTimeout(timer);
    }
  }, [phase, drawnCount, totalBalls, drawOrder, firstMixMs, nextMixMs, revealHoldMs, muted]);

  // Skip straight to full drawn result so user can review all matchups or jump right into bracket
  const handleSkipToResult = useCallback(() => {
    ballsRef.current = [];
    ejectingBallRef.current = null;
    setDrawnCount(totalBalls);
    setActiveRevealIdx(null);
    setPhase('done');
  }, [totalBalls]);

  // 60fps HTML5 Canvas Glass Lottery Globe with Club Shield Balls
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cssWidth = 300;
    const cssHeight = 328;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);

    const cx = cssWidth / 2;
    const cy = 176; // Center of glass sphere (leaves clean top room for ejection chute)
    let rafId = 0;
    let lastTs = performance.now();

    const drawClubBall = (
      x: number,
      y: number,
      r: number,
      angle: number,
      team: TournamentTeam | undefined,
      highlightGlow = false,
    ) => {
      if (!team) return;
      const readableColor = getReadableClubColor(team.color, team.trimColor);

      ctx.save();
      ctx.translate(x, y);

      // Outer glow when highlighted (ejecting ball)
      if (highlightGlow) {
        ctx.shadowColor = readableColor;
        ctx.shadowBlur = 18;
      } else {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 3;
      }

      // 1. Glossy 3D acrylic sphere body
      const sphereGrad = ctx.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.1, 0, 0, r);
      sphereGrad.addColorStop(0, '#273142');
      sphereGrad.addColorStop(0.68, '#10151E');
      sphereGrad.addColorStop(1, '#070A0F');
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = sphereGrad;
      ctx.fill();

      // Club-tinted metallic rim
      ctx.lineWidth = highlightGlow ? 2.8 : 2.2;
      ctx.strokeStyle = readableColor;
      ctx.stroke();
      ctx.restore();

      // 2. Club shield crest inside the ball (subtle natural tilt while staying readable)
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.arc(0, 0, r - 2.2, 0, Math.PI * 2);
      ctx.clip();

      const gentleTilt = Math.sin(angle) * 0.32;
      ctx.rotate(gentleTilt);

      const logoImg = logoImgMapRef.current.get(team.id);
      if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
        const logoSize = r * 1.46;
        ctx.drawImage(logoImg, -logoSize / 2, -logoSize / 2, logoSize, logoSize);
      } else {
        ctx.fillStyle = readableColor;
        ctx.font = `800 ${Math.round(r * 0.56)}px Barlow, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(team.shortName.slice(0, 3).toUpperCase(), 0, 1);
      }

      // 3. Curved specular glass dome shine on upper-left of the ball
      const shineGrad = ctx.createLinearGradient(-r, -r, r * 0.5, r * 0.5);
      shineGrad.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
      shineGrad.addColorStop(0.38, 'rgba(255, 255, 255, 0.08)');
      shineGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 0.34, r * 0.55, r * 0.32, -0.45, 0, Math.PI * 2);
      ctx.fillStyle = shineGrad;
      ctx.fill();

      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const dtSec = Math.min(0.033, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const timeSec = now / 1000;
      const curPhase = phaseRef.current;
      const turboSpin = curPhase === 'mixing';

      // Step rigid-body ball physics inside circular glass globe
      if (ballsRef.current.length > 0) {
        ballsRef.current = stepDrumPhysics(
          ballsRef.current,
          drumRadius,
          dtSec,
          turboSpin,
          timeSec,
        );
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssWidth, cssHeight);

      // 1. Subtle studio floor reflection under pedestal
      const floorGlow = ctx.createRadialGradient(cx, 304, 10, cx, 304, 122);
      floorGlow.addColorStop(
        0,
        curPhase === 'done'
          ? 'rgba(226, 200, 120, 0.22)'
          : turboSpin
            ? 'rgba(74, 222, 128, 0.22)'
            : 'rgba(148, 163, 184, 0.14)',
      );
      floorGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = floorGlow;
      ctx.beginPath();
      ctx.ellipse(cx, 304, 122, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Refined Brushed-Glass Exit Chute
      const chuteW = 50;
      const chuteTop = 8;
      const chuteBottom = cy - drumRadius + 16;
      const chuteGrad = ctx.createLinearGradient(cx - chuteW / 2, 0, cx + chuteW / 2, 0);
      chuteGrad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
      chuteGrad.addColorStop(0.28, 'rgba(22, 29, 41, 0.78)');
      chuteGrad.addColorStop(0.75, 'rgba(10, 14, 20, 0.88)');
      chuteGrad.addColorStop(1, 'rgba(255, 255, 255, 0.16)');
      ctx.fillStyle = chuteGrad;
      ctx.strokeStyle =
        curPhase === 'revealing'
          ? 'rgba(255, 255, 255, 0.42)'
          : 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.roundRect(cx - chuteW / 2, chuteTop, chuteW, chuteBottom - chuteTop, [16, 16, 4, 4]);
      ctx.fill();
      ctx.stroke();

      // Metallic flange collar where chute joins the sphere
      const collarY = cy - drumRadius - 2;
      const collarGrad = ctx.createLinearGradient(cx - 32, collarY, cx + 32, collarY);
      collarGrad.addColorStop(0, '#1D2430');
      collarGrad.addColorStop(0.5, '#3E4756');
      collarGrad.addColorStop(1, '#1A202B');
      ctx.fillStyle = collarGrad;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cx - 31, collarY, 62, 10, 4);
      ctx.fill();
      ctx.stroke();

      // 3. Sculpted Obsidian Pedestal Base
      const baseGrad = ctx.createLinearGradient(cx - 68, cy + drumRadius - 12, cx + 68, 308);
      baseGrad.addColorStop(0, '#1B222E');
      baseGrad.addColorStop(0.5, '#10141C');
      baseGrad.addColorStop(1, '#090C11');
      ctx.fillStyle = baseGrad;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - 54, cy + drumRadius - 12);
      ctx.lineTo(cx + 54, cy + drumRadius - 12);
      ctx.lineTo(cx + 72, 305);
      ctx.quadraticCurveTo(cx, 315, cx - 72, 305);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle hairline trim on pedestal
      const turbinePulse = turboSpin ? 0.55 + 0.35 * Math.sin(timeSec * 12) : 0.4;
      ctx.fillStyle =
        curPhase === 'done'
          ? 'rgba(226, 200, 120, 0.85)'
          : `rgba(74, 222, 128, ${turbinePulse})`;
      ctx.beginPath();
      ctx.roundRect(cx - 28, 294, 56, 3.5, 2);
      ctx.fill();

      // 4. Smoked Obsidian Glass Sphere Interior
      const sphereBg = ctx.createRadialGradient(
        cx - 34,
        cy - 44,
        14,
        cx,
        cy,
        drumRadius + 6,
      );
      if (curPhase === 'done') {
        sphereBg.addColorStop(0, 'rgba(42, 48, 60, 0.72)');
        sphereBg.addColorStop(0.55, 'rgba(15, 19, 27, 0.9)');
        sphereBg.addColorStop(1, 'rgba(7, 9, 13, 0.98)');
      } else {
        sphereBg.addColorStop(0, 'rgba(34, 46, 62, 0.65)');
        sphereBg.addColorStop(0.62, 'rgba(12, 16, 24, 0.88)');
        sphereBg.addColorStop(1, 'rgba(6, 8, 12, 0.96)');
      }
      ctx.beginPath();
      ctx.arc(cx, cy, drumRadius + 2, 0, Math.PI * 2);
      ctx.fillStyle = sphereBg;
      ctx.fill();

      // 5. Delicate Vortex Arcs & Ambient Halo inside Globe
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, drumRadius, 0, Math.PI * 2);
      ctx.clip();

      if (curPhase === 'done') {
        // Soft champagne spotlight bloom behind completed React emblem
        const doneHalo = ctx.createRadialGradient(cx, cy, 8, cx, cy, drumRadius * 0.9);
        doneHalo.addColorStop(0, 'rgba(226, 200, 120, 0.16)');
        doneHalo.addColorStop(0.55, 'rgba(74, 222, 128, 0.05)');
        doneHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = doneHalo;
        ctx.beginPath();
        ctx.arc(cx, cy, drumRadius * 0.9, 0, Math.PI * 2);
        ctx.fill();

        // Thin precision concentric decorative rings
        ctx.strokeStyle = 'rgba(226, 200, 120, 0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, 84, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.beginPath();
        ctx.arc(cx, cy, 98, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const spinSpeed = turboSpin ? 4.4 : 1.5;
        for (let ring = 0; ring < 3; ring++) {
          const rRing = drumRadius * (0.48 + ring * 0.22);
          const startAng = timeSec * spinSpeed * (ring % 2 === 0 ? 1 : -1) + ring * 2.1;
          ctx.beginPath();
          ctx.arc(cx, cy, rRing, startAng, startAng + Math.PI * 0.6);
          ctx.strokeStyle = turboSpin
            ? `rgba(74, 222, 128, ${0.12 + ring * 0.04})`
            : `rgba(255, 255, 255, ${0.06 + ring * 0.02})`;
          ctx.lineWidth = turboSpin ? 1.8 : 1.2;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        if (turboSpin) {
          const jetGrad = ctx.createLinearGradient(cx, cy + drumRadius, cx, cy - 20);
          jetGrad.addColorStop(0, 'rgba(74, 222, 128, 0.18)');
          jetGrad.addColorStop(1, 'rgba(74, 222, 128, 0)');
          ctx.fillStyle = jetGrad;
          ctx.beginPath();
          ctx.moveTo(cx - 24, cy + drumRadius);
          ctx.lineTo(cx - 46, cy - 10);
          ctx.lineTo(cx + 46, cy - 10);
          ctx.lineTo(cx + 24, cy + drumRadius);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 6. Draw all remaining Club Shield Balls tumbling inside the glass globe
      for (const ball of ballsRef.current) {
        drawClubBall(
          cx + ball.x,
          cy + ball.y,
          ball.radius,
          ball.angle,
          teamMap.get(ball.teamId),
          false,
        );
      }

      ctx.restore(); // end sphere clip

      // 7. Ejecting Ball Rising Through the Top Chute (smoother, slightly slower ascent)
      if (ejectingBallRef.current) {
        const elapsed = now - ejectingBallRef.current.startTime;
        const progress = Math.min(1, elapsed / 420);
        const easeOut = 1 - Math.pow(1 - progress, 3);
        const startY = cy - drumRadius + 24;
        const targetY = 34;
        const curY = startY + (targetY - startY) * easeOut;
        const curR = ballRadius * (1 + 0.16 * easeOut);

        drawClubBall(
          cx,
          curY,
          curR,
          (1 - easeOut) * 2.4,
          teamMap.get(ejectingBallRef.current.teamId),
          true,
        );
      }

      // 8. Refined Metallic Glass Rim & Crisp Specular Glare Overlay
      ctx.beginPath();
      ctx.arc(cx, cy, drumRadius + 2, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle =
        curPhase === 'done'
          ? 'rgba(226, 200, 120, 0.45)'
          : turboSpin
            ? 'rgba(74, 222, 128, 0.45)'
            : 'rgba(255, 255, 255, 0.2)';
      ctx.stroke();

      // Inner hairline glass bevel
      ctx.beginPath();
      ctx.arc(cx, cy, drumRadius - 2.5, 0, Math.PI * 2);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.stroke();

      // Upper-left soft curved glass reflection
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, drumRadius - 7, Math.PI * 1.1, Math.PI * 1.44);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();

      // Lower-right subtle counter-reflection
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, drumRadius - 9, Math.PI * 0.12, Math.PI * 0.34);
      ctx.strokeStyle =
        curPhase === 'done'
          ? 'rgba(226, 200, 120, 0.14)'
          : 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();

      ctx.restore(); // end DPR scale
      if (curPhase !== 'done' || ballsRef.current.length > 0 || ejectingBallRef.current) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [ballRadius, teamMap, phase]);

  // Build quick lookup: slotKey ("fixtureId:side") -> draw index (0..N-1)
  const slotDrawIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    drawOrder.forEach((slot, idx) => {
      map.set(`${slot.fixtureId}:${slot.side}`, idx);
    });
    return map;
  }, [drawOrder]);

  const activeSlot = activeRevealIdx !== null ? drawOrder[activeRevealIdx] : null;
  const upcomingSlot = phase === 'mixing' && drawnCount < totalBalls ? drawOrder[drawnCount] : null;
  const spotlightSlot = activeSlot ?? (upcomingSlot?.side === 'away' ? upcomingSlot : null);
  const activeMatch = spotlightSlot
    ? matchups.find((m) => m.fixtureId === spotlightSlot.fixtureId) ?? null
    : null;
  const activeTeam = activeSlot ? teamMap.get(activeSlot.teamId) : null;
  const isWaitingForOpponent = phase === 'mixing' && Boolean(upcomingSlot?.side === 'away' && activeMatch);

  const activeHomeIdx = activeMatch
    ? slotDrawIndexMap.get(`${activeMatch.fixtureId}:home`)
    : undefined;
  const activeAwayIdx = activeMatch
    ? slotDrawIndexMap.get(`${activeMatch.fixtureId}:away`)
    : undefined;
  const activeHomeTeam =
    activeMatch && activeHomeIdx !== undefined && activeHomeIdx < drawnCount
      ? teamMap.get(activeMatch.homeTeamId) ?? null
      : null;
  const activeAwayTeam =
    activeMatch && !activeMatch.isBye && activeAwayIdx !== undefined && activeAwayIdx < drawnCount
      ? teamMap.get(activeMatch.awayTeamId) ?? null
      : null;
  const activeHomeColor = activeHomeTeam
    ? getReadableClubColor(activeHomeTeam.color, activeHomeTeam.trimColor)
    : '#9AA4B2';
  const activeAwayColor = activeAwayTeam
    ? getReadableClubColor(activeAwayTeam.color, activeAwayTeam.trimColor)
    : '#9AA4B2';

  const stageTitle = matchups[0]?.stageLabel ?? 'Chaveamento';
  const remainingCount = Math.max(0, totalBalls - drawnCount);

  return (
    <div
      data-testid="bracket-draw-modal"
      data-state={phase}
      data-drawn-count={drawnCount}
      role="dialog"
      aria-modal="true"
      aria-label="Sorteio das Chaves"
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#07090C]/[0.98] px-4 py-4 sm:px-6 sm:py-6"
      style={{
        backgroundImage: activeTeam
          ? `radial-gradient(circle at 28% 36%, ${activeTeam.color}22 0%, rgba(7,9,12,0.98) 58%)`
          : 'radial-gradient(circle at 28% 36%, rgba(255,255,255,0.04) 0%, rgba(7,9,12,0.98) 58%)',
      }}
    >
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 sm:gap-5">
        {/* Top Broadcast Bar */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#12161E] text-[#E2C878] sm:h-9 sm:w-9">
              <TrophyBracketIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-[15px] font-extrabold tracking-tight text-[#F4F6F9] uppercase leading-tight sm:text-2xl">
                Sorteio das Chaves
              </h2>
              <div className="flex items-center gap-1.5 font-mono-num text-[11px] text-[#8F99A8]">
                <span>{stageTitle}</span>
                <span aria-hidden="true" className="text-white/20">·</span>
                <span className="font-semibold text-[#4ADE80]">
                  {drawnCount}/{totalBalls} {totalBalls === 1 ? 'clube' : 'clubes'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
            <button
              type="button"
              onClick={() => setMuted((prev) => !prev)}
              aria-label={muted ? 'Ativar som do sorteio' : 'Silenciar som do sorteio'}
              className="btn-carbon min-h-[38px] cursor-pointer rounded-xl px-2.5 text-[11px] font-semibold whitespace-nowrap sm:min-h-[40px] sm:px-3 sm:text-xs"
            >
              {muted ? 'Mudo' : 'Som'}
            </button>

            {phase !== 'done' ? (
              <button
                type="button"
                data-testid="skip-bracket-draw-btn"
                onClick={handleSkipToResult}
                className="btn-carbon min-h-[38px] cursor-pointer rounded-xl px-3 text-[11px] font-semibold text-white whitespace-nowrap sm:min-h-[40px] sm:px-4 sm:text-xs"
              >
                Pular
              </button>
            ) : (
              <button
                type="button"
                aria-label="Fechar sorteio"
                onClick={onFinish}
                className="btn-carbon flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl sm:h-10 sm:w-10"
              >
                <CloseCrossIcon className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Main 2-Column Studio Stage: Glass Lottery Globe (Left) + Confrontos Board (Right) */}
        <div className="grid flex-1 grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(310px,370px)_1fr] lg:gap-7">
          {/* LEFT: Refined Smoked-Glass Lottery Globe & Live VS Matchup Spotlight */}
          <div className="flex flex-col items-center justify-center gap-3.5 rounded-2xl border border-white/[0.08] bg-[#0D1016] p-4 sm:p-5">
            <div className="relative flex flex-col items-center">
              <canvas
                ref={canvasRef}
                data-testid="bracket-draw-globe"
                aria-label="Globo de sorteio com as bolinhas dos escudos dos clubes"
                className="h-[328px] w-[300px] max-w-full select-none"
              />

              {/* Crisp Vector Completed Emblem centered over the smoked-glass sphere */}
              {phase === 'done' && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-[176px] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2 text-center"
                >
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#E2C878]/35 bg-[#161922]/85 text-[#E2C878] shadow-[0_0_28px_rgba(226,200,120,0.18)]">
                    <TrophyBracketIcon className="h-7 w-7" />
                  </div>
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="font-mono-num text-[10px] font-semibold tracking-[0.22em] text-[#9AA4B2] uppercase">
                      Sorteio
                    </span>
                    <span className="font-display text-[17px] font-black tracking-[0.06em] text-[#F2F4F7] uppercase leading-none">
                      Concluído
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Live Full-Matchup Spotlight Plate (shows Real Madrid vs PSG live!) */}
            <div className="flex min-h-[104px] w-full flex-col items-center justify-center rounded-xl border border-white/[0.08] bg-[#12161F] px-3.5 py-3 text-center">
              {(phase === 'revealing' || isWaitingForOpponent) && activeMatch && spotlightSlot ? (
                <div
                  key={activeMatch.fixtureId}
                  data-testid="bracket-draw-spotlight"
                  className="flex w-full flex-col gap-2"
                >
                  <div className="font-mono-num text-[10px] font-bold tracking-[0.14em] text-[#9AA4B2] uppercase">
                    Confronto {activeMatch.matchNumber} · {activeMatch.stageLabel}
                  </div>

                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    {/* Home Club */}
                    <div className="flex min-w-0 flex-col items-center gap-1 rounded-lg px-1.5 py-1">
                      {activeHomeTeam ? (
                        <div
                          key={activeHomeTeam.id}
                          className={`flex min-w-0 max-w-full flex-col items-center gap-1 ${
                            phase === 'revealing' && activeSlot?.side === 'home' ? 'animate-draw-club' : ''
                          }`}
                        >
                          <ClubShieldBadge
                            shortName={activeHomeTeam.shortName}
                            clubName={activeHomeTeam.name}
                            color={activeHomeTeam.color}
                            size="sm"
                          />
                          <span
                            className="max-w-full truncate font-display text-xs font-extrabold uppercase sm:text-[13px]"
                            style={{ color: activeHomeColor }}
                          >
                            {activeHomeTeam.name}
                          </span>
                        </div>
                      ) : (
                        <span className="font-mono-num text-[11px] text-[#647082]">?</span>
                      )}
                    </div>

                    {/* VS / BYE Arrow */}
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full border font-mono-num text-[10px] font-black ${
                        activeHomeTeam && (activeMatch.isBye || activeAwayTeam)
                          ? 'border-[#4ADE80]/40 bg-[#0D2116] text-[#4ADE80]'
                          : 'border-white/[0.1] bg-[#0B0E14] text-[#8B95A5]'
                      }`}
                    >
                      {activeMatch.isBye ? '→' : 'VS'}
                    </span>

                    {/* Away Club (or waiting slot / BYE) */}
                    <div className="flex min-w-0 flex-col items-center gap-1 rounded-lg px-1.5 py-1">
                      {activeMatch.isBye ? (
                        <>
                          <span className="font-mono-num text-xs font-bold text-[#9AA4B2] uppercase">
                            BYE
                          </span>
                          <span className="text-[10px] text-[#647082]">Avança direto</span>
                        </>
                      ) : activeAwayTeam ? (
                        <div
                          key={activeAwayTeam.id}
                          className={`flex min-w-0 max-w-full flex-col items-center gap-1 ${
                            phase === 'revealing' && activeSlot?.side === 'away' ? 'animate-draw-club' : ''
                          }`}
                        >
                          <ClubShieldBadge
                            shortName={activeAwayTeam.shortName}
                            clubName={activeAwayTeam.name}
                            color={activeAwayTeam.color}
                            size="sm"
                          />
                          <span
                            className="max-w-full truncate font-display text-xs font-extrabold uppercase sm:text-[13px]"
                            style={{ color: activeAwayColor }}
                          >
                            {activeAwayTeam.name}
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-1">
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-full border border-dashed font-mono-num text-xs font-bold ${
                              isWaitingForOpponent
                                ? 'border-[#E2C878]/55 bg-[#171611] text-[#E2C878]'
                                : 'border-white/[0.18] bg-[#0B0E14] text-[#647082]'
                            }`}
                          >
                            ?
                          </div>
                          <span
                            className={`font-mono-num text-[10px] uppercase ${
                              isWaitingForOpponent ? 'text-[#E2C878]' : 'text-[#647082]'
                            }`}
                          >
                            {isWaitingForOpponent ? 'Sorteando...' : 'Aguardando'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : phase === 'mixing' ? (
                <div className="flex flex-col items-center gap-1">
                  <span className="font-display text-sm font-extrabold tracking-[0.06em] text-[#4ADE80] uppercase">
                    Girando as bolinhas...
                  </span>
                  <span className="font-mono-num text-[11px] text-[#8F99A8]">
                    {remainingCount} {remainingCount === 1 ? 'escudo restante' : 'escudos restantes'} no globo
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1">
                  <span className="font-display text-base font-extrabold tracking-[0.04em] text-[#F2F4F7] uppercase">
                    Chaves Definidas
                  </span>
                  <span className="text-xs text-[#8B95A5]">
                    {totalBalls} clubes sorteados em {matchups.length} {matchups.length === 1 ? 'confronto' : 'confrontos'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Live Confrontos Board with Actions Directly Above Heading */}
          <div className="flex flex-col gap-3.5">
            {/* Primary Actions directly above Confrontos Sorteados once complete */}
            {phase === 'done' && (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <button
                  type="button"
                  data-testid="finish-bracket-draw-btn"
                  onClick={onFinish}
                  className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F2F4F7] px-6 font-display text-sm font-extrabold tracking-[0.04em] text-[#0A0C0F] uppercase whitespace-nowrap transition-colors hover:bg-white active:scale-[0.985]"
                >
                  <TrophyBracketIcon className="h-4 w-4" />
                  Ver Chaveamento
                </button>
                <button
                  type="button"
                  data-testid="redraw-bracket-btn"
                  onClick={onRedraw}
                  className="btn-carbon inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-[#F2F4F7] whitespace-nowrap"
                >
                  <ShuffleCleanIcon className="h-4 w-4 text-[#9AA4B2]" />
                  Sortear Novamente
                </button>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold tracking-[0.04em] text-[#F2F4F7] uppercase sm:text-lg">
                Confrontos Sorteados
              </h3>
              <span className="font-mono-num text-xs text-[#8B95A5]">
                {matchups.length} {matchups.length === 1 ? 'jogo' : 'jogos'}
              </span>
            </div>

            <div
              data-testid="bracket-draw-matchups"
              className={`grid gap-3 ${
                matchups.length >= 4 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {matchups.map((match) => {
                const homeIdx = slotDrawIndexMap.get(`${match.fixtureId}:home`);
                const awayIdx = slotDrawIndexMap.get(`${match.fixtureId}:away`);

                const homeRevealed = homeIdx !== undefined && homeIdx < drawnCount;
                const awayRevealed = awayIdx !== undefined && awayIdx < drawnCount;
                const homeIsNext = phase === 'mixing' && homeIdx === drawnCount;
                const awayIsNext = phase === 'mixing' && awayIdx === drawnCount;

                const homeTeam = homeRevealed ? teamMap.get(match.homeTeamId) : undefined;
                const awayTeam = awayRevealed ? teamMap.get(match.awayTeamId) : undefined;

                const homeColor = homeTeam
                  ? getReadableClubColor(homeTeam.color, homeTeam.trimColor)
                  : '#9AA4B2';
                const awayColor = awayTeam
                  ? getReadableClubColor(awayTeam.color, awayTeam.trimColor)
                  : '#9AA4B2';

                const isCompleteMatch = homeRevealed && (match.isBye || awayRevealed);

                return (
                  <div
                    key={match.fixtureId}
                    data-testid={`draw-matchup-${match.matchNumber}`}
                    className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 transition-colors sm:p-4 ${
                      isCompleteMatch
                        ? 'border-white/[0.11] bg-[#11151C]'
                        : homeIsNext || awayIsNext
                          ? 'border-[#E2C878]/40 bg-[#151820]'
                          : 'border-white/[0.06] bg-[#0D1016]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[11px] font-semibold tracking-[0.08em] text-[#8B95A5] uppercase">
                        Confronto {match.matchNumber}
                      </span>
                      <span className="font-mono-num text-[10px] font-medium text-[#647082] uppercase">
                        {match.stageLabel}
                      </span>
                    </div>

                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                      {/* Home Club Slot */}
                      <div
                        className={`flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-center ${
                          homeTeam
                            ? 'border-white/[0.07] bg-[#0A0D12]'
                            : homeIsNext
                              ? 'border-dashed border-[#E2C878]/45 bg-[#171611]'
                              : 'border-dashed border-white/[0.06] bg-[#090C11]'
                        }`}
                      >
                        {homeTeam ? (
                          <div className="animate-draw-club flex flex-col items-center gap-1.5 min-w-0 max-w-full">
                            <ClubShieldBadge
                              shortName={homeTeam.shortName}
                              clubName={homeTeam.name}
                              color={homeTeam.color}
                              size="sm"
                            />
                            <span
                              className="max-w-full truncate font-display text-xs font-extrabold uppercase sm:text-[13px]"
                              style={{ color: homeColor }}
                            >
                              {homeTeam.name}
                            </span>
                          </div>
                        ) : (
                          <span className="font-mono-num text-[10px] font-semibold text-[#647080] uppercase">
                            {homeIsNext ? 'Sorteando...' : 'Aguardando'}
                          </span>
                        )}
                      </div>

                      {/* VS Divider */}
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full border font-mono-num text-[10px] font-black ${
                          isCompleteMatch
                            ? 'border-[#4ADE80]/30 bg-[#0D2116] text-[#4ADE80]'
                            : 'border-white/[0.08] bg-[#12161E] text-[#647080]'
                        }`}
                      >
                        {match.isBye ? '→' : 'VS'}
                      </div>

                      {/* Away Club Slot (or BYE) */}
                      <div
                        className={`flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-center ${
                          match.isBye
                            ? 'border-dashed border-white/[0.07] bg-[#090C11]'
                            : awayTeam
                              ? 'border-white/[0.07] bg-[#0A0D12]'
                              : awayIsNext
                                ? 'border-dashed border-[#E2C878]/45 bg-[#171611]'
                                : 'border-dashed border-white/[0.06] bg-[#090C11]'
                        }`}
                      >
                        {match.isBye ? (
                          <div className="flex flex-col items-center gap-0.5">
                            <span className="font-mono-num text-[11px] font-bold text-[#8F99A8] uppercase">
                              BYE
                            </span>
                            <span className="text-[10px] text-[#647080]">Avança direto</span>
                          </div>
                        ) : awayTeam ? (
                          <div className="animate-draw-club flex flex-col items-center gap-1.5 min-w-0 max-w-full">
                            <ClubShieldBadge
                              shortName={awayTeam.shortName}
                              clubName={awayTeam.name}
                              color={awayTeam.color}
                              size="sm"
                            />
                            <span
                              className="max-w-full truncate font-display text-xs font-extrabold uppercase sm:text-[13px]"
                              style={{ color: awayColor }}
                            >
                              {awayTeam.name}
                            </span>
                          </div>
                        ) : (
                          <span className="font-mono-num text-[10px] font-semibold text-[#647080] uppercase">
                            {awayIsNext ? 'Sorteando...' : 'Aguardando'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
