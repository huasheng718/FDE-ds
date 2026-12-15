import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { initSchema } from '../src/server/database/schema';

interface ColumnRow {
  name: string;
  notnull: number;
}

describe('phone identity schema migration', () => {
  it('rebuilds legacy users/invites tables while keeping data, sessions and settings', () => {
    const db = new DatabaseSync(':memory:');
    try {
      // 旧库结构：users.email / account_invites.email 为 NOT NULL，invites 无 phone 列
      db.exec(`
        CREATE TABLE app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT,
          password_salt TEXT,
          role TEXT NOT NULL,
          role_label TEXT NOT NULL,
          member_id TEXT,
          department TEXT NOT NULL,
          workspace_name TEXT NOT NULL,
          wecom_bound INTEGER NOT NULL DEFAULT 0,
          phone TEXT,
          title TEXT,
          bio TEXT,
          avatar_color TEXT,
          created_at TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'active'
        );
        CREATE TABLE sessions (
          id TEXT PRIMARY KEY,
          token_hash TEXT NOT NULL UNIQUE,
          user_id TEXT NOT NULL,
          device_label TEXT NOT NULL,
          created_at TEXT NOT NULL,
          last_active_at TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE TABLE user_settings (
          user_id TEXT PRIMARY KEY,
          data_json TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE TABLE account_invites (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          name TEXT,
          member_id TEXT,
          role TEXT NOT NULL DEFAULT 'member',
          role_label TEXT,
          department TEXT NOT NULL DEFAULT 'AI 项目组',
          workspace_name TEXT NOT NULL DEFAULT 'FDE 核心交付工作区',
          created_at TEXT NOT NULL,
          claimed_by_user_id TEXT
        );
      `);
      const now = new Date().toISOString();
      const insertUser = db.prepare(`
        INSERT INTO users (id, name, email, phone, role, role_label, department, workspace_name, created_at, status)
        VALUES (?, ?, ?, ?, 'member', 'FDE 工程师', 'AI 项目组', 'FDE 核心交付工作区', ?, 'active')
      `);
      insertUser.run('user-a', '甲', 'A@x.com', '138-0010-7718', now);
      insertUser.run('user-b', '乙', 'b@x.com', '13800107718', now);
      insertUser.run('user-c', '丙', 'c@x.com', 'not-a-phone', now);
      insertUser.run('user-d', '丁', 'd@x.com', null, now);

      db.prepare(`
        INSERT INTO sessions (id, token_hash, user_id, device_label, created_at, last_active_at, expires_at)
        VALUES ('sess_1', 'hash_1', 'user-a', 'test', ?, ?, ?)
      `).run(now, now, now);
      db.prepare(
        'INSERT INTO user_settings (user_id, data_json, updated_at) VALUES (?, ?, ?)',
      ).run('user-a', '{"defaultView":"cockpit"}', now);
      db.prepare(`
        INSERT INTO account_invites (id, email, name, member_id, role, role_label, department, workspace_name, created_at)
        VALUES ('invite_1', 'invite@x.com', '邀请', NULL, 'member', 'FDE 工程师', 'AI 项目组', 'FDE 核心交付工作区', ?)
      `).run(now);

      initSchema(db);

      const userColumns = db.prepare('PRAGMA table_info(users)').all() as unknown as ColumnRow[];
      expect(userColumns.find((c) => c.name === 'email')?.notnull).toBe(0);
      expect(userColumns.some((c) => c.name === 'phone')).toBe(true);

      const inviteColumns = db.prepare('PRAGMA table_info(account_invites)').all() as unknown as ColumnRow[];
      expect(inviteColumns.find((c) => c.name === 'email')?.notnull).toBe(0);
      expect(inviteColumns.some((c) => c.name === 'phone')).toBe(true);

      const users = db
        .prepare('SELECT id, email, phone FROM users ORDER BY id')
        .all() as Array<{ id: string; email: string | null; phone: string | null }>;
      expect(users).toEqual([
        { id: 'user-a', email: 'a@x.com', phone: '13800107718' },
        { id: 'user-b', email: 'b@x.com', phone: null },
        { id: 'user-c', email: 'c@x.com', phone: null },
        { id: 'user-d', email: 'd@x.com', phone: null },
      ]);

      // 关联数据在重建 users 后仍保留
      expect(Number((db.prepare('SELECT COUNT(*) AS cnt FROM sessions').get() as { cnt: number }).cnt)).toBe(1);
      expect(Number((db.prepare('SELECT COUNT(*) AS cnt FROM user_settings').get() as { cnt: number }).cnt)).toBe(1);

      const invite = db
        .prepare('SELECT id, email, phone FROM account_invites')
        .get() as { id: string; email: string | null; phone: string | null };
      expect(invite).toEqual({ id: 'invite_1', email: 'invite@x.com', phone: null });

      // 邮箱现在可选
      db.prepare(`
        INSERT INTO users (id, name, email, phone, role, role_label, department, workspace_name, created_at)
        VALUES ('user-e', '戊', NULL, '13900139000', 'member', 'FDE 工程师', 'AI 项目组', 'FDE 核心交付工作区', ?)
      `).run(now);
      // 手机号唯一
      expect(() =>
        db
          .prepare(`
            INSERT INTO users (id, name, email, phone, role, role_label, department, workspace_name, created_at)
            VALUES ('user-f', '己', NULL, '13800107718', 'member', 'FDE 工程师', 'AI 项目组', 'FDE 核心交付工作区', ?)
          `)
          .run(now),
      ).toThrow();

      // 迁移幂等
      initSchema(db);
      expect(Number((db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number }).cnt)).toBe(5);
      expect(Number((db.prepare('SELECT COUNT(*) AS cnt FROM sessions').get() as { cnt: number }).cnt)).toBe(1);
    } finally {
      db.close();
    }
  });
});
