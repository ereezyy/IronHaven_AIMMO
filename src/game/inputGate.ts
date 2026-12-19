// Shared gameplay input gate. Overlays and panels register a named blocker;
// the player controller reads `blocked` to freeze locomotion, jump, dodge and
// fire without unmounting the physics body or stopping the render loop.
const blockers = new Set<string>();

export const inputGate = {
  set(id: string, on: boolean): void {
    if (on) blockers.add(id);
    else blockers.delete(id);
  },
  get blocked(): boolean {
    return blockers.size > 0;
  },
};
