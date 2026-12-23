import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

let server: http.Server;
let baseUrl = '';

beforeAll(async () => {
  server = http.createServer((req, res) => {
    res.setHeader('content-type', req.url === '/html' ? 'text/html' : 'application/json');
    res.end(req.url === '/html' ? '<html></html>' : JSON.stringify({ ok: req.url === '/ok', engine: 'sqlite' }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

async function runHealthcheck(pathname: string) {
  const { stdout } = await execFileAsync(process.execPath, ['scripts/healthcheck.mjs'], {
    encoding: 'utf8',
    env: { ...process.env, HEALTHCHECK_URL: `${baseUrl}${pathname}` },
  });
  return stdout;
}

describe('scripts/healthcheck.mjs', () => {
  it('prints the payload for a healthy JSON response', async () => {
    expect(JSON.parse(await runHealthcheck('/ok'))).toEqual({ ok: true, engine: 'sqlite' });
  });

  it.each(['/html', '/not-ok'])('exits non-zero for %s', async (pathname) => {
    let error: unknown;
    try {
      await runHealthcheck(pathname);
    } catch (caught) {
      error = caught;
    }
    expect(error).toMatchObject({ code: 1 });
    expect(String((error as { stderr?: string }).stderr)).toContain('Healthcheck failed');
  });
});
