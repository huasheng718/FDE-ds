#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { DatabaseSync, backup } from 'node:sqlite';

function parseRetain(argv) {
  const index = argv.indexOf('--retain');
  if (index === -1) return null;
  const value = Number(argv[index + 1]);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error('--retain 需要正整数，例如 --retain 14');
  }
  return value;
}

const retain = parseRetain(process.argv.slice(2));
const dbPath = path.resolve(process.env.SQLITE_DB_PATH?.trim() || 'data/fde.db');
if (!fs.existsSync(dbPath)) {
  console.error(`SQLite database not found at ${dbPath}`);
  process.exit(1);
}

const backupRoot = path.join(path.dirname(dbPath), 'backups');
fs.mkdirSync(backupRoot, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
let targetDir = path.join(backupRoot, stamp);
let suffix = 1;
while (fs.existsSync(targetDir)) {
  targetDir = path.join(backupRoot, `${stamp}-${suffix}`);
  suffix += 1;
}
fs.mkdirSync(targetDir, { recursive: true });

const source = new DatabaseSync(dbPath);
const targetPath = path.join(targetDir, path.basename(dbPath));
try {
  await backup(source, targetPath);
} finally {
  source.close();
}

const checkDb = new DatabaseSync(targetPath, { readOnly: true });
let integrity = 'unknown';
try {
  const row = checkDb.prepare('PRAGMA integrity_check').get();
  integrity = row ? String(Object.values(row)[0]) : 'empty';
} finally {
  checkDb.close();
}
if (integrity !== 'ok') {
  console.error(`Backup integrity check failed: ${integrity}`);
  process.exit(1);
}
console.log(`Backup written to ${targetDir} (integrity_check=ok)`);

if (retain !== null) {
  const backups = fs
    .readdirSync(backupRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const removeCount = Math.max(0, backups.length - retain);
  for (const name of backups.slice(0, removeCount)) {
    fs.rmSync(path.join(backupRoot, name), { recursive: true, force: true });
    console.log(`Removed old backup ${name}`);
  }
}
