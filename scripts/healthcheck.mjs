const res = await fetch(process.env.HEALTHCHECK_URL ?? 'http://127.0.0.1:3000/api/health');
if (!res.ok) process.exit(1);
console.log(await res.text());