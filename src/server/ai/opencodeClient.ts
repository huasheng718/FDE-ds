import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { accessSync, constants } from 'node:fs';
import path from 'node:path';

export function ensurePromptArg(prompt: string): string {
  const trimmed = prompt.trim();
  return trimmed.startsWith('-') ? `请回答：${trimmed}` : trimmed;
}

export function resolveOpenCodeBinary(binOverride?: string): string | null {
  const configured = (binOverride ?? process.env.OPENCODE_BIN ?? 'opencode').trim() || 'opencode';
  if (configured.includes('/') || configured.includes('\\')) {
    try {
      accessSync(configured, constants.X_OK);
      return configured;
    } catch {
      return null;
    }
  }
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    if (!dir) continue;
    const candidate = path.join(dir, configured);
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      // keep searching PATH
    }
  }
  return null;
}

export function isOpenCodeConfigured(): boolean {
  return resolveOpenCodeBinary() !== null;
}

function extractOutput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    const candidates = [parsed.text, parsed.output, parsed.message, parsed.content];
    const value = candidates.find((item) => typeof item === 'string');
    if (typeof value === 'string') return value.trim();
  } catch {
    // OpenCode may emit plain text or multiple JSON event lines.
  }
  const lines = trimmed.split('\n').map((line) => line.trim()).filter(Boolean);
  const texts: string[] = [];
  for (const line of lines) {
    try {
      const event = JSON.parse(line) as Record<string, unknown>;
      for (const key of ['text', 'output', 'content']) {
        if (typeof event[key] === 'string') texts.push(event[key] as string);
      }
      const part = event.part as Record<string, unknown> | undefined;
      if (part && typeof part.text === 'string') texts.push(part.text);
    } catch {
      texts.push(line);
    }
  }
  return texts.join('').trim() || trimmed;
}

export async function generateTextWithOpenCode(prompt: string): Promise<string> {
  const bin = process.env.OPENCODE_BIN?.trim() || 'opencode';
  const model = process.env.OPENCODE_MODEL?.trim() || 'dhf/dhf-flash';
  const timeoutMs = Number(process.env.OPENCODE_TIMEOUT_MS || 60000);
  const cwd = path.join(process.cwd(), 'data', 'opencode');
  fs.mkdirSync(cwd, { recursive: true });
  return await new Promise<string>((resolve, reject) => {
    const child = spawn(/* turbopackIgnore: true */ bin, ['run', '--model', model, '--format', 'json', '--auto', ensurePromptArg(prompt)], {
      cwd,
      env: {
        ...process.env,
        OPENCODE_MODEL: model,
        XDG_DATA_HOME: process.env.XDG_DATA_HOME || `${process.cwd()}/.opencode-data`,
        NO_COLOR: '1',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = ''; let stderr = ''; let settled = false;
    const timer = setTimeout(() => {
      if (settled) return; settled = true; child.kill('SIGTERM'); reject(new Error('OPENCODE_TIMEOUT'));
    }, timeoutMs);
    child.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString(); });
    child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString(); });
    child.on('error', (error) => { if (settled) return; settled = true; clearTimeout(timer); reject(new Error(`OPENCODE_UNAVAILABLE:${error.message}`)); });
    child.on('close', (code) => {
      if (settled) return; settled = true; clearTimeout(timer);
      if (code !== 0) { reject(new Error(`OPENCODE_FAILED:${stderr.trim() || `exit ${code}`}`)); return; }
      const output = extractOutput(stdout); if (!output) { reject(new Error('OPENCODE_EMPTY_RESPONSE')); return; } resolve(output);
    });
  });
}
