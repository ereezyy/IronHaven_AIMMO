import { inputGate } from './inputGate';

// A denied or silently ignored pointer-lock request still permits canvas input.
let relative: HTMLCanvasElement | null = null;
export function canLook(target?: EventTarget | null) {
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
    if (relative === canvas) release();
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
