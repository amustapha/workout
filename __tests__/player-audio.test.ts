import { describe, expect, it } from 'vitest';
import type { CompiledSegment } from '../src/domain/types';
import {
  createPlayerAudioController,
  formatBlockStartCue,
  formatCountdownCue,
  formatSessionCompleteCue,
  type AudioDriver,
  type ChimeKind,
} from '../src/services/audio';

function makeSegment(overrides: Partial<CompiledSegment> = {}): CompiledSegment {
  return {
    id: 'seg-1',
    blockId: 'blk-1',
    phase: 'main',
    kind: 'work',
    variantId: 'var-squat',
    label: 'Chair Squat',
    durationSec: 30,
    targetReps: 10,
    roundIndex: 1,
    totalRounds: 2,
    intensityTarget: { zone: 2, rpeRange: [4, 5], talkCue: 'full_sentences' },
    countsAsActiveAerobic: true,
    ...overrides,
  };
}

function createSpyDriver() {
  const spoken: string[] = [];
  const chimes: ChimeKind[] = [];
  let stopCount = 0;

  const driver: AudioDriver = {
    speak: (text) => {
      spoken.push(text);
    },
    stopSpeech: () => {
      stopCount += 1;
    },
    chime: (kind) => {
      chimes.push(kind);
    },
  };

  return {
    driver,
    spoken,
    chimes,
    getStopCount: () => stopCount,
  };
}

describe('player audio cue formatting', () => {
  it('formats work, rest, countdown, and completion cues concisely', () => {
    const work = makeSegment();
    expect(formatBlockStartCue(work)).toBe('Chair Squat. 10 reps, Steady pace.');

    const repRange = makeSegment({ targetReps: undefined, targetRepRange: [8, 12], intensityTarget: { zone: 3, rpeRange: [6, 7], talkCue: 'short_phrases' } });
    expect(formatBlockStartCue(repRange)).toBe('Chair Squat. 8 to 12 reps, Brisk pace.');

    const rest = makeSegment({ id: 'rest-1', kind: 'rest', label: 'Rest' });
    expect(formatBlockStartCue(rest, 'Wall Push-Up')).toBe('Rest. Up next, Wall Push-Up.');
    expect(formatBlockStartCue(rest)).toBe('Rest. Shake it out.');

    expect(formatCountdownCue(3)).toBe('3');
    expect(formatSessionCompleteCue()).toBe('Session complete. Great work!');
  });
});

