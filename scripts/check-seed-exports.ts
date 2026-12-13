import * as seed from '../src/data/initialFdeState';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const report = Object.fromEntries(Object.entries(seed).map(([key, value]) => [key, typeof value === 'function' ? 'function' : createHash('sha256').update(JSON.stringify(value)).digest('hex')]));
if (!process.argv[2]) throw new Error('Pass output report path');
writeFileSync(process.argv[2], JSON.stringify(report, null, 2));
console.log(Object.keys(report).length + ' exports measured');
