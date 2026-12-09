#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const dbPath = path.resolve(process.env.SQLITE_DB_PATH?.trim() || 'data/fde.db');
if (!fs.existsSync(dbPath)) {
  console.error(`SQLite database not found at ${dbPath}`);
  process.exit(1);
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const targetDir = path.join(path.dirname(dbPath), 'backups', stamp);
fs.mkdirSync(targetDir, { recursive: true });

for (const suffix of ['', '-wal', '-shm']) {
  const source = `${dbPath}${suffix}`;
  if (!fs.existsSync(source)) continue;
  fs.copyFileSync(source, path.join(targetDir, path.basename(source)));
}

console.log(`Backup written to ${targetDir}`);