describe('createPlayerAudioController', () => {
  it('triggers block start, 3-2-1 countdown, rest transition, and session complete cues', () => {
    const spy = createSpyDriver();
    const audio = createPlayerAudioController(spy.driver);
    const work = makeSegment({ id: 'work-1', label: 'March in Place', durationSec: 20, targetReps: undefined });
    const rest = makeSegment({ id: 'rest-1', kind: 'rest', label: 'Rest', durationSec: 15, targetReps: undefined });
    const work2 = makeSegment({ id: 'work-2', label: 'Wall Push-Up', durationSec: 20, targetReps: 8 });

    // Ready state stays silent.
    audio.sync({ status: 'ready', segmentIndex: 0, remainingSec: 20, segment: work, nextSegment: rest, drawerOpen: false });
    expect(spy.spoken).toEqual([]);
    expect(spy.chimes).toEqual([]);

    // Start work segment -> block start cue.
    audio.sync({ status: 'running', segmentIndex: 0, remainingSec: 20, segment: work, nextSegment: rest, drawerOpen: false });
    expect(spy.spoken).toEqual(['March in Place. Steady pace.']);
    expect(spy.chimes).toEqual(['block_start']);

    // 3-2-1 countdown at end of work segment.
    for (const sec of [4, 3, 2, 1]) {
      audio.sync({ status: 'running', segmentIndex: 0, remainingSec: sec, segment: work, nextSegment: rest, drawerOpen: false });
    }
    expect(spy.spoken).toEqual(['March in Place. Steady pace.', '3', '2', '1']);
    expect(spy.chimes).toEqual(['block_start', 'countdown', 'countdown', 'countdown']);

    // Rest transition announces upcoming exercise.
    audio.sync({ status: 'running', segmentIndex: 1, remainingSec: 15, segment: rest, nextSegment: work2, drawerOpen: false });
    expect(spy.spoken.at(-1)).toBe('Rest. Up next, Wall Push-Up.');
    expect(spy.chimes.at(-1)).toBe('rest');

    // Session complete cue.
    audio.sync({ status: 'finished', segmentIndex: 1, remainingSec: 0, segment: rest, drawerOpen: false });
    expect(spy.spoken.at(-1)).toBe('Session complete. Great work!');
    expect(spy.chimes.at(-1)).toBe('complete');
  });

  it('deduplicates repeated sync calls for the same block and countdown second', () => {
    const spy = createSpyDriver();
    const audio = createPlayerAudioController(spy.driver);
    const seg = makeSegment({ id: 'work-1', durationSec: 20 });

    audio.sync({ status: 'running', segmentIndex: 0, remainingSec: 20, segment: seg, drawerOpen: false });
    audio.sync({ status: 'running', segmentIndex: 0, remainingSec: 20, segment: seg, drawerOpen: false });
    audio.sync({ status: 'running', segmentIndex: 0, remainingSec: 19, segment: seg, drawerOpen: false });

    audio.sync({ status: 'running', segmentIndex: 0, remainingSec: 3, segment: seg, drawerOpen: false });
    audio.sync({ status: 'running', segmentIndex: 0, remainingSec: 3, segment: seg, drawerOpen: false });

    audio.sync({ status: 'finished', segmentIndex: 0, remainingSec: 0, segment: seg, drawerOpen: false });
    audio.sync({ status: 'finished', segmentIndex: 0, remainingSec: 0, segment: seg, drawerOpen: false });

    expect(spy.spoken).toEqual(['Chair Squat. 10 reps, Steady pace.', '3', 'Session complete. Great work!']);
    expect(spy.chimes).toEqual(['block_start', 'countdown', 'complete']);
  });

  it('suppresses all cues while muted and stops active speech immediately on mute', () => {
    const spy = createSpyDriver();
    const audio = createPlayerAudioController(spy.driver);
    const seg = makeSegment({ id: 'work-1', durationSec: 20 });

    audio.sync({ status: 'running', segmentIndex: 0, remainingSec: 20, segment: seg, drawerOpen: false });
    expect(spy.spoken).toHaveLength(1);

    audio.setMuted(true);
    expect(audio.isMuted()).toBe(true);
    expect(spy.getStopCount()).toBe(1);

    // Countdown and completion are suppressed while muted.
    audio.sync({ status: 'running', segmentIndex: 0, remainingSec: 3, segment: seg, drawerOpen: false });
    audio.sync({ status: 'running', segmentIndex: 0, remainingSec: 2, segment: seg, drawerOpen: false });
    audio.sync({ status: 'finished', segmentIndex: 0, remainingSec: 0, segment: seg, drawerOpen: false });

    expect(spy.spoken).toHaveLength(1);
    expect(spy.chimes).toHaveLength(1);
  });

  it('immediately stops speech on pause, opening safety drawer, and unmount', () => {
    const spy = createSpyDriver();
    const audio = createPlayerAudioController(spy.driver);
    const seg = makeSegment({ id: 'work-1', durationSec: 20 });

    // Start speaking -> pause stops speech.
    audio.sync({ status: 'running', segmentIndex: 0, remainingSec: 20, segment: seg, drawerOpen: false });
    expect(spy.getStopCount()).toBe(0);
    audio.sync({ status: 'paused', segmentIndex: 0, remainingSec: 18, segment: seg, drawerOpen: false });
    expect(spy.getStopCount()).toBe(1);

    // Resume into countdown -> opening safety drawer stops speech immediately.
    audio.sync({ status: 'running', segmentIndex: 0, remainingSec: 3, segment: seg, drawerOpen: false });
    audio.sync({ status: 'running', segmentIndex: 0, remainingSec: 3, segment: seg, drawerOpen: true });
    expect(spy.getStopCount()).toBe(2);

    // Unmount (dispose) stops speech immediately and prevents further cues.
    audio.dispose();
    expect(spy.getStopCount()).toBe(3);

    audio.sync({ status: 'finished', segmentIndex: 0, remainingSec: 0, segment: seg, drawerOpen: false });
    expect(spy.spoken).toEqual(['Chair Squat. 10 reps, Steady pace.', '3']);
  });
});
