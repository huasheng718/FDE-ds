import crypto from 'node:crypto';
import { getDb } from './db';
import { DEFAULT_USER_SETTINGS } from '../config/workspaceConfig';
import type { UserRole, UserSettings } from '../types/fde';
import { maskChinaMobile } from '../utils/phone';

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


export interface DirectoryAccount {
  name: string;
  phone?: string;
  email?: string;
  role: UserRole;
  roleLabel: string;
  department: string;
}

export function listDirectoryAccounts(): DirectoryAccount[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT name, phone, email, role, role_label, department FROM users WHERE COALESCE(status, 'active') = 'active' ORDER BY created_at ASC",
    )
    .all() as Array<{
    name: string;
    phone: string | null;
    email: string | null;
    role: string;
    role_label: string;
    department: string;
  }>;
  return rows.map((r) => ({
    name: r.name,
    phone: r.phone ? maskChinaMobile(r.phone) : undefined,
    email: r.email ?? undefined,
    role: r.role as UserRole,
    roleLabel: r.role_label,
    department: r.department,
  }));
}

/** 旧导出名保留为别名；目录现在以手机号为主标识 */
export const listDirectoryEmails = listDirectoryAccounts;
