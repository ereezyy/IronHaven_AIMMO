import { expect, it, vi } from 'vitest';
import { inputGate } from './inputGate';
import { bindMouseLook, canLook } from './mouseLook';
import { bindTrigger } from './trigger';

it.each(['unsupported', 'ignored', 'denied', 'locked'])(
  'keeps canvas aim and shooting in sync when capture is %s',
  async (mode) => {
    const canvas = document.createElement('canvas');
    document.body.append(canvas);
    const report = vi.fn(),
      look = vi.fn(),
      fire = vi.fn();
    if (mode !== 'unsupported')
      Object.defineProperty(canvas, 'requestPointerLock', {
        value: () => {
          if (mode === 'denied') return Promise.reject(Error('denied'));
          if (mode === 'locked') {
            Object.defineProperty(document, 'pointerLockElement', {
              configurable: true,
              value: canvas,
            });
            document.dispatchEvent(new Event('pointerlockchange'));
          }
        },
      });
    const stop = bindMouseLook(canvas, report, look);
    const release = bindTrigger(fire, 0);
    const down = () =>
      canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    try {
      down();
      expect(fire).not.toHaveBeenCalled();
      canvas.click();
      await Promise.resolve();
      expect(canLook(canvas)).toBe(true);
      expect(document.activeElement).toBe(canvas);
      canvas.dispatchEvent(
        Object.defineProperties(new MouseEvent('mousemove'), {
          movementX: { value: 4 },
          movementY: { value: -2 },
        })
      );
      expect(look).toHaveBeenCalledWith(4, -2);
      down();
      expect(fire).toHaveBeenCalledTimes(1);
      Reflect.deleteProperty(document, 'pointerLockElement');
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
      down();
      expect(fire).toHaveBeenCalledTimes(1);
      expect(report).toHaveBeenLastCalledWith(false);
      if (mode !== 'locked') {
        canvas.click();
        inputGate.set('menu', true);
        inputGate.set('menu', false);
        expect(canLook()).toBe(false);
      }
    } finally {
      release();
      stop();
      canvas.remove();
      Reflect.deleteProperty(document, 'pointerLockElement');
    }
  }
);
