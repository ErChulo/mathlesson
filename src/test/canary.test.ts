import { expect, it } from 'vitest';

// CANARY: deliberately failing test to prove a red PR cannot merge. Never merge.
it('canary fails on purpose', () => {
  expect(1).toBe(2);
});
