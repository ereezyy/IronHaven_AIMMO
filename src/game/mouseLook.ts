import { inputGate } from './inputGate';

// A denied or silently ignored pointer-lock request still permits canvas input.
let relative: HTMLCanvasElement | null = null;
/** DEV QA: allow shoot/look checks without canvas focus (headless Playwright). */
let qaArmed = false;
export function setQaLookArmed(armed: boolean) {
  if (import.meta.env.DEV) qaArmed = armed;
}
export function canLook(target?: EventTarget | null) {
  if (qaArmed) return true;
  return (
    !!document.pointerLockElement ||
    (!!relative &&
      document.activeElement === relative &&
      (!target || target === relative))
  );
}

export function bindMouseLook(
  canvas: HTMLCanvasElement,
  report: (active: boolean) => void,
  look: (x: number, y: number) => void
) {
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Game controls');
  const release = () => {
    relative = null;
    report(false);
    if (document.pointerLockElement === canvas) document.exitPointerLock?.();
  };
  const sync = () => {
    relative = null;
    if (inputGate.blocked) release();
    else report(document.pointerLockElement === canvas);
  };
  const enter = () => {
    if (!canvas.isConnected || inputGate.blocked || document.pointerLockElement)
      return;
    canvas.focus({ preventScroll: true });
    if (relative === canvas) return;
    relative = canvas;
    report(true);
    try {
      canvas.requestPointerLock?.()?.catch(() => {});
    } catch {
      /* Continue with ordinary mouse movement. */
    }
  };
  const move = (e: MouseEvent) => {
    if (canLook(canvas) && !inputGate.blocked) look(e.movementX, e.movementY);
  };
  const key = (e: KeyboardEvent) => {
    if (e.code === 'Escape') release();
  };
  const leave = () => {
    // Pointer-lock keeps aim alive at the window edge; only drop relative
    // fallback when the cursor actually leaves without a lock.
    if (relative === canvas && document.pointerLockElement !== canvas) {
      release();
    }
  };
  const controller = new AbortController();
  const options = { signal: controller.signal };
  canvas.addEventListener('click', enter, options);
  canvas.addEventListener('mousemove', move, options);
  canvas.addEventListener('blur', leave, options);
  canvas.addEventListener('mouseleave', leave, options);
  window.addEventListener('blur', release, options);
  window.addEventListener('keydown', key, options);
  document.addEventListener('pointerlockchange', sync, options);
  const unsubscribe = inputGate.onBlock(release);
  return () => {
    controller.abort();
    unsubscribe();
    release();
  };
}
