import type { CompiledSegment, TalkCue } from '../domain/types';
import type { PlayerStatus } from '../engine/player-state';

export type ChimeKind = 'block_start' | 'rest' | 'countdown' | 'complete';

export interface SpeakOptions {
  rate?: number;
}

export interface AudioDriver {
  speak: (text: string, options?: SpeakOptions) => void;
  stopSpeech: () => void;
  chime: (kind: ChimeKind) => void;
}

export interface PlayerAudioSnapshot {
  status: PlayerStatus;
  segmentIndex: number;
  remainingSec: number;
  segment?: CompiledSegment;
  nextSegment?: CompiledSegment;
  drawerOpen: boolean;
}

export interface PlayerAudioController {
  sync: (snapshot: PlayerAudioSnapshot) => void;
  setMuted: (muted: boolean) => void;
  isMuted: () => boolean;
  stop: () => void;
  dispose: () => void;
}

const PACE_CUES: Record<TalkCue, string> = {
  sing: 'Easy pace',
  full_sentences: 'Steady pace',
  short_phrases: 'Brisk pace',
  few_words: 'Hard effort',
  none: 'Strong effort',
};

/** Builds a concise spoken cue for the start of a segment. */
export function formatBlockStartCue(segment: CompiledSegment, nextLabel?: string): string {
  if (segment.kind === 'rest') {
    if (nextLabel) return `Rest. Up next, ${nextLabel}.`;
    return 'Rest. Shake it out.';
  }
  if (segment.kind === 'breathing_reset') {
    return `${segment.label}. Breathe easy.`;
  }
  if (segment.kind === 'transition') {
    return `Get ready. ${segment.label}.`;
  }
  const pace = PACE_CUES[segment.intensityTarget.talkCue];
  if (segment.targetReps) {
    return `${segment.label}. ${segment.targetReps} reps, ${pace}.`;
  }
  if (segment.targetRepRange) {
    return `${segment.label}. ${segment.targetRepRange[0]} to ${segment.targetRepRange[1]} reps, ${pace}.`;
  }
  return `${segment.label}. ${pace}.`;
}

export function formatCountdownCue(secondsRemaining: number): string {
  return String(Math.max(1, Math.round(secondsRemaining)));
}

export function formatSessionCompleteCue(): string {
  return 'Session complete. Great work!';
}

interface AudioWindow {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
  speechSynthesis?: SpeechSynthesis;
  SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance;
}

function getAudioWindow(): AudioWindow | null {
  if (typeof window === 'undefined') return null;
  return window as unknown as AudioWindow;
}

function isWebRuntime(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

let cachedWebAudioCtx: AudioContext | null = null;

function getWebAudioContext(): AudioContext | null {
  if (!isWebRuntime()) return null;
  const win = getAudioWindow();
  const Ctor = win?.AudioContext ?? win?.webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!cachedWebAudioCtx || cachedWebAudioCtx.state === 'closed') {
      cachedWebAudioCtx = new Ctor();
    }
    if (cachedWebAudioCtx.state === 'suspended') {
      void cachedWebAudioCtx.resume().catch(() => undefined);
    }
    return cachedWebAudioCtx;
  } catch {
    return null;
  }
}

interface ToneStep {
  freq: number;
  delaySec: number;
  durationSec: number;
  gain: number;
}

const CHIME_PATTERNS: Record<ChimeKind, readonly ToneStep[]> = {
  countdown: [{ freq: 660, delaySec: 0, durationSec: 0.08, gain: 0.08 }],
  block_start: [
    { freq: 523.25, delaySec: 0, durationSec: 0.11, gain: 0.09 },
    { freq: 659.25, delaySec: 0.1, durationSec: 0.14, gain: 0.09 },
  ],
  rest: [
    { freq: 587.33, delaySec: 0, durationSec: 0.12, gain: 0.08 },
    { freq: 440, delaySec: 0.11, durationSec: 0.16, gain: 0.08 },
  ],
  complete: [
    { freq: 523.25, delaySec: 0, durationSec: 0.12, gain: 0.09 },
    { freq: 659.25, delaySec: 0.11, durationSec: 0.12, gain: 0.09 },
    { freq: 783.99, delaySec: 0.22, durationSec: 0.24, gain: 0.1 },
  ],
};

export function playWebChime(kind: ChimeKind): boolean {
  const ctx = getWebAudioContext();
  if (!ctx) return false;
  try {
    const start = ctx.currentTime;
    const steps = CHIME_PATTERNS[kind];
    for (const step of steps) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      const noteStart = start + step.delaySec;
      const noteEnd = noteStart + step.durationSec;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(step.freq, noteStart);

      gainNode.gain.setValueAtTime(0.0001, noteStart);
      gainNode.gain.linearRampToValueAtTime(step.gain, noteStart + 0.012);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, noteEnd);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(noteStart);
      osc.stop(noteEnd + 0.01);
    }
    return true;
  } catch {
    return false;
  }
}

let nativeSpeechGeneration = 0;

