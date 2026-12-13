import { performance } from 'node:perf_hooks';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { computeMemberMetrics } from '../src/utils/fdeMetrics';
import type { FdeMember, FdeTask } from '../src/types/fde';

const memberCount = 500; const taskCount = 20000; const iterations = 30;
const members = Array.from({ length: memberCount }, (_, index) => ({ id: String(index), capacityHours: 40 })) as FdeMember[];
const tasks = Array.from({ length: taskCount }, (_, index) => ({ assigneeId: String(index % memberCount), hours: index % 8 + 1, isBottleneck: index % 7 === 0 })) as FdeTask[];
for (let i = 0; i < 10; i++) computeMemberMetrics(members, tasks);
const samples = []; let checksum = 0;
for (let i = 0; i < iterations; i++) {
  const start = performance.now();
  const result = computeMemberMetrics(members, tasks);
  samples.push(performance.now() - start);
  checksum += result.reduce((sum, row) => sum + row.assignedHours, 0);
}
samples.sort((a, b) => a - b);
const report = {
  commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  runtime: process.version, workload: { memberCount, taskCount, iterations, warmups: 10 },
  medianMs: samples[Math.floor(iterations / 2)], p95Ms: samples[Math.ceil(iterations * 0.95) - 1], checksum,
};
const output = process.argv[2];
if (!output) throw new Error('Pass an output JSON path');
mkdirSync('artifacts/quality', { recursive: true });
writeFileSync(output, JSON.stringify(report, null, 2) + String.fromCharCode(10));
process.stdout.write(JSON.stringify(report, null, 2));
