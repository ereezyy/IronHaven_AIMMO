import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { bindTrigger } from './trigger';
import { inputGate } from './inputGate';

let cleanup: () => void;
const fire = vi.fn();
const down = () => window.dispatchEvent(new MouseEvent('mousedown'));
beforeEach(() => {
  vi.useFakeTimers();
  fire.mockClear();
  Object.defineProperty(document, 'pointerLockElement', {
    configurable: true,
    value: document.createElement('canvas'),
  });
});
afterEach(() => {
  cleanup();
  inputGate.set('test', false);
  Reflect.deleteProperty(document, 'pointerLockElement');
  vi.useRealTimers();
});

it('fires a rifle immediately and repeats at the configured cadence', () => {
  cleanup = bindTrigger(fire, 500);
  down();
  expect(fire).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(2750);
  expect(fire).toHaveBeenCalledTimes(6);
});

it('keeps a pistol single shot and ignores right clicks', () => {
  cleanup = bindTrigger(fire, 0);
  window.dispatchEvent(new MouseEvent('mousedown', { button: 2 }));
  down();
  vi.advanceTimersByTime(2000);
  expect(fire).toHaveBeenCalledTimes(1);
});

it.each(['mouseup', 'blur', 'pointerlockchange', 'switch', 'panel'])(
  'stops firing on %s',
  (reason) => {
    cleanup = bindTrigger(fire, 500);
    down();
    if (reason === 'switch') cleanup();
    else if (reason === 'panel') inputGate.set('test', true);
    else if (reason === 'pointerlockchange')
      document.dispatchEvent(new Event(reason));
    else window.dispatchEvent(new MouseEvent(reason));
    vi.advanceTimersByTime(1500);
    expect(fire).toHaveBeenCalledTimes(1);
  }
);

it('does not fire on the first click to capture the mouse', () => {
  Reflect.deleteProperty(document, 'pointerLockElement');
  cleanup = bindTrigger(fire, 500);
  down();
  vi.advanceTimersByTime(1000);
  expect(fire).not.toHaveBeenCalled();
});