function speakNative(text: string, options?: SpeakOptions): void {
  const generation = ++nativeSpeechGeneration;
  void import('expo-speech')
    .then((Speech) => {
      if (generation !== nativeSpeechGeneration) return;
      void Speech.stop().finally(() => {
        if (generation !== nativeSpeechGeneration) return;
        Speech.speak(text, {
          language: 'en-US',
          rate: options?.rate ?? 1.0,
        });
      });
    })
    .catch(() => undefined);
}

function stopNativeSpeech(): void {
  nativeSpeechGeneration += 1;
  void import('expo-speech')
    .then((Speech) => Speech.stop())
    .catch(() => undefined);
}

function chimeNativeHaptic(kind: ChimeKind): void {
  void import('expo-haptics')
    .then(async (Haptics) => {
      if (kind === 'countdown') {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        return;
      }
      if (kind === 'complete') {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return;
      }
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    })
    .catch(() => undefined);
}

function speakWeb(text: string, options?: SpeakOptions): void {
  const win = getAudioWindow();
  const synth = win?.speechSynthesis;
  const Utterance = win?.SpeechSynthesisUtterance;
  if (!synth || !Utterance) return;
  try {
    synth.cancel();
    const utterance = new Utterance(text);
    utterance.lang = 'en-US';
    utterance.rate = options?.rate ?? 1.0;
    synth.speak(utterance);
  } catch {
    // Ignore browser speech synthesis failures cleanly.
  }
}

function stopWebSpeech(): void {
  const synth = getAudioWindow()?.speechSynthesis;
  if (!synth) return;
  try {
    synth.cancel();
  } catch {
    // Ignore browser speech synthesis cancellation errors cleanly.
  }
}

/** Immediately halts any active speech on the current platform. */
export function stopAudio(): void {
  if (isWebRuntime()) {
    stopWebSpeech();
    return;
  }
  stopNativeSpeech();
}

export function createPlatformAudioDriver(): AudioDriver {
  return {
    speak: (text, options) => {
      if (isWebRuntime()) {
        speakWeb(text, options);
        return;
      }
      speakNative(text, options);
    },
    stopSpeech: () => {
      stopAudio();
    },
    chime: (kind) => {
      if (isWebRuntime()) {
        playWebChime(kind);
        return;
      }
      chimeNativeHaptic(kind);
    },
  };
}

/**
 * Stateful cue coordinator for the Guided Session Player.
 * Guarantees cue deduplication per block/second, mute suppression,
 * and immediate speech cancellation on pause, mute, safety drawer, or unmount.
 */
export function createPlayerAudioController(
  driver: AudioDriver = createPlatformAudioDriver(),
): PlayerAudioController {
  let muted = false;
  let disposed = false;
  let silenced = true;
  const announcedBlocks = new Set<string>();
  const announcedCountdowns = new Set<string>();
  let announcedComplete = false;

  const stop = (): void => {
    silenced = true;
    driver.stopSpeech();
  };

  const setMuted = (nextMuted: boolean): void => {
    muted = nextMuted;
    if (muted) stop();
  };

  const isMuted = (): boolean => muted;

  const dispose = (): void => {
    disposed = true;
    stop();
  };

  const sync = (snapshot: PlayerAudioSnapshot): void => {
    if (disposed) return;

    const shouldSilence =
      snapshot.drawerOpen ||
      snapshot.status === 'paused' ||
      snapshot.status === 'stopped';

    if (shouldSilence) {
      if (!silenced) stop();
      return;
    }

    if (snapshot.status === 'finished') {
      if (!announcedComplete) {
        announcedComplete = true;
        if (!muted) {
          silenced = false;
          driver.chime('complete');
          driver.speak(formatSessionCompleteCue());
        }
      }
      return;
    }

    if (snapshot.status !== 'running' || !snapshot.segment) {
      return;
    }

    const { segment, segmentIndex, remainingSec, nextSegment } = snapshot;

    // Clear prior countdown markers for this segment if rest was extended above 3s.
    if (remainingSec > 3) {
      for (const key of announcedCountdowns) {
        if (key.startsWith(`countdown:${segmentIndex}:${segment.id}:`)) {
          announcedCountdowns.delete(key);
        }
      }
    }

    const blockKey = `block:${segmentIndex}:${segment.id}:${segment.label}`;
    const isNewBlock = !announcedBlocks.has(blockKey);
    if (isNewBlock) {
      announcedBlocks.add(blockKey);
      if (!muted) {
        silenced = false;
        const chimeKind: ChimeKind = segment.kind === 'rest' ? 'rest' : 'block_start';
        driver.chime(chimeKind);
        driver.speak(formatBlockStartCue(segment, nextSegment?.label));
      }
      return;
    }

    if (remainingSec >= 1 && remainingSec <= 3 && remainingSec < segment.durationSec) {
      const countdownKey = `countdown:${segmentIndex}:${segment.id}:${remainingSec}`;
      if (!announcedCountdowns.has(countdownKey)) {
        announcedCountdowns.add(countdownKey);
        if (!muted) {
          silenced = false;
          driver.chime('countdown');
          driver.speak(formatCountdownCue(remainingSec), { rate: 1.05 });
        }
      }
    }
  };

  return {
    sync,
    setMuted,
    isMuted,
    stop,
    dispose,
  };
}
