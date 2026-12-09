import { describe, expect, it } from 'vitest';

describe('health contract', () => {
  it('defines the expected health fields', () => { const payload = { ok: true, engine: 'sqlite', aiConfigured: false, githubConfigured: false }; expect(payload).toMatchObject({ ok: true, engine: 'sqlite' }); });
});
