import type { AuthUser, UserRole, UserSettings } from '../types/fde';
import type { WorkspaceCollections } from '../server/db';

let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export interface DirectoryAccountItem {
  name: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  department: string;
}

export interface SessionResponse {
  authenticated: boolean;
  needsBootstrap: boolean;
  directory?: DirectoryAccountItem[];
  user?: AuthUser;
  settings?: UserSettings;
}

export interface ActiveSessionRecord {
  id: string;
  deviceLabel: string;
  createdAt: string;
  lastActiveAt: string;
  current: boolean;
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
    email: string;
    name?: string;
    password: string;
  }): Promise<{ user: AuthUser; settings: UserSettings; token: string }> {
    const res = await apiFetch<{ user: AuthUser; settings: UserSettings; token: string }>(
      '/api/auth/bootstrap',
      { method: 'POST', body: JSON.stringify(payload) },
    );
    setAuthToken(res.token);
    return res;
  },

  async login(payload: {
    email: string;
    password: string;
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
    email: string;
    password: string;
    department: string;
    role: 'member' | 'bp_viewer';
    workspaceName: string;
  }): Promise<{ user: AuthUser; settings: UserSettings; token: string }> {
    const res = await apiFetch<{ user: AuthUser; settings: UserSettings; token: string }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
    );
    setAuthToken(res.token);
    return res;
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

  resetWorkspace(): Promise<{ ok: boolean; workspace: WorkspaceCollections }> {
    return apiFetch('/api/workspace/reset', {
      method: 'POST',
    });
  },

  updateProfile(patch: Record<string, unknown>): Promise<{ user: AuthUser }> {
    return apiFetch<{ user: AuthUser }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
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
