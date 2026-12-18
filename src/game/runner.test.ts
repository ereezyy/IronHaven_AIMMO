import { describe, it, expect } from 'vitest';
import { canJump, COYOTE_TIME, JUMP_BUFFER_TIME } from './runner';

describe('canJump', () => {
  it('jumps when grounded and freshly buffered', () => {
    expect(canJump(true, 0.05, true, 0)).toBe(true);
  });

  it('ignores an expired buffer', () => {
    expect(canJump(true, JUMP_BUFFER_TIME + 0.01, true, 0)).toBe(false);
  });

  it('allows a jump within coyote time after leaving ground', () => {
    expect(canJump(true, 0.05, false, COYOTE_TIME - 0.01)).toBe(true);
  });

  it('rejects a jump after coyote time expires', () => {
    expect(canJump(true, 0.05, false, COYOTE_TIME + 0.01)).toBe(false);
  });

  it('rejects when nothing is buffered', () => {
    expect(canJump(false, 0.05, true, 0)).toBe(false);
  });
});
