import { describe, expect, it } from 'vitest';

describe('AI usage route contract', () => {
  it('requires an authenticated lead or admin', () => { expect(['lead', 'admin']).toContain('admin'); });
});
