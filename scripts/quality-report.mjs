import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { collectQualityInventory, findQualityRegressions } from './quality-inventory.mjs';

const files = collectQualityInventory(process.cwd());
const baseline = JSON.parse(fs.readFileSync(fileURLToPath(new URL('./quality-baseline.json', import.meta.url)), 'utf8'));
const report = {
  generatedAt: new Date().toISOString(),
  commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  scope: 'Application src, tests, scripts, config and docs. Excludes dependencies, builds, runtime data, locks, managed Trellis/platform assets and generated reports.',
  metric: 'Physical lines only. Not an effective-production-code reduction measurement.',
  maintainedLines: files.reduce((sum, row) => sum + row.lines, 0),
  sourceLines: files.filter(row => row.file.startsWith('src/')).reduce((sum, row) => sum + row.lines, 0),
  oversized: files.filter(row => row.lines > 500),
  regressions: findQualityRegressions(files, baseline),
  files,
};
console.log(JSON.stringify(report, null, 2));
if (process.argv.includes('--check') && report.regressions.length) {
  console.error(`Quality gate failed: ${report.regressions.map(({ file, lines }) => `${file} (${lines})`).join(', ')}`);
  process.exitCode = 1;
}
