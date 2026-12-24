import { execFile } from 'node:child_process';
import path from 'node:path';
import { accessSync, constants } from 'node:fs';

export interface DingTalkGroupUser {
  name: string;
  nick?: string;
  openDingtalkId?: string;
  role?: string;
}

export interface DingTalkGroupMessage {
  messageId: string;
  createTime: string;
  sender: string;
  text?: string;
  content?: string;
  messageType?: string;
}

export interface DingTalkGroupFetchResult<T> {
  items: T[];
  complete: boolean;
  raw: unknown;
}

export function resolveDwsBinary(binOverride?: string): string | null {
  const configured = (binOverride ?? process.env.DWS_BIN ?? 'dws').trim() || 'dws';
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

export function isDwsConfigured(binOverride?: string): boolean {
  return resolveDwsBinary(binOverride) !== null;
}

function runDws(args: string[], timeoutMs = 45000): Promise<string> {
  const bin = resolveDwsBinary();
  if (!bin) return Promise.reject(new Error('DWS_NOT_AVAILABLE'));
  return new Promise<string>((resolve, reject) => {
    execFile(
      bin,
      args,
      {
        timeout: timeoutMs,
        maxBuffer: 32 * 1024 * 1024,
        env: { ...process.env, NO_COLOR: '1' },
        encoding: 'utf8',
        windowsHide: true,
      },
      (error, stdout, stderr) => {
        if (error) {
          const detail = String(stderr || '').trim().split('\n').slice(0, 3).join(' ').slice(0, 400);
          reject(new Error(`DWS_FAILED:${detail || error.message}`));
          return;
        }
        resolve(String(stdout || ''));
      },
    );
  });
}

function parseJsonOutput(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    const line = trimmed.split('\n').reverse().find((item) => item.trim().startsWith('{'));
    if (!line) throw new Error('DWS_INVALID_JSON');
    return JSON.parse(line);
  }
}

export const DEFAULT_DINGTALK_GROUP = 'FDE产品工程师';

export async function listDingTalkGroupMembers(
  group: string = process.env.DINGTALK_GROUP_NAME?.trim() || DEFAULT_DINGTALK_GROUP,
): Promise<DingTalkGroupFetchResult<DingTalkGroupUser>> {
  const raw = parseJsonOutput(
    await runDws(['chat', '+chat-members-list', '--group', group, '--format', 'json']),
  ) as { users?: DingTalkGroupUser[]; complete?: boolean; hasMore?: boolean } | null;
  const items = (raw?.users ?? []).filter((user) => Boolean(user.name || user.nick));
  return { items, complete: raw?.complete !== false && raw?.hasMore !== true, raw };
}

export async function fetchDingTalkGroupMessages(
  params: { group?: string; since: string; limit?: number },
): Promise<DingTalkGroupFetchResult<DingTalkGroupMessage>> {
  const group = params.group || process.env.DINGTALK_GROUP_NAME?.trim() || DEFAULT_DINGTALK_GROUP;
  const raw = parseJsonOutput(
    await runDws([
      'chat',
      '+chat-messages',
      '--group',
      group,
      '--no-reactions',
      '--time',
      params.since,
      '--direction',
      'newer',
      '--limit',
      String(params.limit ?? 200),
      '--format',
      'json',
    ]),
  ) as { messages?: DingTalkGroupMessage[]; complete?: boolean; hasMore?: boolean } | null;
  const items = raw?.messages ?? [];
  return { items, complete: raw?.complete !== false && raw?.hasMore !== true, raw };
}
