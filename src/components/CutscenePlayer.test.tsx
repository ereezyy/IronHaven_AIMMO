import { act, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DISTRICT_DROP_CUTSCENE } from '../game/cutscenes';
import CutscenePlayer from './CutscenePlayer';

it('keeps the beat deadline when the game replaces onComplete', () => {
  vi.useFakeTimers();
  try {
    const beat = DISTRICT_DROP_CUTSCENE.beats[0];
    const script = { ...DISTRICT_DROP_CUTSCENE, beats: [beat] };
    const first = vi.fn();
    const latest = vi.fn();
    const scene = (onComplete: () => void) => (
      <CutscenePlayer script={script} voice={false} onComplete={onComplete} />
    );
    const { rerender } = render(scene(first));
    act(() => {
      vi.advanceTimersByTime(beat.durationMs - 100);
    });
    rerender(scene(latest));
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});
