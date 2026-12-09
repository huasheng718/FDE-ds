import { NextResponse } from 'next/server';
import { getDb } from '@/src/server/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = getDb();
    const row = db.prepare('SELECT 1 AS ok').get() as { ok: number };
    return NextResponse.json({ ok: row.ok === 1, engine: 'sqlite', aiConfigured: Boolean((process.env.OPENCODE_MODEL || 'dhf/dhf-flash').trim()), githubConfigured: Boolean(process.env.GITHUB_TOKEN?.trim()) });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Database error' },
      { status: 500 },
    );
  }
}
