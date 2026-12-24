import type {
  AccountStatus,
  AdminAccountItem,
  AuthUser,
  UserRole,
  UserSettings,
} from '../types/fde';
import type { SyncStateRow as DingTalkSyncState } from '../server/dingtalk/dailyReportSync';
import type { WorkspaceCollections } from '../server/db';

let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export interface SessionResponse {
  authenticated: boolean;
  needsBootstrap: boolean;
  user?: AuthUser;
  settings?: UserSettings;
}

export interface LoginCaptcha {
  id: string;
  image: string;
  expiresInSeconds: number;
}

export interface ActiveSessionRecord {
  id: string;
  deviceLabel: string;
  createdAt: string;
  lastActiveAt: string;
  current: boolean;
}

export type AccountReviewAction = 'approve' | 'reject' | 'disable' | 'restore';

export interface RegisterResponse {
  pending?: boolean;
  status?: AccountStatus;
  message?: string;
  user?: AuthUser;
  settings?: UserSettings;
  token?: string;
}

export interface PreRegisterAccountPayload {
  phone: string;
  email?: string;
  name?: string;
  memberId?: string;
  role?: 'member' | 'bp_viewer';
  department?: string;
  rejectExistingInvite?: boolean;
}

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  const res = await fetch(url, {
    ...init,
    headers,
    credentials: 'same-origin',
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}

export const apiClient = {
  getSession(): Promise<SessionResponse> {
    return apiFetch<SessionResponse>('/api/auth/session');
  },

  async bootstrapAdmin(payload: {
    phone: string;
    name?: string;
    email?: string;
    password: string;
  }): Promise<{ user: AuthUser; settings: UserSettings; token: string }> {
    const res = await apiFetch<{ user: AuthUser; settings: UserSettings; token: string }>(
      '/api/auth/bootstrap',
      { method: 'POST', body: JSON.stringify(payload) },
    );
    setAuthToken(res.token);
    return res;
  },

  getLoginCaptcha(): Promise<LoginCaptcha> {
    return apiFetch<LoginCaptcha>('/api/auth/captcha');
  },

  async login(payload: {
    phone: string;
    password: string;
    captchaId: string;
    captchaCode: string;
  }): Promise<{ user: AuthUser; settings: UserSettings; token: string }> {
    const res = await apiFetch<{ user: AuthUser; settings: UserSettings; token: string }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
    );
    setAuthToken(res.token);
    return res;
  },

  async register(payload: {
    name: string;
    phone: string;
    email?: string;
    password: string;
    department: string;
    role: 'member' | 'bp_viewer';
    workspaceName: string;
  }): Promise<RegisterResponse> {
    const res = await apiFetch<RegisterResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    // 未登记手机号仅提交注册申请，不创建登录会话；预登记手机号会自动激活并返回 token
    if (res.token) {
      setAuthToken(res.token);
    }
    return res;
  },

  listAdminAccounts(): Promise<{ accounts: AdminAccountItem[] }> {
    return apiFetch<{ accounts: AdminAccountItem[] }>('/api/auth/accounts');
  },

  preRegisterAccount(
    payload: PreRegisterAccountPayload,
  ): Promise<{ accounts: AdminAccountItem[] }> {
    return apiFetch<{ accounts: AdminAccountItem[] }>('/api/auth/accounts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  reviewAccount(
    accountId: string,
    action: AccountReviewAction,
  ): Promise<{ accounts: AdminAccountItem[] }> {
    return apiFetch<{ accounts: AdminAccountItem[] }>(
      `/api/auth/accounts/${encodeURIComponent(accountId)}`,
      { method: 'PATCH', body: JSON.stringify({ action }) },
    );
  },

  /** 管理员为已有账号补录或修改登录手机号 */
  updateAccountPhone(
    accountId: string,
    phone: string,
  ): Promise<{ accounts: AdminAccountItem[] }> {
    return apiFetch<{ accounts: AdminAccountItem[] }>(
      `/api/auth/accounts/${encodeURIComponent(accountId)}`,
      { method: 'PATCH', body: JSON.stringify({ phone }) },
    );
  },

  async logout(): Promise<void> {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
    }
  },

  listSessions(): Promise<{ sessions: ActiveSessionRecord[] }> {
    return apiFetch<{ sessions: ActiveSessionRecord[] }>('/api/auth/sessions');
  },

  revokeSession(sessionId: string): Promise<{ sessions: ActiveSessionRecord[] }> {
    return apiFetch<{ sessions: ActiveSessionRecord[] }>(
      `/api/auth/sessions/${encodeURIComponent(sessionId)}`,
      { method: 'DELETE' },
    );
  },

  revokeOtherSessions(): Promise<{ sessions: ActiveSessionRecord[] }> {
    return apiFetch<{ sessions: ActiveSessionRecord[] }>('/api/auth/sessions', {
      method: 'DELETE',
    });
  },

  changePassword(payload: {
    oldPassword: string;
    newPassword: string;
  }): Promise<{ ok: boolean }> {
    return apiFetch<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getWorkspace(): Promise<{
    user: AuthUser;
    settings: UserSettings;
    workspace: WorkspaceCollections;
  }> {
    return apiFetch('/api/workspace');
  },

  commitWorkspace(collections: Partial<WorkspaceCollections>): Promise<{ ok: boolean }> {
    return apiFetch('/api/workspace/commit', {
      method: 'POST',
      body: JSON.stringify({ collections }),
    });
  },

  getDingTalkSyncState(): Promise<{ state: DingTalkSyncState | null }> {
    return apiFetch('/api/dingtalk/daily-report-sync');
  },

  triggerDingTalkSync(): Promise<{ state: DingTalkSyncState | null; result?: { status: string; message: string } }> {
    return apiFetch('/api/dingtalk/daily-report-sync', { method: 'POST' });
  },

  getKnowledgeSyncState(): Promise<{ state: { last_run_at: string | null; last_status: string | null; last_error: string | null; file_count: number; ref: string | null } | null; configured: boolean; repository: string }> {
    return apiFetch('/api/knowledge/sync');
  },

  syncKnowledge(): Promise<{ state: { last_run_at: string | null; last_status: string | null; last_error: string | null; file_count: number; ref: string | null } | null; result: { status: string; message: string; fileCount: number } }> {
    return apiFetch('/api/knowledge/sync', { method: 'POST' });
  },

  createKnowledgeDoc(payload: { layerId: string; title: string; summary: string; authorMemberId: string }): Promise<{ ok: boolean; path?: string; url?: string; message: string; workspace?: WorkspaceCollections }> {
    return apiFetch('/api/knowledge', { method: 'POST', body: JSON.stringify(payload) });
  },

  updateMemberGitlabUsername(memberId: string, gitlabUsername: string): Promise<{ ok: boolean; memberId: string; gitlabUsername: string | null }> {
    return apiFetch(`/api/members/${encodeURIComponent(memberId)}/gitlab`, { method: 'PATCH', body: JSON.stringify({ gitlabUsername }) });
  },


  updateProfile(patch: Record<string, unknown>): Promise<{ user: AuthUser }> {
    return apiFetch<{ user: AuthUser }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async summarizeRequirementTitle(text: string): Promise<{ title: string }> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15000);
    try {
      return await apiFetch<{ title: string }>('/api/ai/requirement-title', {
        method: 'POST',
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });
    } finally {
      window.clearTimeout(timer);
    }
  },

  saveSettings(settings: UserSettings): Promise<{ settings: UserSettings }> {
    return apiFetch<{ settings: UserSettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },

  rotateMcpToken(): Promise<{ settings: UserSettings }> {
    return apiFetch<{ settings: UserSettings }>('/api/settings', {
      method: 'POST',
    });
  },
};
