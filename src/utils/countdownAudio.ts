// Motor de audio Web Audio API optimizado para mezclarse sobre Spotify / YouTube Music en Android
// sin pausar la reproducción multimedia de fondo.

let sharedAudioCtx: AudioContext | null = null;
let activePreviewTimers: number[] = [];

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

/**
 * Debe llamarse dentro de un gesto directo del usuario (ej. clic en Play o Probar sonido)
 * para garantizar que el navegador móvil habilite el AudioContext antes de los últimos 3 segundos.
 */
export function unlockCountdownAudio(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    // Dispara un buffer silencioso de 1 muestra para despertar el canal de audio en navegadores móviles
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Ignorar silenciosamente si el navegador restringe el audio
  }
}

function scheduleTone(
  ctx: AudioContext,
  startOffsetSec: number,
  frequency: number,
  durationSec: number,
  volume: number,
  waveType: OscillatorType = 'triangle',
  harmonicFreq?: number
): void {
  const now = ctx.currentTime + startOffsetSec;
  const attack = 0.008;
  const releaseStart = Math.max(now + attack, now + durationSec - 0.035);
  const end = now + durationSec;

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.0001, now);
  masterGain.gain.linearRampToValueAtTime(volume, now + attack);
  masterGain.gain.setValueAtTime(volume, releaseStart);
  masterGain.gain.exponentialRampToValueAtTime(0.0001, end);
  masterGain.connect(ctx.destination);

  const osc = ctx.createOscillator();
  osc.type = waveType;
  osc.frequency.setValueAtTime(frequency, now);
  osc.connect(masterGain);
  osc.start(now);
  osc.stop(end + 0.02);

  if (harmonicFreq) {
    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.28, now);
    const harmOsc = ctx.createOscillator();
    harmOsc.type = 'sine';
    harmOsc.frequency.setValueAtTime(harmonicFreq, now);
    harmOsc.connect(harmGain);
    harmGain.connect(masterGain);
    harmOsc.start(now);
    harmOsc.stop(end + 0.02);
  }
}

export function triggerVibration(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignorar si el dispositivo no soporta vibración
  }
}

/**
 * Tono corto de cuenta regresiva (segundos 3, 2, 1) — estilo semáforo / largada F1.
 */
export function playCountdownTick(muted: boolean): void {
  triggerVibration(70);
  if (muted) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    scheduleTone(ctx, 0, 740, 0.14, 0.55, 'triangle');
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Tono largo y agudo de largada al llegar a 0 ("¡Arrancá!").
 */
export function playCountdownGo(muted: boolean): void {
  triggerVibration([320, 80, 160]);
  if (muted) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    scheduleTone(ctx, 0, 1320, 0.62, 0.62, 'triangle', 1980);
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Reproduce una vista previa rápida (3 - 2 - 1 - YA) para probar el volumen en auriculares sobre Spotify/YT Music.
 */
export function playCountdownPreview(onComplete?: () => void): void {
  cancelCountdownPreview();
  unlockCountdownAudio();

  try {
    const ctx = getAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      scheduleTone(ctx, 0.02, 740, 0.14, 0.55, 'triangle');
      scheduleTone(ctx, 0.37, 740, 0.14, 0.55, 'triangle');
      scheduleTone(ctx, 0.72, 740, 0.14, 0.55, 'triangle');
      scheduleTone(ctx, 1.07, 1320, 0.62, 0.62, 'triangle', 1980);
    }
  } catch {
    // Ignorar errores de audio
  }

  // Vibración sincronizada con la vista previa
  activePreviewTimers.push(window.setTimeout(() => triggerVibration(60), 20));
  activePreviewTimers.push(window.setTimeout(() => triggerVibration(60), 370));
  activePreviewTimers.push(window.setTimeout(() => triggerVibration(60), 720));
  activePreviewTimers.push(window.setTimeout(() => triggerVibration(260), 1070));
  if (onComplete) {
    activePreviewTimers.push(window.setTimeout(onComplete, 1750));
  }
}

export function cancelCountdownPreview(): void {
  activePreviewTimers.forEach(id => window.clearTimeout(id));
  activePreviewTimers = [];
}
