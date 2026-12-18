import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { collectQualityInventory, physicalLineCount, findQualityRegressions } from '../scripts/quality-inventory.mjs';

describe('quality inventory', () => {
  it('physical lines do not count final newline twice', () => {
    expect(physicalLineCount('')).toBe(0);
    expect(physicalLineCount('a')).toBe(1);
    expect(physicalLineCount(`a${String.fromCharCode(10)}`)).toBe(1);
    expect(physicalLineCount(`a${String.fromCharCode(10, 10)}`)).toBe(2);
  });

  it('inventory includes tests/scripts/docs but excludes runtime and generated assets', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'fde-quality-'));
    try {
      const names = ['src/view.tsx', 'tests/flow.test.ts', 'scripts/check.mjs', 'docs/guide.md', 'data/private.json', 'node_modules/lib/index.ts', '.trellis/scripts/managed.py', 'package-lock.json'];
      for (const name of names) {
        const file = path.join(root, name);
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, 'content');
      }
      expect(collectQualityInventory(root).map(row => row.file).sort()).toEqual(['docs/guide.md', 'scripts/check.mjs', 'src/view.tsx', 'tests/flow.test.ts']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('flags new or growing files above the limit', () => {
    const baseline = { 'src/existing.ts': 600 };
    expect(findQualityRegressions([
      { file: 'src/existing.ts', lines: 600 },
      { file: 'src/shrunk.ts', lines: 499 },
      { file: 'src/edge.ts', lines: 500 },
    ], baseline)).toEqual([]);
    expect(findQualityRegressions([
      { file: 'src/existing.ts', lines: 601 },
      { file: 'src/new.ts', lines: 501 },
    ], baseline)).toEqual([
      { file: 'src/existing.ts', lines: 601 },
      { file: 'src/new.ts', lines: 501 },
    ]);
  });
});
