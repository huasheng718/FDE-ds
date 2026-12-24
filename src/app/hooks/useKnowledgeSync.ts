import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../utils/apiClient';
import type { WorkspaceCollections } from '../../server/db';

export interface KnowledgeSyncState {
  last_run_at: string | null;
  last_status: string | null;
  last_error: string | null;
  file_count: number;
  ref: string | null;
}

export interface KnowledgeSyncHandle {
  syncState: KnowledgeSyncState | null;
  configured: boolean;
  repository: string;
  busy: boolean;
  trigger: () => Promise<void>;
  createDoc: (payload: {
    layerId: string;
    title: string;
    summary: string;
    authorMemberId: string;
  }) => Promise<{ ok: boolean; message: string; path?: string; url?: string }>;
  canEdit: boolean;
}

export function useKnowledgeSync(options: {
  authenticated: boolean;
  canEdit: boolean;
  onRefreshWorkspace: (workspace: WorkspaceCollections) => void;
  onMessage: (text: string) => void;
}): KnowledgeSyncHandle {
  const { authenticated, canEdit, onRefreshWorkspace, onMessage } = options;
  const [syncState, setSyncState] = useState<KnowledgeSyncState | null>(null);
  const [configured, setConfigured] = useState(false);
  const [repository, setRepository] = useState('ai/fde-agent');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    void apiClient
      .getKnowledgeSyncState()
      .then((res) => {
        if (!active) return;
        setSyncState(res.state);
        setConfigured(res.configured);
        setRepository(res.repository);
      })
      .catch(() => {
        // 同步状态属于可选元数据，失败不影响知识浏览。
      });
    return () => {
      active = false;
    };
  }, [authenticated]);

  const refreshWorkspace = useCallback(async () => {
    const ws = await apiClient.getWorkspace();
    onRefreshWorkspace(ws.workspace);
  }, [onRefreshWorkspace]);

  const trigger = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await apiClient.syncKnowledge();
      setSyncState(res.state);
      onMessage(res.result?.message ?? '知识库同步完成');
      await refreshWorkspace();
    } catch (err) {
      onMessage(err instanceof Error ? err.message : '知识库同步失败');
    } finally {
      setBusy(false);
    }
  }, [busy, onMessage, refreshWorkspace]);

  const createDoc = useCallback(
    async (payload: { layerId: string; title: string; summary: string; authorMemberId: string }) => {
      if (busy) return { ok: false, message: '正在进行知识库操作，请稍候' };
      setBusy(true);
      try {
        const res = await apiClient.createKnowledgeDoc(payload);
        if (res.workspace) onRefreshWorkspace(res.workspace);
        else await refreshWorkspace();
        onMessage(res.message ?? '已写入 fde-agent 仓库');
        return { ok: res.ok, message: res.message, path: res.path, url: res.url };
      } catch (err) {
        const message = err instanceof Error ? err.message : '写入知识文档失败';
        onMessage(message);
        return { ok: false, message };
      } finally {
        setBusy(false);
      }
    },
    [busy, onMessage, onRefreshWorkspace, refreshWorkspace],
  );

  return { syncState, configured, repository, busy, trigger, createDoc, canEdit };
}
