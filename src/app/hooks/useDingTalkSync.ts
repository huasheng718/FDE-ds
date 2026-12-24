import { useCallback, useEffect, useState } from 'react';
import type { SyncStateRow as DingTalkSyncState } from '../../server/dingtalk/dailyReportSync';
import { apiClient } from '../../utils/apiClient';

export function useDingTalkSync(options: {
  onRefreshWorkspace: () => Promise<void>;
  onMessage: (text: string) => void;
}) {
  const { onRefreshWorkspace, onMessage } = options;
  const authenticated = true;
  const canTrigger = true;
  const [syncState, setSyncState] = useState<DingTalkSyncState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    void apiClient
      .getDingTalkSyncState()
      .then((res) => {
        if (active) setSyncState(res.state);
      })
      .catch(() => {
        // Sync status is optional metadata; keep the workspace usable.
      });
    return () => {
      active = false;
    };
  }, [authenticated]);

  const trigger = useCallback(async () => {
    if (busy || !canTrigger) return;
    setBusy(true);
    try {
      const res = await apiClient.triggerDingTalkSync();
      setSyncState(res.state);
      if (res.result) onMessage(res.result.message);
      await onRefreshWorkspace();
    } catch (err) {
      onMessage(err instanceof Error ? err.message : '钉钉日报同步失败');
    } finally {
      setBusy(false);
    }
  }, [busy, canTrigger, onMessage, onRefreshWorkspace]);

  return { syncState, syncBusy: busy, trigger, canTrigger };
}
