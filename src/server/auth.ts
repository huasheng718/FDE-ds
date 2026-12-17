import crypto from 'node:crypto';
import { buildSessionCookieAttributes, hashPassword, hashSessionToken, parseDeviceLabelFromUserAgent, resolveCookieSecure, verifyPasswordHash } from './authCore';
export { hashPassword, verifyPasswordHash } from './authCore';
import type { NextRequest, NextResponse } from 'next/server';
import { getDb } from './db';
import { DEFAULT_USER_SETTINGS } from '../config/workspaceConfig';
import { getUserSettings } from './userSettings';
export { getUserSettings, saveUserSettings, rotateUserMcpToken, listDirectoryEmails } from './userSettings';
import type { AccountStatus, AdminAccountItem, AuthUser, UserRole, UserSettings } from '../types/fde';
import { isValidChinaMobile, normalizeChinaMobile } from '../utils/phone';

export const SESSION_COOKIE_NAME = 'fde_session';
const SESSION_TTL_DAYS = 7;

export interface SessionInfoItem {
  id: string;
  deviceLabel: string;
  createdAt: string;
  lastActiveAt: string;
  current: boolean;
}

interface UserRow {
  id: string;
  name: string;
  email: string | null;
  password_hash: string | null;
  password_salt: string | null;
  role: string;
  role_label: string;
  member_id: string | null;
  department: string;
  workspace_name: string;
  wecom_bound: number;
  phone: string | null;
  title: string | null;
  bio: string | null;
  avatar_color: string | null;
  status: string;
}

const ROLE_LABELS: Record<UserRole, string> = {
  lead: '团队负责人 / 业务 BP',
  admin: '系统管理员',
  member: 'FDE 工程师',
  bp_viewer: '业务方 / 需求提出人',
};

function normalizeRequiredPhone(raw: string | null | undefined): string {
  const normalized = normalizeChinaMobile(raw ?? '');
  if (!isValidChinaMobile(normalized)) throw new Error('INVALID_PHONE');
  return normalized;
}

function normalizeOptionalEmail(raw: string | null | undefined): string | null {
  const value = (raw ?? '').trim().toLowerCase();
  if (!value) return null;
  if (!value.includes('@')) throw new Error('INVALID_EMAIL');
  return value;
}

function rowToAuthUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email ?? '',
    role: row.role as UserRole,
    roleLabel: row.role_label,
    memberId: row.member_id ?? undefined,
    department: row.department,
    workspaceName: row.workspace_name,
    wecomBound: Boolean(row.wecom_bound),
    phone: row.phone ?? undefined,
    title: row.title ?? undefined,
    bio: row.bio ?? undefined,
    avatarColor: row.avatar_color ?? '#0f172a',
    accountStatus: (row.status || 'active') as AccountStatus,
  };
}

export function isBootstrapNeeded(): boolean {
  const configuredPasscode = process.env.FDE_ADMIN_PASSCODE?.trim();
  if (configuredPasscode) return false;

  const db = getDb();
  const claimed = db
    .prepare("SELECT value FROM app_meta WHERE key = 'admin_claimed'")
    .get() as { value: string } | undefined;
  if (claimed?.value === '1') return false;

  const withPass = db
    .prepare('SELECT COUNT(*) AS cnt FROM users WHERE password_hash IS NOT NULL')
    .get() as { cnt: number };
  return withPass.cnt === 0;
}

