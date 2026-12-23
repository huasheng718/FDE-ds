import { describe, expect, it } from 'vitest';

describe('runtime contract', () => {
  it('runs on a supported Node version', () => {
    expect(Number(process.versions.node.split('.')[0])).toBeGreaterThanOrEqual(22);
  });
});
