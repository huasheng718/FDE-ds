import fs from 'node:fs';
import path from 'node:path';

const excluded = new Set([
  '.git', 'node_modules', '.next', 'dist', 'build', 'coverage', 'test-results',
  'playwright-report', '.memsearch', '.claude', '.cursor', '.opencode-data',
  '.quality', 'artifacts',
 ]);
const generatedNames = new Set(['package-lock.json', 'bun.lock', 'pnpm-lock.yaml', 'next-env.d.ts']);
const extensions = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.css', '.json', '.md', '.yaml', '.yml', '.py', '.sh']);

export function physicalLineCount(text) {
  if (!text) return 0;
  return text.split(String.fromCharCode(10)).length - Number(text.endsWith(String.fromCharCode(10)));
}

export function findQualityRegressions(files, baseline, limit = 500) {
  return files.filter((row) => row.lines > limit && row.lines > (baseline[row.file] ?? limit));
}

export function collectQualityInventory(root) {
  const rows = [];
  function walk(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.isSymbolicLink() || excluded.has(entry.name)) continue;
      const absolute = path.join(directory, entry.name);
      const relative = path.relative(root, absolute).split(path.sep).join('/');
      // Runtime databases and Trellis-managed templates are not application source.
      if (relative === 'data' || relative === '.trellis') continue;
      if (entry.isDirectory()) { walk(absolute); continue; }
      if (generatedNames.has(entry.name) || !extensions.has(path.extname(entry.name))) continue;
      const text = fs.readFileSync(absolute, 'utf8');
      rows.push({ file: relative, lines: physicalLineCount(text), production: relative.startsWith('src/') && !relative.startsWith('src/data/') });
    }
  }
  walk(root);
  return rows.sort((a, b) => b.lines - a.lines || a.file.localeCompare(b.file));
}
