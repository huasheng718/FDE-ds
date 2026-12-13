import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { collectQualityInventory, physicalLineCount } from '../scripts/quality-inventory.mjs';
test('physical lines do not count final newline twice', () => {
  assert.equal(physicalLineCount(''), 0);
  assert.equal(physicalLineCount('a'), 1);
  assert.equal(physicalLineCount('a' + String.fromCharCode(10)), 1);
  assert.equal(physicalLineCount('a' + String.fromCharCode(10, 10)), 2);
});
test('inventory includes tests/scripts/docs but excludes runtime and generated assets', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'fde-quality-'));
  try {
    const names = ['src/view.tsx', 'tests/flow.test.ts', 'scripts/check.mjs', 'docs/guide.md', 'data/private.json', 'node_modules/lib/index.ts', '.trellis/scripts/managed.py', 'package-lock.json'];
    for (const name of names) { const file = path.join(root, name); mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, 'content'); }
    assert.deepEqual(collectQualityInventory(root).map(row => row.file).sort(), ['docs/guide.md', 'scripts/check.mjs', 'src/view.tsx', 'tests/flow.test.ts']);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
