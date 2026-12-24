import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { KnowledgeSyncHandle } from '../app/hooks/useKnowledgeSync';

interface KnowledgeGitLabControlsProps {
  sync?: KnowledgeSyncHandle;
}

/** 知识页 · fde-agent 仓库同步按钮与状态条。 */
export function KnowledgeGitLabControls({ sync }: KnowledgeGitLabControlsProps) {
  if (!sync) return null;
  const { syncState, busy, configured, repository, trigger, canEdit } = sync;
  const statusLabel =
    syncState?.last_status === 'success'
      ? '已同步'
      : syncState?.last_status === 'failed'
      ? '同步失败'
      : syncState?.last_status === 'skipped'
      ? '未配置'
      : '尚未同步';
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="knowledge-repo-sync">
      <button
        type="button"
        onClick={() => void trigger()}
        disabled={busy || !canEdit || !configured}
        title={
          configured
            ? `从 GitLab 仓库 ${repository} 同步知识文档`
            : '未配置 GITLAB_TOKEN，无法同步 fde-agent 仓库'
        }
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-text-primary bg-background-primary-default border border-border-button-hover hover:bg-background-secondary-default rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>{busy ? '同步中…' : '同步 fde-agent'}</span>
      </button>
      <span className="text-[11px] text-text-tertiary font-mono-tabular whitespace-nowrap">
        {statusLabel}
        {syncState?.file_count ? ` · ${syncState.file_count} 份` : ''}
      </span>
      {syncState?.last_status === 'failed' && syncState.last_error && (
        <span className="text-[11px] text-text-error-primary truncate max-w-60">
          {syncState.last_error}
        </span>
      )}
    </div>
  );
}
