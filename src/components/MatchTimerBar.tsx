import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  formatMatchClock,
  playFullTimeTripleWhistle,
  playRefereeWhistle,
  unlockWhistleAudio,
} from '../game/whistleAudio';

type TimerMode = 'free' | '5m' | '7m' | '8m' | '10m';
type TimerStatus = 'idle' | 'running' | 'paused' | 'finished';

const MODE_OPTIONS: ReadonlyArray<{
  id: TimerMode;
  label: string;
  durationSeconds: number;
  testId: string;
}> = [
  { id: 'free', label: 'Livre', durationSeconds: 0, testId: 'timer-mode-free' },
  { id: '5m', label: '5 min', durationSeconds: 5 * 60, testId: 'timer-preset-5' },
  { id: '7m', label: '7 min', durationSeconds: 7 * 60, testId: 'timer-preset-7' },
  { id: '8m', label: '8 min', durationSeconds: 8 * 60, testId: 'timer-preset-8' },
  { id: '10m', label: '10 min', durationSeconds: 10 * 60, testId: 'timer-preset-10' },
];

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
}

const WhistleIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M11 5h8a2 2 0 0 1 2 2v1.5a2 2 0 0 1-2 2h-1.8a5.5 5.5 0 1 1-6.2-5.5Z" />
    <circle cx="9.5" cy="14" r="2" />
    <path d="M13 5V3" />
    <path d="M16.5 5.2 18 3.2" />
  </svg>
);

function getBaseSecondsForMode(mode: TimerMode): number {
  if (mode === '5m') return 5 * 60;
  if (mode === '7m') return 7 * 60;
  if (mode === '8m') return 8 * 60;
  if (mode === '10m') return 10 * 60;
  return 0;
}

