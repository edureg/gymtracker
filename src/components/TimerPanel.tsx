import React, { useState, useEffect, useRef } from 'react';
import { X, Play, Pause, Timer as TimerIcon, Clock, Volume2, VolumeX, BellRing } from 'lucide-react';
import {
  unlockCountdownAudio,
  playCountdownTick,
  playCountdownGo,
  playCountdownPreview,
  cancelCountdownPreview
} from '../utils/countdownAudio';

const MUTE_STORAGE_KEY = 'gym_timer_muted';
const DEFAULT_REST_SECONDS = 90;

export default function TimerPanel({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<'timer' | 'stopwatch'>('timer');

  // Sound mute preference persisted in localStorage
  const [isMuted, setIsMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [isTestingSound, setIsTestingSound] = useState(false);

  // Timer state
  const [time, setTime] = useState(DEFAULT_REST_SECONDS);
  const [isRunning, setIsRunning] = useState(false);

  // Stopwatch state
  const [swTime, setSwTime] = useState(0);
  const [swIsRunning, setSwIsRunning] = useState(false);
  const [prepTime, setPrepTime] = useState(15);
  const [swCountdown, setSwCountdown] = useState(15);
  const [swIsCountingDown, setSwIsCountingDown] = useState(false);

  // Refs for drift-free timestamps, anti-duplicate cues, mute state & Wake Lock
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;

  const timerEndAtRef = useRef<number | null>(null);
  const lastTimerCueRef = useRef<number | null>(null);

  const prepEndAtRef = useRef<number | null>(null);
  const lastPrepCueRef = useRef<number | null>(null);

  const swStartAtRef = useRef<number | null>(null);
  const swBaseElapsedMsRef = useRef<number>(0);

  const wakeLockRef = useRef<any>(null);

  const toggleMute = () => {
    setIsMuted(prev => {
      const next = !prev;
      try {
        localStorage.setItem(MUTE_STORAGE_KEY, String(next));
      } catch {
        // Ignorar errores de almacenamiento
      }
      if (!next) {
        unlockCountdownAudio();
      }
      return next;
    });
  };

  const handleTestSound = () => {
    setIsTestingSound(true);
    playCountdownPreview(() => {
      setIsTestingSound(false);
    });
  };

  // Limpieza al cerrar el panel
  useEffect(() => {
    return () => {
      cancelCountdownPreview();
    };
  }, []);

  // Screen Wake Lock automático mientras corre el temporizador o el cronómetro
  const isAnyClockActive = isRunning || swIsCountingDown || swIsRunning;
  useEffect(() => {
    let cancelled = false;

    const releaseWakeLock = async () => {
      if (wakeLockRef.current) {
        try {
          await wakeLockRef.current.release();
        } catch {
          // Ignorar si ya fue liberado
        }
        wakeLockRef.current = null;
      }
    };

    const requestWakeLock = async () => {
      try {
        const nav = navigator as any;
        if (!nav?.wakeLock?.request || cancelled) return;
        if (wakeLockRef.current) return;
        const sentinel = await nav.wakeLock.request('screen');
        if (cancelled) {
          sentinel.release().catch(() => {});
          return;
        }
        wakeLockRef.current = sentinel;
        sentinel.addEventListener('release', () => {
          if (wakeLockRef.current === sentinel) {
            wakeLockRef.current = null;
          }
        });
      } catch {
        // Algunos dispositivos o estados de batería pueden rechazar Wake Lock; continuar sin error
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isAnyClockActive) {
        requestWakeLock();
      }
    };

    if (isAnyClockActive) {
      requestWakeLock();
      document.addEventListener('visibilitychange', handleVisibilityChange);
    } else {
      releaseWakeLock();
    }

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      releaseWakeLock();
    };
  }, [isAnyClockActive]);

  // Motor sin deriva para el Temporizador de descanso
  useEffect(() => {
    if (!isRunning) {
      timerEndAtRef.current = null;
      return;
    }

    const tick = () => {
      if (timerEndAtRef.current === null) return;
      const remainingMs = timerEndAtRef.current - Date.now();
      const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));

      setTime(prev => (prev !== remainingSec ? remainingSec : prev));

      if (remainingSec <= 3 && remainingSec >= 1) {
        if (lastTimerCueRef.current !== remainingSec) {
          lastTimerCueRef.current = remainingSec;
          playCountdownTick(isMutedRef.current);
        }
      } else if (remainingSec === 0) {
        if (lastTimerCueRef.current !== 0) {
          lastTimerCueRef.current = 0;
          playCountdownGo(isMutedRef.current);
        }
        timerEndAtRef.current = null;
        setIsRunning(false);
      }
    };

    tick();
    const interval = window.setInterval(tick, 100);
    return () => window.clearInterval(interval);
  }, [isRunning]);

  // Motor sin deriva para la cuenta regresiva de Preparación (Prep) del Cronómetro
  useEffect(() => {
    if (!swIsCountingDown) {
      prepEndAtRef.current = null;
      return;
    }

    const tick = () => {
      if (prepEndAtRef.current === null) return;
      const remainingMs = prepEndAtRef.current - Date.now();
      const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));

      setSwCountdown(prev => (prev !== remainingSec ? remainingSec : prev));

      if (remainingSec <= 3 && remainingSec >= 1) {
        if (lastPrepCueRef.current !== remainingSec) {
          lastPrepCueRef.current = remainingSec;
          playCountdownTick(isMutedRef.current);
        }
      } else if (remainingSec === 0) {
        if (lastPrepCueRef.current !== 0) {
          lastPrepCueRef.current = 0;
          playCountdownGo(isMutedRef.current);
        }
        prepEndAtRef.current = null;
        setSwIsCountingDown(false);
        swBaseElapsedMsRef.current = 0;
        swStartAtRef.current = Date.now();
        setSwTime(0);
        setSwIsRunning(true);
      }
    };

    tick();
    const interval = window.setInterval(tick, 100);
    return () => window.clearInterval(interval);
  }, [swIsCountingDown]);

  // Motor sin deriva para el conteo ascendente del Cronómetro
  useEffect(() => {
    if (!swIsRunning) return;

    if (swStartAtRef.current === null) {
      swStartAtRef.current = Date.now();
    }

    const tick = () => {
      if (swStartAtRef.current === null) return;
      const elapsedMs = swBaseElapsedMsRef.current + (Date.now() - swStartAtRef.current);
      const elapsedSec = Math.floor(elapsedMs / 1000);
      setSwTime(prev => (prev !== elapsedSec ? elapsedSec : prev));
    };

    tick();
    const interval = window.setInterval(tick, 150);
    return () => window.clearInterval(interval);
  }, [swIsRunning]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const switchMode = (nextMode: 'timer' | 'stopwatch') => {
    if (nextMode === mode) return;
    // Pausar el otro reloj al cambiar de pestaña para evitar tonos inesperados
    if (isRunning && timerEndAtRef.current !== null) {
      const rem = Math.max(0, Math.ceil((timerEndAtRef.current - Date.now()) / 1000));
      setTime(rem);
      timerEndAtRef.current = null;
      setIsRunning(false);
    }
    if (swIsCountingDown && prepEndAtRef.current !== null) {
      const rem = Math.max(0, Math.ceil((prepEndAtRef.current - Date.now()) / 1000));
      setSwCountdown(rem);
      prepEndAtRef.current = null;
      setSwIsCountingDown(false);
    }
    if (swIsRunning && swStartAtRef.current !== null) {
      swBaseElapsedMsRef.current += Date.now() - swStartAtRef.current;
      swStartAtRef.current = null;
      setSwIsRunning(false);
    }
    setMode(nextMode);
  };

  const toggleTimer = () => {
    unlockCountdownAudio();
    if (!isRunning) {
      const startSeconds = time === 0 ? DEFAULT_REST_SECONDS : time;
      if (time === 0) setTime(DEFAULT_REST_SECONDS);
      lastTimerCueRef.current = null;
      timerEndAtRef.current = Date.now() + startSeconds * 1000;
      setIsRunning(true);
    } else {
      if (timerEndAtRef.current !== null) {
        const remaining = Math.max(0, Math.ceil((timerEndAtRef.current - Date.now()) / 1000));
        setTime(remaining);
      }
      timerEndAtRef.current = null;
      setIsRunning(false);
    }
  };

  const adjustTimer = (deltaSeconds: number) => {
    if (isRunning && timerEndAtRef.current !== null) {
      const nextEnd = Math.max(Date.now(), timerEndAtRef.current + deltaSeconds * 1000);
      timerEndAtRef.current = nextEnd;
      const nextRemaining = Math.max(0, Math.ceil((nextEnd - Date.now()) / 1000));
      setTime(nextRemaining);
      if (nextRemaining > 3) {
        lastTimerCueRef.current = null;
      }
    } else {
      setTime(prev => {
        const next = Math.max(0, prev + deltaSeconds);
        if (next > 3) lastTimerCueRef.current = null;
        return next;
      });
    }
  };

  const resetTimer = () => {
    timerEndAtRef.current = null;
    lastTimerCueRef.current = null;
    setIsRunning(false);
    setTime(DEFAULT_REST_SECONDS);
  };

  const toggleStopwatch = () => {
    unlockCountdownAudio();
    if (!swIsRunning && !swIsCountingDown) {
      if (swTime === 0) {
        if (prepTime > 0) {
          const startPrep = swCountdown > 0 && swCountdown <= prepTime ? swCountdown : prepTime;
          setSwCountdown(startPrep);
          lastPrepCueRef.current = null;
          prepEndAtRef.current = Date.now() + startPrep * 1000;
          setSwIsCountingDown(true);
        } else {
          swBaseElapsedMsRef.current = 0;
          swStartAtRef.current = Date.now();
          setSwIsRunning(true);
        }
      } else {
        swStartAtRef.current = Date.now();
        setSwIsRunning(true);
      }
    } else if (swIsCountingDown) {
      if (prepEndAtRef.current !== null) {
        const remaining = Math.max(0, Math.ceil((prepEndAtRef.current - Date.now()) / 1000));
        setSwCountdown(remaining);
      }
      prepEndAtRef.current = null;
      setSwIsCountingDown(false);
    } else {
      if (swStartAtRef.current !== null) {
        swBaseElapsedMsRef.current += Date.now() - swStartAtRef.current;
      }
      swStartAtRef.current = null;
      setSwIsRunning(false);
    }
  };

  const adjustPrep = (deltaSeconds: number) => {
    if (swIsCountingDown && prepEndAtRef.current !== null) {
      const nextEnd = Math.max(Date.now(), prepEndAtRef.current + deltaSeconds * 1000);
      prepEndAtRef.current = nextEnd;
      const nextRemaining = Math.max(0, Math.ceil((nextEnd - Date.now()) / 1000));
      setSwCountdown(nextRemaining);
      if (nextRemaining > 3) {
        lastPrepCueRef.current = null;
      }
    } else {
      setPrepTime(prev => {
        const next = Math.max(0, prev + deltaSeconds);
        setSwCountdown(next);
        if (next > 3) lastPrepCueRef.current = null;
        return next;
      });
    }
  };

  const resetStopwatch = () => {
    prepEndAtRef.current = null;
    lastPrepCueRef.current = null;
    swStartAtRef.current = null;
    swBaseElapsedMsRef.current = 0;
    setSwTime(0);
    setSwCountdown(prepTime);
    setSwIsRunning(false);
    setSwIsCountingDown(false);
  };

  const isTimerFinalThree = isRunning && time <= 3 && time >= 1;
  const isPrepFinalThree = swIsCountingDown && swCountdown <= 3 && swCountdown >= 1;

  return (
    <div className="fixed inset-0 z-[1000] bg-slate-950/95 backdrop-blur-xl flex flex-col items-center justify-center p-6 animate-in fade-in duration-200">
      <button onClick={onClose} className="absolute top-6 right-6 p-3 text-gray-400 hover:text-white bg-white/5 rounded-full transition-colors">
        <X className="w-8 h-8" />
      </button>

      <div className="flex gap-2 bg-black/40 p-1.5 rounded-full mb-10 border border-white/10">
        <button
          onClick={() => switchMode('timer')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold transition-colors ${mode === 'timer' ? 'bg-emerald-400 text-black' : 'text-gray-400 hover:text-white'}`}
        >
          <TimerIcon className="w-5 h-5" /> Temporizador
        </button>
        <button
          onClick={() => switchMode('stopwatch')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold transition-colors ${mode === 'stopwatch' ? 'bg-emerald-400 text-black' : 'text-gray-400 hover:text-white'}`}
        >
          <Clock className="w-5 h-5" /> Cronómetro
        </button>
      </div>

      {mode === 'timer' ? (
        <>
          <div
            className={`text-8xl font-bold tabular-nums text-center mb-10 tracking-tight transition-colors duration-150 ${
              isTimerFinalThree
                ? 'text-amber-400 drop-shadow-[0_0_20px_rgba(251,191,36,0.5)]'
                : 'text-white drop-shadow-[0_0_15px_rgba(52,211,153,0.4)]'
            }`}
          >
            {formatTime(time)}
          </div>

          <div className="flex items-center justify-center gap-6 mb-10">
            <button onClick={() => adjustTimer(-30)} className="bg-white/10 text-white rounded-2xl px-6 py-4 font-semibold hover:bg-white/20 text-lg transition-colors">
              -30s
            </button>
            <button
              onClick={toggleTimer}
              className={`w-24 h-24 rounded-full flex items-center justify-center text-black shadow-lg transition-transform active:scale-95 ${isRunning ? 'bg-red-500 text-white shadow-red-500/30' : 'bg-emerald-400 shadow-emerald-400/30'}`}
            >
              {isRunning ? <Pause className="w-10 h-10 fill-current" /> : <Play className="w-10 h-10 fill-current ml-2" />}
            </button>
            <button onClick={() => adjustTimer(30)} className="bg-white/10 text-white rounded-2xl px-6 py-4 font-semibold hover:bg-white/20 text-lg transition-colors">
              +30s
            </button>
          </div>

          <button
            onClick={resetTimer}
            className="px-8 py-3 bg-transparent border-2 border-gray-600 text-gray-300 rounded-xl text-lg font-medium hover:bg-white/5 transition-colors"
          >
            Reiniciar (1:30)
          </button>
        </>
      ) : (
        <>
          <div className="text-8xl font-bold tabular-nums text-center mb-10 tracking-tight relative">
            {swIsCountingDown ? (
              <span
                className={`text-7xl transition-colors duration-150 ${
                  isPrepFinalThree
                    ? 'text-amber-400 drop-shadow-[0_0_20px_rgba(251,191,36,0.55)]'
                    : 'text-yellow-400 drop-shadow-[0_0_15px_rgba(250,204,21,0.35)]'
                }`}
              >
                Prep: {swCountdown}s
              </span>
            ) : swTime === 0 ? (
              <span className="text-yellow-400 text-7xl drop-shadow-[0_0_15px_rgba(250,204,21,0.35)]">
                Prep: {prepTime}s
              </span>
            ) : (
              <span className="text-white drop-shadow-[0_0_15px_rgba(52,211,153,0.4)]">
                {formatTime(swTime)}
              </span>
            )}
          </div>

          <div className="flex items-center justify-center gap-6 mb-10">
            <button
              onClick={() => adjustPrep(-5)}
              className={`bg-white/10 text-white rounded-2xl px-6 py-4 font-semibold hover:bg-white/20 text-lg transition-colors ${(swTime === 0 || swIsCountingDown) ? '' : 'invisible'}`}
            >
              -5s
            </button>

            <button
              onClick={toggleStopwatch}
              className={`w-24 h-24 rounded-full flex items-center justify-center text-black shadow-lg transition-transform active:scale-95 ${(swIsRunning || swIsCountingDown) ? 'bg-red-500 text-white shadow-red-500/30' : 'bg-emerald-400 shadow-emerald-400/30'}`}
            >
              {(swIsRunning || swIsCountingDown) ? <Pause className="w-10 h-10 fill-current" /> : <Play className="w-10 h-10 fill-current ml-2" />}
            </button>

            <button
              onClick={() => adjustPrep(5)}
              className={`bg-white/10 text-white rounded-2xl px-6 py-4 font-semibold hover:bg-white/20 text-lg transition-colors ${(swTime === 0 || swIsCountingDown) ? '' : 'invisible'}`}
            >
              +5s
            </button>
          </div>

          <button
            onClick={resetStopwatch}
            className="px-8 py-3 bg-transparent border-2 border-gray-600 text-gray-300 rounded-xl text-lg font-medium hover:bg-white/5 transition-colors"
          >
            Reiniciar (0:00)
          </button>
        </>
      )}

      {/* Controles de audio de largada (3-2-1-YA) */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={toggleMute}
          className={`min-h-[44px] px-4 py-2.5 rounded-xl border text-sm font-medium flex items-center gap-2 transition-colors ${
            isMuted
              ? 'bg-red-500/10 border-red-400/40 text-red-300 hover:bg-red-500/20'
              : 'bg-white/5 border-white/15 text-gray-200 hover:bg-white/10'
          }`}
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          {isMuted ? 'Silenciado' : 'Sonido 3-2-1 activo'}
        </button>

        <button
          type="button"
          onClick={handleTestSound}
          className={`min-h-[44px] px-4 py-2.5 rounded-xl border text-sm font-medium flex items-center gap-2 transition-colors ${
            isTestingSound
              ? 'bg-amber-400/20 border-amber-400/60 text-amber-300'
              : 'bg-white/5 border-white/15 text-gray-200 hover:bg-white/10'
          }`}
        >
          <BellRing className="w-4 h-4 text-amber-400" />
          {isTestingSound ? 'Sonando 3-2-1...' : 'Probar sonido'}
        </button>
      </div>
    </div>
  );
}
