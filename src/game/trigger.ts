import { canLook } from './mouseLook';
import { inputGate } from './inputGate';

// A zero interval keeps pistols and consumables single-action.
export function bindTrigger(fire: () => void, intervalMs: number) {
  let timer: number | undefined;
  function release() {
    window.clearTimeout(timer);
    timer = undefined;
  }
  function pull() {
    if (!canLook() || inputGate.blocked) return;
    // Start the cooldown at trigger time, before hit testing and rendering.
    if (intervalMs > 0) timer = window.setTimeout(pull, intervalMs);
    fire();
  }
  function down(event: MouseEvent) {
    if (event.button !== 0 || !canLook(event.target)) return;
    release();
    pull();
  }
  function up(event: MouseEvent) {
    if (event.button === 0) release();
  }
  const unsubscribe = inputGate.onBlock(release);
  window.addEventListener('mousedown', down);
  window.addEventListener('mouseup', up);
  window.addEventListener('blur', release);
  document.addEventListener('pointerlockchange', release);
  return () => {
    unsubscribe();
    release();
    window.removeEventListener('mousedown', down);
    window.removeEventListener('mouseup', up);
    window.removeEventListener('blur', release);
    document.removeEventListener('pointerlockchange', release);
  };
}
