#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const major = Number(process.versions.node.split('.')[0]);
if (!Number.isFinite(major) || major < 22) {
  console.error(`FDE-ds requires Node.js >= 22; detected ${process.version}. Use Node 24 (see .nvmrc).`);
  process.exit(1);
}

try {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(':memory:');
  db.close();
} catch (error) {
  console.error(`FDE-ds requires a Node.js runtime with node:sqlite: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

const dataDir = path.resolve(process.cwd(), 'data');
try {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.accessSync(dataDir, fs.constants.W_OK);
} catch (error) {
  console.error(`FDE-ds requires a writable data directory at ${dataDir}: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

console.log(`Runtime OK: ${process.version}, node:sqlite available, writable data directory: ${dataDir}`);