function createSession(
  userId: string,
  deviceLabel: string,
): { token: string; tokenHash: string; sessionId: string } {
  const db = getDb();
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(token);
  const sessionId = `sess_${crypto.randomBytes(8).toString('hex')}`;
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  db.prepare(`
    INSERT INTO sessions (id, token_hash, user_id, device_label, created_at, last_active_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    sessionId,
    tokenHash,
    userId,
    deviceLabel.slice(0, 120),
    now.toISOString(),
    now.toISOString(),
    expires.toISOString(),
  );

  return { token, tokenHash, sessionId };
}

export function parseDeviceLabel(req: NextRequest): string {
  return parseDeviceLabelFromUserAgent(req.headers.get('user-agent') ?? '');
}

export function claimAdminBootstrap(params: {
  phone: string;
  name?: string;
  email?: string;
  password: string;
  deviceLabel: string;
}): { user: AuthUser; settings: UserSettings; token: string } {
  if (!isBootstrapNeeded()) {
    throw new Error('BOOTSTRAP_LOCKED');
  }
  const phone = normalizeRequiredPhone(params.phone);
  const email = normalizeOptionalEmail(params.email);
  if (params.password.length < 6) {
    throw new Error('WEAK_PASSWORD');
  }

  const db = getDb();
  const { salt, hash } = hashPassword(params.password);
  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  let userRow: UserRow | undefined;
  try {
    if (email) {
      const emailTaken = db
        .prepare('SELECT id FROM users WHERE email = ?')
        .get(email) as { id: string } | undefined;
      const phoneOwner = db
        .prepare('SELECT id FROM users WHERE phone = ?')
        .get(phone) as { id: string } | undefined;
      if (emailTaken && (!phoneOwner || emailTaken.id !== phoneOwner.id)) {
        throw new Error('EMAIL_EXISTS');
      }
    }

    const existing = db
      .prepare('SELECT * FROM users WHERE phone = ?')
      .get(phone) as unknown as UserRow | undefined;

    if (existing) {
      db.prepare(`
        UPDATE users
        SET password_hash = ?, password_salt = ?, name = COALESCE(NULLIF(?, ''), name),
            email = COALESCE(?, email), role = 'admin', role_label = ?
        WHERE id = ?
      `).run(hash, salt, params.name?.trim() ?? '', email, ROLE_LABELS.admin, existing.id);
      userRow = db
        .prepare('SELECT * FROM users WHERE id = ?')
        .get(existing.id) as unknown as UserRow;
    } else {
      const id = `user_${crypto.randomBytes(6).toString('hex')}`;
      const displayName =
        params.name?.trim() || (email ? email.split('@')[0] : '') || '管理员';
      db.prepare(`
        INSERT INTO users (
          id, name, email, phone, password_hash, password_salt, role, role_label,
          member_id, department, workspace_name, wecom_bound, avatar_color, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'admin', ?, NULL, 'FDE 核心管理', 'FDE 核心交付工作区', 0, '#0f172a', ?)
      `).run(id, displayName, email, phone, hash, salt, ROLE_LABELS.admin, now);
      userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as UserRow;
    }

    db.prepare(
      "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('admin_claimed', '1')",
    ).run();
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const settings = getUserSettings(userRow.id);
  const { token } = createSession(userRow.id, params.deviceLabel);
  return { user: rowToAuthUser(userRow), settings, token };
}

export type AuthFailureReason =
  | 'INVALID_CREDENTIALS'
  | 'PENDING_APPROVAL'
  | 'ACCOUNT_REJECTED'
  | 'ACCOUNT_DISABLED';

export function authenticateUser(params: {
  phone: string;
  password: string;
  deviceLabel: string;
}):
  | { user: AuthUser; settings: UserSettings; token: string }
  | { error: AuthFailureReason } {
  const phone = normalizeChinaMobile(params.phone ?? '');
  if (!isValidChinaMobile(phone) || !params.password) return { error: 'INVALID_CREDENTIALS' };

  const db = getDb();
  const userRow = db
    .prepare('SELECT * FROM users WHERE phone = ?')
    .get(phone) as unknown as UserRow | undefined;
  if (!userRow) return { error: 'INVALID_CREDENTIALS' };

  const envPasscode = process.env.FDE_ADMIN_PASSCODE?.trim();
  const isAdminOrLead = userRow.role === 'admin' || userRow.role === 'lead';
  let verified = false;

  if (envPasscode && isAdminOrLead) {
    const a = Buffer.from(params.password);
    const b = Buffer.from(envPasscode);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      verified = true;
    }
  }

  if (!verified) {
    verified = verifyPasswordHash(
      params.password,
      userRow.password_salt,
      userRow.password_hash,
    );
  }

  if (!verified) return { error: 'INVALID_CREDENTIALS' };

  const status = (userRow.status || 'active') as AccountStatus;
  if (status === 'pending') return { error: 'PENDING_APPROVAL' };
  if (status === 'rejected') return { error: 'ACCOUNT_REJECTED' };
  if (status === 'disabled') return { error: 'ACCOUNT_DISABLED' };

  const settings = getUserSettings(userRow.id);
  const { token } = createSession(userRow.id, params.deviceLabel);
  return { user: rowToAuthUser(userRow), settings, token };
}

interface InviteRow {
  id: string;
  email: string | null;
  phone: string | null;
  name: string | null;
  member_id: string | null;
  role: string;
  role_label: string | null;
  department: string;
  workspace_name: string;
  created_at: string;
  claimed_by_user_id: string | null;
}

export function registerUser(params: {
  name: string;
  phone: string;
  email?: string;
  password: string;
  department: string;
  role: 'member' | 'bp_viewer';
  workspaceName: string;
  deviceLabel: string;
}): { user: AuthUser; settings: UserSettings; token: string | null; status: AccountStatus } {
  const name = params.name.trim();
  if (!name) {
    throw new Error('INVALID_INPUT');
  }
  const phone = normalizeRequiredPhone(params.phone);
  const email = normalizeOptionalEmail(params.email);
  if (params.password.length < 6) {
    throw new Error('WEAK_PASSWORD');
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM users WHERE phone = ?')
    .get(phone) as { id: string } | undefined;
  if (existing) {
    throw new Error('PHONE_EXISTS');
  }
  if (email) {
    const emailTaken = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(email) as { id: string } | undefined;
    if (emailTaken) {
      throw new Error('EMAIL_EXISTS');
    }
  }

  let invite = db
    .prepare('SELECT * FROM account_invites WHERE phone = ? AND claimed_by_user_id IS NULL')
    .get(phone) as unknown as InviteRow | undefined;
  // 兼容旧的“按邮箱预登记、尚无手机号”的邀请
  if (!invite && email) {
    invite = db
      .prepare(
        "SELECT * FROM account_invites WHERE email = ? AND claimed_by_user_id IS NULL AND (phone IS NULL OR TRIM(phone) = '')",
      )
      .get(email) as unknown as InviteRow | undefined;
  }

  const preRegistered = Boolean(invite);
  const formRole: UserRole = params.role === 'bp_viewer' ? 'bp_viewer' : 'member';
  const inviteRole =
    preRegistered && invite?.role && invite.role in ROLE_LABELS
      ? (invite.role as UserRole)
      : null;
  const role: UserRole = inviteRole ?? formRole;
  const roleLabel = ROLE_LABELS[role];
  const memberId = preRegistered && invite?.member_id ? invite.member_id : null;
  const department = params.department.trim() || (preRegistered ? invite!.department : '') || 'AI 项目组';
  const workspaceName = params.workspaceName.trim() || (preRegistered ? invite!.workspace_name : '') || 'FDE 核心交付工作区';
  const displayName = name || (preRegistered && invite?.name) || (email ? email.split('@')[0] : phone);
  const status: AccountStatus = preRegistered ? 'active' : 'pending';

  const { salt, hash } = hashPassword(params.password);
  const id = `user_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      INSERT INTO users (
        id, name, email, phone, password_hash, password_salt, role, role_label,
        member_id, department, workspace_name, wecom_bound, avatar_color, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '#1d4ed8', ?, ?)
    `).run(id, displayName, email, phone, hash, salt, role, roleLabel, memberId, department, workspaceName, status, now);

    if (invite) {
      db.prepare(`
        UPDATE account_invites
        SET claimed_by_user_id = ?, phone = ?, email = COALESCE(?, email)
        WHERE id = ?
      `).run(id, phone, email, invite.id);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as UserRow;
  const settings = getUserSettings(id);
  const token = status === 'active' ? createSession(id, params.deviceLabel).token : null;
  return { user: rowToAuthUser(userRow), settings, token, status };
}

export function getAuthFromRequest(
  req: NextRequest,
  options: { requireCsrfCheck?: boolean } = {},
): { user: AuthUser; tokenHash: string; viaCookie: boolean } | null {
  const authHeader = req.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : null;
  const cookieToken = req.cookies.get(SESSION_COOKIE_NAME)?.value?.trim() || null;

  const rawToken = bearerToken || cookieToken;
  const viaCookie = !bearerToken && Boolean(cookieToken);

  if (!rawToken) return null;

  if (
    viaCookie &&
    options.requireCsrfCheck &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())
  ) {
    const xRequestedWith = req.headers.get('x-requested-with');
    const origin = req.headers.get('origin');
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
    const originHost = origin ? (() => { try { return new URL(origin).host; } catch { return ''; } })() : '';
    const sameOrigin = Boolean(host && originHost && originHost === host);
    if (xRequestedWith !== 'XMLHttpRequest' && !sameOrigin) {
      return null;
    }
  }

  const tokenHash = hashSessionToken(rawToken);
  const db = getDb();
  const sessRow = db
    .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?')
    .get(tokenHash) as { user_id: string; expires_at: string } | undefined;

  if (!sessRow) return null;
  if (new Date(sessRow.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  const userRow = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(sessRow.user_id) as unknown as UserRow | undefined;
  if (!userRow) return null;

  if ((userRow.status || 'active') !== 'active') {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  db.prepare('UPDATE sessions SET last_active_at = ? WHERE token_hash = ?').run(
    new Date().toISOString(),
    tokenHash,
  );

  return { user: rowToAuthUser(userRow), tokenHash, viaCookie };
}

export function revokeSessionByHash(tokenHash: string): void {
  const db = getDb();
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function listUserSessions(
  userId: string,
  currentTokenHash: string,
): SessionInfoItem[] {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT id, token_hash, device_label, created_at, last_active_at FROM sessions WHERE user_id = ? ORDER BY last_active_at DESC',
    )
    .all(userId) as Array<{
    id: string;
    token_hash: string;
    device_label: string;
    created_at: string;
    last_active_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    deviceLabel: r.device_label,
    createdAt: r.created_at,
    lastActiveAt: r.last_active_at,
    current: r.token_hash === currentTokenHash,
  }));
}

export function revokeUserSessionById(userId: string, sessionId: string): boolean {
  const db = getDb();
  const res = db
    .prepare('DELETE FROM sessions WHERE id = ? AND user_id = ?')
    .run(sessionId, userId);
  return Number(res.changes) > 0;
}

export function revokeOtherUserSessions(
  userId: string,
  currentTokenHash: string,
): void {
  const db = getDb();
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(
    userId,
    currentTokenHash,
  );
}

export function changeUserPassword(
  userId: string,
  oldPassword: string,
  newPassword: string,
): { ok: boolean; error?: string } {
  if (newPassword.length < 6) {
    return { ok: false, error: '新密码长度至少 6 位' };
  }
  const db = getDb();
  const userRow = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(userId) as unknown as UserRow | undefined;
  if (!userRow) return { ok: false, error: '用户不存在' };

  const envPasscode = process.env.FDE_ADMIN_PASSCODE?.trim();
  const isAdminOrLead = userRow.role === 'admin' || userRow.role === 'lead';
  let oldValid = false;

  if (!userRow.password_hash) {
    oldValid = Boolean(envPasscode && isAdminOrLead && oldPassword === envPasscode);
  } else {
    oldValid = verifyPasswordHash(oldPassword, userRow.password_salt, userRow.password_hash);
    if (!oldValid && envPasscode && isAdminOrLead) {
      oldValid = oldPassword === envPasscode;
    }
  }

  if (!oldValid) {
    return { ok: false, error: '当前密码校验失败' };
  }

  const { salt, hash } = hashPassword(newPassword);
  db.prepare('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?').run(
    hash,
    salt,
    userId,
  );
  return { ok: true };
}

export function updateUserProfileInDb(
  userId: string,
  patch: {
    name: string;
    email: string;
    department: string;
    workspaceName: string;
    wecomBound: boolean;
    phone?: string;
    title?: string;
    bio?: string;
    avatarColor?: string;
    memberMode?: string;
    memberCapacityHours?: number;
  },
): AuthUser {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(userId) as unknown as UserRow | undefined;
  if (!existing) throw new Error('USER_NOT_FOUND');

  const providedEmail = (patch.email ?? '').trim().toLowerCase();
  let nextEmail: string | null = existing.email;
  if (providedEmail) {
    if (!providedEmail.includes('@')) throw new Error('INVALID_EMAIL');
    const emailTaken = db
      .prepare('SELECT id FROM users WHERE email = ? AND id != ?')
      .get(providedEmail, userId) as { id: string } | undefined;
    if (emailTaken) throw new Error('EMAIL_EXISTS');
    nextEmail = providedEmail;
  }

  let nextPhone: string | null = existing.phone;
  if (patch.phone !== undefined) {
    const rawPhone = patch.phone.trim();
    if (rawPhone) {
      const normalizedPhone = normalizeRequiredPhone(rawPhone);
      if (normalizedPhone !== existing.phone) {
        const phoneTaken = db
          .prepare('SELECT id FROM users WHERE phone = ? AND id != ?')
          .get(normalizedPhone, userId) as { id: string } | undefined;
        if (phoneTaken) throw new Error('PHONE_EXISTS');
        const inviteTaken = db
          .prepare('SELECT id FROM account_invites WHERE phone = ? AND claimed_by_user_id IS NULL')
          .get(normalizedPhone) as { id: string } | undefined;
        if (inviteTaken) throw new Error('PHONE_EXISTS');
      }
      nextPhone = normalizedPhone;
    }
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      UPDATE users
      SET name = ?, email = ?, department = ?, workspace_name = ?,
          wecom_bound = ?, phone = ?, title = ?, bio = ?, avatar_color = ?
      WHERE id = ?
    `).run(
      patch.name.trim() || existing.name,
      nextEmail,
      patch.department.trim() || existing.department,
      patch.workspaceName.trim() || existing.workspace_name,
      patch.wecomBound ? 1 : 0,
      nextPhone,
      patch.title ?? null,
      patch.bio ?? null,
      patch.avatarColor ?? existing.avatar_color ?? '#0f172a',
      userId,
    );

    if (
      existing.member_id &&
      (patch.memberMode !== undefined || patch.memberCapacityHours !== undefined)
    ) {
      if (patch.memberMode !== undefined) {
        db.prepare('UPDATE members SET mode = ? WHERE id = ?').run(
          patch.memberMode,
          existing.member_id,
        );
      }
      if (patch.memberCapacityHours !== undefined) {
        const clamped = Math.max(8, Math.min(80, Math.round(patch.memberCapacityHours)));
        db.prepare('UPDATE members SET capacity_hours = ? WHERE id = ?').run(
          clamped,
          existing.member_id,
        );
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as UserRow;
  return rowToAuthUser(updated);
}

export function listAdminAccounts(): AdminAccountItem[] {
  const db = getDb();
  const userRows = db
    .prepare(
      'SELECT id, name, email, phone, role, role_label, department, member_id, status, created_at FROM users ORDER BY created_at ASC',
    )
    .all() as Array<{
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    role: string;
    role_label: string;
    department: string;
    member_id: string | null;
    status: string;
    created_at: string;
  }>;
  const inviteRows = db
    .prepare(
      'SELECT id, email, phone, name, role, role_label, department, member_id, created_at FROM account_invites WHERE claimed_by_user_id IS NULL ORDER BY created_at ASC',
    )
    .all() as Array<{
    id: string;
    email: string | null;
    phone: string | null;
    name: string | null;
    role: string;
    role_label: string | null;
    department: string;
    member_id: string | null;
    created_at: string;
  }>;

  const users: AdminAccountItem[] = userRows.map((r) => ({
    id: r.id,
    kind: 'user',
    name: r.name,
    phone: r.phone ?? undefined,
    email: r.email ?? undefined,
    role: r.role as UserRole,
    roleLabel: r.role_label,
    department: r.department,
    memberId: r.member_id ?? undefined,
    status: (r.status || 'active') as AccountStatus,
    createdAt: r.created_at,
  }));

  const invites: AdminAccountItem[] = inviteRows.map((r) => ({
    id: r.id,
    kind: 'invite',
    name: r.name ?? r.email?.split('@')[0] ?? r.phone ?? '待注册账号',
    phone: r.phone ?? undefined,
    email: r.email ?? undefined,
    role: (r.role || 'member') as UserRole,
    roleLabel: r.role_label || ROLE_LABELS[(r.role || 'member') as UserRole],
    department: r.department,
    memberId: r.member_id ?? undefined,
    status: 'invited',
    createdAt: r.created_at,
  }));

  return [...users, ...invites];
}

export function preRegisterPhone(params: {
  phone: string;
  email?: string;
  name?: string;
  memberId?: string;
  role?: 'member' | 'bp_viewer';
  department?: string;
  workspaceName?: string;
  /** New-member onboarding passes true so a phone/email already on an unclaimed invite is rejected instead of updated. */
  rejectExistingInvite?: boolean;
}): AdminAccountItem[] {
  const phone = normalizeRequiredPhone(params.phone);
  const email = normalizeOptionalEmail(params.email);

  const db = getDb();
  const existingUser = db
    .prepare('SELECT id FROM users WHERE phone = ?')
    .get(phone) as { id: string } | undefined;
  if (existingUser) {
    throw new Error('PHONE_EXISTS');
  }
  if (email) {
    const emailTaken = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(email) as { id: string } | undefined;
    if (emailTaken) {
      throw new Error('EMAIL_EXISTS');
    }
  }

  const role: UserRole = params.role === 'bp_viewer' ? 'bp_viewer' : 'member';
  const roleLabel = ROLE_LABELS[role];
  const name = params.name?.trim() || null;
  const memberId = params.memberId?.trim() || null;
  const department = params.department?.trim() || null;
  const workspaceName = params.workspaceName?.trim() || null;
  const now = new Date().toISOString();

  const existingInviteByPhone = db
    .prepare('SELECT id FROM account_invites WHERE phone = ? AND claimed_by_user_id IS NULL')
    .get(phone) as { id: string } | undefined;
  let existingInvite = existingInviteByPhone;
  // 兼容旧的按邮箱预登记邀请：补上手机号后升级为手机号邀请
  if (!existingInvite && email) {
    existingInvite = db
      .prepare(
        "SELECT id FROM account_invites WHERE email = ? AND claimed_by_user_id IS NULL AND (phone IS NULL OR TRIM(phone) = '')",
      )
      .get(email) as { id: string } | undefined;
  }
  if (email) {
    const emailOwner = db
      .prepare('SELECT id FROM account_invites WHERE email = ? AND claimed_by_user_id IS NULL')
      .get(email) as { id: string } | undefined;
    if (emailOwner && emailOwner.id !== existingInvite?.id) {
      throw new Error('EMAIL_EXISTS');
    }
  }
  if (existingInvite && params.rejectExistingInvite) {
    throw new Error(existingInviteByPhone ? 'PHONE_EXISTS' : 'EMAIL_EXISTS');
  }

  if (existingInvite) {
    db.prepare(`
      UPDATE account_invites
      SET phone = ?,
          email = COALESCE(?, email),
          name = COALESCE(?, name),
          member_id = COALESCE(?, member_id),
          role = ?,
          role_label = ?,
          department = COALESCE(?, department),
          workspace_name = COALESCE(?, workspace_name)
      WHERE id = ?
    `).run(
      phone,
      email,
      name,
      memberId,
      role,
      roleLabel,
      department,
      workspaceName,
      existingInvite.id,
    );
  } else {
    const id = `invite_${crypto.randomBytes(6).toString('hex')}`;
    db.prepare(`
      INSERT INTO account_invites (
        id, email, phone, name, member_id, role, role_label, department,
        workspace_name, created_at, claimed_by_user_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
    `).run(
      id,
      email,
      phone,
      name,
      memberId,
      role,
      roleLabel,
      department ?? 'AI 项目组',
      workspaceName ?? 'FDE 核心交付工作区',
      now,
    );
  }

  return listAdminAccounts();
}

/** 旧导出名保留为别名，实际按手机号预登记 */
export const preRegisterEmail = preRegisterPhone;

/**
 * 管理员为已有账号补录或修改登录手机号。
 * 既支持用户账号，也支持尚未注册的预登记邀请。
 */
export function updateAccountPhone(accountId: string, rawPhone: string): AdminAccountItem[] {
  const phone = normalizeRequiredPhone(rawPhone);
  const db = getDb();

  const user = db
    .prepare('SELECT id FROM users WHERE id = ?')
    .get(accountId) as { id: string } | undefined;
  const invite = user
    ? undefined
    : (db
        .prepare('SELECT id FROM account_invites WHERE id = ?')
        .get(accountId) as { id: string } | undefined);
  if (!user && !invite) {
    throw new Error('USER_NOT_FOUND');
  }

  const phoneOwner = db
    .prepare('SELECT id FROM users WHERE phone = ?')
    .get(phone) as { id: string } | undefined;
  if (phoneOwner && phoneOwner.id !== user?.id) {
    throw new Error('PHONE_EXISTS');
  }
  const inviteOwner = db
    .prepare('SELECT id FROM account_invites WHERE phone = ? AND claimed_by_user_id IS NULL')
    .get(phone) as { id: string } | undefined;
  if (inviteOwner && inviteOwner.id !== invite?.id) {
    throw new Error('PHONE_EXISTS');
  }

  if (user) {
    db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(phone, user.id);
  } else if (invite) {
    db.prepare('UPDATE account_invites SET phone = ? WHERE id = ?').run(phone, invite.id);
  }

  return listAdminAccounts();
}

export function reviewAccount(
  userId: string,
  action: 'approve' | 'reject' | 'disable' | 'restore',
): AdminAccountItem[] {
  const db = getDb();
  const userRow = db
    .prepare('SELECT id FROM users WHERE id = ?')
    .get(userId) as { id: string } | undefined;
  if (!userRow) {
    throw new Error('USER_NOT_FOUND');
  }

  const nextStatus: AccountStatus =
    action === 'approve'
      ? 'active'
      : action === 'reject'
        ? 'rejected'
        : action === 'disable'
          ? 'disabled'
          : 'active';

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(nextStatus, userId);
    if (nextStatus === 'disabled') {
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return listAdminAccounts();
}

function sessionCookieAttributes(req: NextRequest, maxAge = SESSION_TTL_DAYS * 24 * 60 * 60): string[] {
  const isHttps = req.nextUrl.protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
  return buildSessionCookieAttributes(resolveCookieSecure(process.env.FDE_COOKIE_SECURE ?? 'auto', isHttps), maxAge);
}

export function attachSessionCookie(res: NextResponse, token: string, req: NextRequest): void {
  res.headers.append('Set-Cookie', [`${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`, ...sessionCookieAttributes(req)].join('; '));
}

export function clearSessionCookie(res: NextResponse, req: NextRequest): void {
  res.headers.append('Set-Cookie', [`${SESSION_COOKIE_NAME}=`, ...sessionCookieAttributes(req, 0)].join('; '));
}
