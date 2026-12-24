import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { SyncStateRow } from '../server/dingtalk/dailyReportSync';

export interface DingTalkSyncHandle {
  syncState: SyncStateRow | null;
  syncBusy: boolean;
  trigger: () => Promise<void>;
  canTrigger?: boolean;
}

interface DingTalkSyncControlsProps {
  sync?: DingTalkSyncHandle;
}

/** Sync trigger + last-run status for the daily reports view (Fengyi / DingTalk). */
export function DingTalkSyncControls({ sync }: DingTalkSyncControlsProps) {
  if (!sync) return null;
  const { syncState, syncBusy, trigger, canTrigger } = sync;
  return (
    <>
      <button
        type="button"
        onClick={() => void trigger()}
        disabled={syncBusy || !canTrigger}
        title={
          canTrigger
            ? '立即从钉钉群「FDE产品工程师」同步今日成员日报，并按需临时登记新成员'
            : '仅负责人或管理员可触发钉钉日报同步'
        }
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-primary bg-background-primary-default border border-border-button-hover hover:bg-background-secondary-default rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>{syncBusy ? '同步中…' : '同步钉钉日报'}</span>
      </button>
      {syncState?.last_run_at && (
        <div
          className="w-full text-[11px] text-text-tertiary flex flex-wrap items-center gap-2"
          data-testid="dingtalk-sync-status"
        >
          <span>蜂一钉钉同步：每日 09:00</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            {syncState.last_run_at.slice(0, 16).replace('T', ' ')} ·{' '}
            {syncState.last_status === 'failed' ? '失败' : '成功'} · 归集 {syncState.imported_count} 份 · 新增成员{' '}
            {syncState.new_member_count} 人
          </span>
          {syncState.last_status === 'failed' && syncState.last_error && (
            <span className="text-text-error-primary">{syncState.last_error}</span>
          )}
        </div>
      )}
    </>
  );
}
