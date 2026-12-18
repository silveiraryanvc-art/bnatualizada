import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  formatMatchClock,
  playFullTimeTripleWhistle,
  playRefereeWhistle,
  unlockWhistleAudio,
} from '../game/whistleAudio';

type TimerMode = 'free' | '5m' | '10m';
type TimerStatus = 'idle' | 'running' | 'paused' | 'finished';

const MODE_OPTIONS: ReadonlyArray<{
  id: TimerMode;
  label: string;
  durationSeconds: number;
  testId: string;
}> = [
  { id: 'free', label: 'Livre', durationSeconds: 0, testId: 'timer-mode-free' },
  { id: '5m', label: '5 minutos', durationSeconds: 5 * 60, testId: 'timer-preset-5' },
  { id: '10m', label: '10 minutos', durationSeconds: 10 * 60, testId: 'timer-preset-10' },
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
    unlockWhistleAudio();
    playRefereeWhistle(0.54);
    setWhistleFlash(true);
    if (whistleFlashTimerRef.current) window.clearTimeout(whistleFlashTimerRef.current);
    whistleFlashTimerRef.current = window.setTimeout(() => setWhistleFlash(false), 550);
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
          ? 'border-[#F87171]/55 bg-[#190F14]'
          : status === 'running'
            ? 'border-[#F5B400]/40 bg-[#0A0F1A]'
            : 'border-white/[0.1] bg-[#080C17]'
      }`}
    >
      {/* Discreet Referee Whistle button tucked in top-right */}
      <button
        type="button"
        data-testid="referee-whistle-btn"
        aria-label="Tocar apito do árbitro"
        title="Apito do árbitro"
        onClick={handleManualWhistle}
        className={`absolute right-3.5 top-3.5 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold tracking-[0.04em] uppercase transition-all active:scale-95 sm:right-4 sm:top-4 ${
          whistleFlash
            ? 'border-[#FDE047] bg-[#F5B400] text-[#141004] shadow-[0_0_18px_rgba(245,180,0,0.5)]'
            : 'border-[#F5B400]/35 bg-[#1B170A] text-[#FDE047] hover:border-[#F5B400]/75 hover:bg-[#2A230D]'
        }`}
      >
        <WhistleIcon className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Apito</span>
      </button>

      {/* Centered Title */}
      <div className="px-10 font-display text-lg font-extrabold tracking-[0.04em] text-white uppercase sm:px-0 sm:text-[22px]">
        Cronômetro do Jogo
      </div>

      {/* Giant Centered Clock */}
      <div className="mt-2.5 flex justify-center">
        <span
          data-testid="match-timer-display"
          data-status={status}
          data-mode={mode}
          className={`font-display tabular-nums text-[56px] font-black leading-none tracking-tight sm:text-[68px] ${
            isFinished
              ? 'text-[#FCA5A5]'
              : isLowTime
                ? 'text-[#FDE047]'
                : status === 'running'
                  ? 'text-[#1CE86B]'
                  : 'text-white'
          }`}
        >
          {formatMatchClock(displaySeconds)}
        </span>
      </div>

      {/* Centered Status Subtitle */}
      <div
        data-testid="timer-status-text"
        className={`mt-2 text-sm font-semibold sm:text-[15px] ${
          isFinished
            ? 'text-[#FCA5A5]'
            : status === 'running'
              ? 'text-[#86EFAC]'
              : status === 'paused'
                ? 'text-[#FDE047]'
                : 'text-[#CBD5E1]'
        }`}
      >
        {statusText}
      </div>

      {/* Mode / Duration Pills: Livre | 5 minutos | 10 minutos */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
        {MODE_OPTIONS.map((opt) => {
          const active = mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={opt.testId}
              disabled={status === 'running'}
              onClick={() => handleSelectMode(opt.id)}
              className={`min-h-[44px] cursor-pointer rounded-full border px-4 text-[13px] font-bold transition-all active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 sm:px-6 sm:text-sm ${
                active
                  ? 'border-[#F5B400] bg-[#F5B400] text-[#110D03] shadow-[0_6px_20px_rgba(245,180,0,0.28)]'
                  : 'border-white/35 bg-[#151B28] text-white hover:border-white/60 hover:bg-[#1C2434]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Primary Action Row: Iniciar (or Pausar/Retomar) | Zerar */}
      <div className="mx-auto mt-4 grid max-w-md grid-cols-2 gap-3 sm:mt-5 sm:gap-3.5">
        {status === 'running' ? (
          <button
            type="button"
            data-testid="timer-pause-btn"
            onClick={handlePause}
            className="min-h-[50px] cursor-pointer rounded-full border border-[#F5B400] bg-[#282009] px-5 text-base font-extrabold text-[#FDE047] transition-all hover:bg-[#352A0B] active:scale-[0.98] sm:min-h-[54px]"
          >
            Pausar
          </button>
        ) : (
          <button
            type="button"
            data-testid="timer-start-btn"
            onClick={handleStartOrResume}
            className="min-h-[50px] cursor-pointer rounded-full border border-[#F5B400] bg-[#F5B400] px-5 text-base font-extrabold text-[#110D03] shadow-[0_8px_24px_rgba(245,180,0,0.28)] transition-all hover:bg-[#FFBE14] active:scale-[0.98] sm:min-h-[54px]"
          >
            {status === 'paused' ? 'Retomar' : 'Iniciar'}
          </button>
        )}

        <button
          type="button"
          data-testid="timer-reset-btn"
          onClick={handleReset}
          className="min-h-[50px] cursor-pointer rounded-full border border-white/45 bg-transparent px-5 text-base font-extrabold text-white transition-all hover:border-white/75 hover:bg-white/[0.06] active:scale-[0.98] sm:min-h-[54px]"
        >
          Zerar
        </button>
      </div>
    </div>
  );
};
