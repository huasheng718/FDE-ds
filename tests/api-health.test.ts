import { afterEach, describe, expect, it } from 'vitest';
import { GET } from '@/app/api/health/route';

describe('GET /api/health', () => {
  afterEach(() => { delete process.env.OPENCODE_BIN; });
  it('reports sqlite health and feature configuration flags', async () => { const response = await GET(); expect(response.status).toBe(200); const body = await response.json(); expect(body).toMatchObject({ ok: true, engine: 'sqlite' }); expect(typeof body.aiConfigured).toBe('boolean'); expect(typeof body.githubConfigured).toBe('boolean'); });
});
