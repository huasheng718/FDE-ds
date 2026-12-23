import crypto from 'node:crypto';
import { getDb } from './db';
import { DEFAULT_USER_SETTINGS } from '../config/workspaceConfig';
import type { UserSettings } from '../types/fde';

export function getUserSettings(userId: string): UserSettings {
  const db = getDb();
  const row = db
    .prepare('SELECT data_json FROM user_settings WHERE user_id = ?')
    .get(userId) as { data_json: string } | undefined;
  if (!row) {
    const generated: UserSettings = {
      ...DEFAULT_USER_SETTINGS,
      mcpPersonalToken: `fde_pat_${crypto.randomBytes(16).toString('hex')}`,
    };
    db.prepare(
      'INSERT OR REPLACE INTO user_settings (user_id, data_json, updated_at) VALUES (?, ?, ?)',
    ).run(userId, JSON.stringify(generated), new Date().toISOString());
    return generated;
  }
  const parsed = JSON.parse(row.data_json) as Partial<UserSettings> & {
    autoLiveStreaming?: boolean;
  };
  delete parsed.autoLiveStreaming;
  return {
    ...DEFAULT_USER_SETTINGS,
    ...parsed,
  };
}

export function saveUserSettings(userId: string, next: UserSettings): UserSettings {
  const db = getDb();
  const existing = getUserSettings(userId);
  const cleanNext = { ...next } as UserSettings & { autoLiveStreaming?: boolean };
  delete cleanNext.autoLiveStreaming;
  const merged: UserSettings = {
    ...DEFAULT_USER_SETTINGS,
    ...cleanNext,
    mcpPersonalToken: next.mcpPersonalToken || existing.mcpPersonalToken,
  };
  db.prepare(
    'INSERT OR REPLACE INTO user_settings (user_id, data_json, updated_at) VALUES (?, ?, ?)',
  ).run(userId, JSON.stringify(merged), new Date().toISOString());
  return merged;
}

export function rotateUserMcpToken(userId: string): UserSettings {
  const current = getUserSettings(userId);
  const next: UserSettings = {
    ...current,
    mcpPersonalToken: `fde_pat_${crypto.randomBytes(16).toString('hex')}`,
  };
  return saveUserSettings(userId, next);
}
