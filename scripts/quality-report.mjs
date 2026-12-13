import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const ignored = new Set(['node_modules','.next','.git','data','dist','build','coverage','test-results','playwright-report']);
const files = [];
function walk(dir){ for(const entry of fs.readdirSync(dir,{withFileTypes:true})){ if(ignored.has(entry.name)) continue; const full=path.join(dir,entry.name); if(entry.isDirectory()) walk(full); else if(/\.(ts|tsx|js|jsx|mjs|css)$/.test(entry.name)) files.push(full); }}
walk(path.join(root,'src'));
const rows=files.map(file=>{const text=fs.readFileSync(file,'utf8');const lines=text?text.split(String.fromCharCode(10)).length:0;const rel=path.relative(root,file);return {file:rel,lines};}).sort((a,b)=>b.lines-a.lines);
const report={generatedAt:new Date().toISOString(),commit:process.env.GIT_COMMIT||'unknown',sourceLines:rows.reduce((sum,row)=>sum+row.lines,0),oversized:rows.filter(row=>row.lines>500),files:rows};
console.log(JSON.stringify(report,null,2));
if(process.argv.includes('--check')&&report.oversized.length) process.exitCode=1;
