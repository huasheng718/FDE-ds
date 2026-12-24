import React, { useState } from 'react';

interface GitlabUsernameEditorProps {
  memberId: string;
  value: string;
  onSave: (memberId: string, username: string) => Promise<void>;
}

/** 成员管理 · GitLab 账号映射内联编辑。 */
export function GitlabUsernameEditor({ memberId, value, onSave }: GitlabUsernameEditorProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);

  if (!editing) {
    return (
      <button
        type="button"
        data-testid={`edit-gitlab-username-${memberId}`}
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
        className="px-1.5 py-0.5 text-[10px] font-medium text-accent-600 hover:bg-accent-50 rounded border border-border-button-default cursor-pointer"
      >
        {value ? '修改' : '设置映射'}
      </button>
    );
  }

  const save = async () => {
    setSaving(true);
    try {
      await onSave(memberId, draft.trim());
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <span className="inline-flex items-center gap-1">
      <input
        aria-label="GitLab 账号"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="GitLab 用户名，如 liuwenwu"
        onKeyDown={(e) => {
          if (e.key === 'Enter') void save();
          if (e.key === 'Escape') setEditing(false);
        }}
        className="w-32 px-1.5 py-0.5 text-[11px] bg-background-primary-default border border-border-button-default rounded-md focus:outline-none focus:border-accent-600"
      />
      <button
        type="button"
        disabled={saving}
        onClick={() => void save()}
        className="px-1.5 py-0.5 text-[10px] font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded disabled:opacity-50 cursor-pointer"
      >
        {saving ? '保存中…' : '保存'}
      </button>
      <button
        type="button"
        disabled={saving}
        onClick={() => setEditing(false)}
        className="px-1.5 py-0.5 text-[10px] font-medium text-text-secondary hover:bg-background-tertiary-default rounded cursor-pointer"
      >
        取消
      </button>
    </span>
  );
}

interface GitlabUsernameRowProps {
  memberId: string;
  username?: string;
  canEdit: boolean;
  onSave?: (memberId: string, username: string) => Promise<void>;
}

/** 成员档案卡上的 GitLab 账号映射行。 */
export function GitlabUsernameRow({ memberId, username, canEdit, onSave }: GitlabUsernameRowProps) {
  return (
    <div className="mt-2 text-[11px] text-text-secondary flex flex-wrap items-center gap-2">
      <span className="text-text-tertiary">GitLab 账号：</span>
      <span className="font-mono-tabular text-text-primary">{username || '未映射'}</span>
      {canEdit && onSave && (
        <GitlabUsernameEditor memberId={memberId} value={username ?? ''} onSave={onSave} />
      )}
    </div>
  );
}