export const MatchTimerBar: React.FC = () => {
  const [mode, setMode] = useState<TimerMode>('free');
  const [displaySeconds, setDisplaySeconds] = useState<number>(0);
  const [status, setStatus] = useState<TimerStatus>('idle');
  const [whistleFlash, setWhistleFlash] = useState<boolean>(false);

  // Drift-free timing refs
  const endTimeMsRef = useRef<number | null>(null);
  const startTimeMsRef = useRef<number | null>(null);
  const elapsedBeforePauseMsRef = useRef<number>(0);
  const remainingBeforePauseMsRef = useRef<number>(0);

  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const whistleFlashTimerRef = useRef<number | null>(null);

  const releaseWakeLock = useCallback(async () => {
    const sentinel = wakeLockRef.current;
    wakeLockRef.current = null;
    if (sentinel && !sentinel.released) {
      try {
        await sentinel.release();
      } catch {
        // Ignore wake lock release errors
      }
    }
  }, []);

  const acquireWakeLock = useCallback(async () => {
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      };
      if (!nav.wakeLock?.request) return;
      if (wakeLockRef.current && !wakeLockRef.current.released) return;
      wakeLockRef.current = await nav.wakeLock.request('screen');
    } catch {
      // Wake Lock not supported or denied
    }
  }, []);

  // Manage Screen Wake Lock while timer is running + re-acquire on tab return
  useEffect(() => {
    if (status === 'running') {
      void acquireWakeLock();
      const handleVisibility = () => {
        if (document.visibilityState === 'visible') {
          void acquireWakeLock();
        }
      };
      document.addEventListener('visibilitychange', handleVisibility);
      return () => {
        document.removeEventListener('visibilitychange', handleVisibility);
        void releaseWakeLock();
      };
    }
    void releaseWakeLock();
    return undefined;
  }, [status, acquireWakeLock, releaseWakeLock]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      void releaseWakeLock();
      if (whistleFlashTimerRef.current) {
        window.clearTimeout(whistleFlashTimerRef.current);
      }
    };
  }, [releaseWakeLock]);

  // Drift-free tick for both Livre (count-up) and Timed (countdown) modes
  useEffect(() => {
    if (status !== 'running') return;
    const interval = window.setInterval(() => {
      if (mode === 'free') {
        if (startTimeMsRef.current === null) return;
        const totalMs = elapsedBeforePauseMsRef.current + (Date.now() - startTimeMsRef.current);
        setDisplaySeconds(Math.floor(totalMs / 1000));
        return;
      }

      if (endTimeMsRef.current === null) return;
      const msLeft = endTimeMsRef.current - Date.now();
      if (msLeft <= 0) {
        endTimeMsRef.current = null;
        remainingBeforePauseMsRef.current = 0;
        setDisplaySeconds(0);
        setStatus('finished');
        playFullTimeTripleWhistle();
      } else {
        setDisplaySeconds(Math.ceil(msLeft / 1000));
      }
    }, 200);
    return () => window.clearInterval(interval);
  }, [status, mode]);

  const handleSelectMode = (nextMode: TimerMode) => {
    if (status === 'running') return;
    const baseSecs = getBaseSecondsForMode(nextMode);
    endTimeMsRef.current = null;
    startTimeMsRef.current = null;
    elapsedBeforePauseMsRef.current = 0;
    remainingBeforePauseMsRef.current = baseSecs * 1000;
    setMode(nextMode);
    setDisplaySeconds(baseSecs);
    setStatus('idle');
  };

  const handleStartOrResume = () => {
    unlockWhistleAudio();
    if (mode === 'free') {
      if (status === 'idle' || status === 'finished') {
        elapsedBeforePauseMsRef.current = 0;
        setDisplaySeconds(0);
      }
      startTimeMsRef.current = Date.now();
      setStatus('running');
      return;
    }

    const baseSecs = getBaseSecondsForMode(mode);
    const msToRun =
      status === 'paused' && remainingBeforePauseMsRef.current > 0
        ? remainingBeforePauseMsRef.current
        : (displaySeconds > 0 ? displaySeconds : baseSecs) * 1000;

    if (displaySeconds <= 0) {
      setDisplaySeconds(baseSecs);
    }
    endTimeMsRef.current = Date.now() + msToRun;
    setStatus('running');
  };

  const handlePause = () => {
    if (mode === 'free') {
      if (startTimeMsRef.current !== null) {
        elapsedBeforePauseMsRef.current += Date.now() - startTimeMsRef.current;
        setDisplaySeconds(Math.floor(elapsedBeforePauseMsRef.current / 1000));
        startTimeMsRef.current = null;
      }
    } else if (endTimeMsRef.current !== null) {
      const msLeft = Math.max(0, endTimeMsRef.current - Date.now());
      remainingBeforePauseMsRef.current = msLeft;
      setDisplaySeconds(Math.ceil(msLeft / 1000));
      endTimeMsRef.current = null;
    }
    setStatus('paused');
  };

  const handleReset = () => {
    const baseSecs = getBaseSecondsForMode(mode);
    endTimeMsRef.current = null;
    startTimeMsRef.current = null;
    elapsedBeforePauseMsRef.current = 0;
    remainingBeforePauseMsRef.current = baseSecs * 1000;
    setDisplaySeconds(baseSecs);
    setStatus('idle');
  };

  const handleManualWhistle = () => {
    // Call playRefereeWhistle directly inside the tap gesture so mobile Safari/Chrome
    // never drops the user-activation token before the loud WAV plays.
    playRefereeWhistle(0.56);
    setWhistleFlash(true);
    if (whistleFlashTimerRef.current) window.clearTimeout(whistleFlashTimerRef.current);
    whistleFlashTimerRef.current = window.setTimeout(() => setWhistleFlash(false), 620);
  };

  const isLowTime =
    mode !== 'free' && status === 'running' && displaySeconds > 0 && displaySeconds <= 60;
  const isFinished = status === 'finished';

  const statusText =
    status === 'running'
      ? 'Partida em andamento'
      : status === 'paused'
        ? 'Cronômetro pausado'
        : isFinished
          ? 'Fim de jogo'
          : 'Pronto pra começar';

  return (
    <div
      data-testid="match-timer-bar"
      className={`relative mt-4 rounded-2xl border px-4 py-5 text-center transition-colors sm:px-6 sm:py-6 ${
        isFinished
          ? 'border-[#F87171]/35 bg-[#150F12]'
          : status === 'running'
            ? 'border-[#22C55E]/28 bg-[#0D1014]'
            : 'border-white/[0.07] bg-[#0D1014]'
      }`}
    >
      {/* Referee Whistle button tucked in top-right (large tap target on mobile) */}
      <button
        type="button"
        data-testid="referee-whistle-btn"
        aria-label="Tocar apito do árbitro"
        title="Apito do árbitro"
        onClick={handleManualWhistle}
        className={`absolute right-3 top-3 inline-flex min-h-[40px] min-w-[40px] cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-xl border px-3 text-[11px] font-semibold transition-all active:scale-95 sm:right-4 sm:top-4 ${
          whistleFlash
            ? 'border-white bg-[#F2F4F7] text-[#0A0C0F] shadow-[0_0_22px_rgba(255,255,255,0.45)]'
            : 'border-white/[0.1] bg-white/[0.06] text-[#CBD5E1] hover:bg-white/[0.12] hover:text-white'
        }`}
      >
        <WhistleIcon className="h-4 w-4 shrink-0" />
        <span className="hidden sm:inline">Apito</span>
      </button>

      {/* Quiet Label */}
      <div className="px-10 font-mono-num text-[11px] font-medium tracking-[0.12em] text-[#7F8A9A] uppercase sm:px-0">
        Cronômetro
      </div>

      {/* Giant Centered Clock */}
      <div className="mt-2 flex justify-center">
        <span
          data-testid="match-timer-display"
          data-status={status}
          data-mode={mode}
          className={`font-display tabular-nums text-[56px] font-extrabold leading-none tracking-tight sm:text-[66px] ${
            isFinished
              ? 'text-[#F87171]'
              : isLowTime
                ? 'text-[#D4AF37]'
                : status === 'running'
                  ? 'text-[#4ADE80]'
                  : 'text-[#F2F4F7]'
          }`}
        >
          {formatMatchClock(displaySeconds)}
        </span>
      </div>

      {/* Centered Status Subtitle */}
      <div
        data-testid="timer-status-text"
        className={`mt-2 text-xs font-medium sm:text-[13px] ${
          isFinished
            ? 'text-[#FCA5A5]'
            : status === 'running'
              ? 'text-[#86EFAC]'
              : status === 'paused'
                ? 'text-[#D4AF37]'
                : 'text-[#7F8A9A]'
        }`}
      >
        {statusText}
      </div>

      {/* Segmented Duration Switcher */}
      <div className="mt-5 inline-flex max-w-full flex-wrap items-center justify-center gap-0.5 rounded-xl border border-white/[0.07] bg-white/[0.03] p-1 sm:flex-nowrap">
        {MODE_OPTIONS.map((opt) => {
          const active = mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={opt.testId}
              disabled={status === 'running'}
              onClick={() => handleSelectMode(opt.id)}
              className={`min-h-[38px] cursor-pointer whitespace-nowrap rounded-lg px-2.5 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 sm:px-3.5 sm:text-xs ${
                active
                  ? 'bg-white/[0.12] font-semibold text-white'
                  : 'text-[#8B95A5] hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Primary Action Row: Iniciar / Pausar | Zerar */}
      <div className="mx-auto mt-4 grid max-w-sm grid-cols-2 gap-2.5 sm:mt-5">
        {status === 'running' ? (
          <button
            type="button"
            data-testid="timer-pause-btn"
            onClick={handlePause}
            className="min-h-[48px] cursor-pointer rounded-xl border border-white/[0.14] bg-white/[0.07] px-5 text-sm font-semibold text-white transition-all hover:bg-white/[0.12] active:scale-[0.985]"
          >
            Pausar
          </button>
        ) : (
          <button
            type="button"
            data-testid="timer-start-btn"
            onClick={handleStartOrResume}
            className="min-h-[48px] cursor-pointer rounded-xl bg-[#F2F4F7] px-5 text-sm font-semibold text-[#0A0C0F] transition-all hover:bg-white active:scale-[0.985]"
          >
            {status === 'paused' ? 'Retomar' : 'Iniciar'}
          </button>
        )}

        <button
          type="button"
          data-testid="timer-reset-btn"
          onClick={handleReset}
          className="min-h-[48px] cursor-pointer rounded-xl border border-white/[0.09] bg-transparent px-5 text-sm font-medium text-[#CBD5E1] transition-all hover:border-white/[0.2] hover:bg-white/[0.04] hover:text-white active:scale-[0.985]"
        >
          Zerar
        </button>
      </div>
    </div>
  );
};
