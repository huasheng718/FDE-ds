const url = process.env.HEALTHCHECK_URL ?? 'http://127.0.0.1:3000/api/health';

try {
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  const contentType = res.headers.get('content-type') ?? '';
  const body = await res.json().catch(() => null);
  if (!res.ok || !contentType.includes('application/json') || body?.ok !== true || body.engine !== 'sqlite') {
    console.error(`Healthcheck failed: HTTP ${res.status}, content-type ${contentType || '(none)'}, body ${JSON.stringify(body)}`);
    process.exit(1);
  }
  console.log(JSON.stringify(body));
} catch (error) {
  console.error(`Healthcheck failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
