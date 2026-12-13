import type { Dispatch, SetStateAction } from 'react';
import type {
  AuthUser,
  NotificationCategory,
  ProjectIssue,
  SelectedEntity,
  UserSettings,
  WorkbenchView,
} from '@/src/types/fde';
import type { NewIssuePayload } from '@/src/components/IssueWorkbenchView';

export type IssueSyncStage = 'pushed_branch' | 'pr_opened' | 'merged';

export interface PushNotificationPayload {
  title: string;
  description: string;
  category: NotificationCategory;
  targetView: WorkbenchView;
  targetEntity?: SelectedEntity;
}

export interface IssueHandlerDeps {
  issues: ProjectIssue[];
  userSettings: UserSettings;
  getCurrentUser: () => AuthUser | null;
  setIssues: Dispatch<SetStateAction<ProjectIssue[]>>;
  notify: (text: string) => void;
  pushNotification: (payload: PushNotificationPayload) => void;
}

export function createIssueHandlers(deps: IssueHandlerDeps) {
  const { issues, userSettings, getCurrentUser, setIssues, notify, pushNotification } = deps;
  const now = () => new Date().toISOString().slice(0, 16).replace('T', ' ');

  const addIssue = (payload: NewIssuePayload): ProjectIssue => {
    const createdAt = now();
    const nextIndex = issues.length + 1;
    const code = `ISS-2026-${String(nextIndex).padStart(2, '0')}`;
    const created: ProjectIssue = {
      id: `issue-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      code,
      kind: payload.kind,
      title: payload.title,
      description: payload.description,
      targetModule: payload.targetModule,
      targetFilePath: payload.targetFilePath,
      repoUrl:
        payload.repoUrl?.trim() ||
        userSettings.defaultRepoUrl?.trim() ||
        'https://github.com/huasheng718/FDE-ds.git',
      targetBranch: payload.targetBranch,
      featureBranch: payload.featureBranch,
      proposedChange: payload.proposedChange,
      repoSyncStatus: 'local_draft',
      status: 'open',
      priority: payload.priority,
      authorName: getCurrentUser()?.name ?? '楚客',
      authorMemberId: getCurrentUser()?.memberId,
      createdAt,
      updatedAt: createdAt,
      comments: [],
    };
    setIssues((prev) => [created, ...prev]);
    notify(`已创建 Issue ${code}，可从右侧面板同步到 GitHub`);
    pushNotification({
      title: `新增项目 Issue：${code}`,
      description: created.title,
      category: 'issue',
      targetView: 'issue',
    });
    return created;
  };

  const updateIssue = (issueId: string, patch: Partial<ProjectIssue>): void => {
    setIssues((prev) => prev.map((item) => (item.id === issueId ? { ...item, ...patch } : item)));
  };

  const deleteIssue = (issueId: string): void => {
    setIssues((prev) => prev.filter((item) => item.id !== issueId));
    notify('已移除该 Issue 记录');
  };

  const addComment = (issueId: string, body: string): void => {
    const createdAt = now();
    setIssues((prev) =>
      prev.map((item) =>
        item.id === issueId
          ? {
              ...item,
              updatedAt: createdAt,
              comments: [
                ...item.comments,
                { id: `ic-${Date.now()}`, authorName: getCurrentUser()?.name ?? '楚客', createdAt, body },
              ],
            }
          : item,
      ),
    );
  };

  const syncIssue = async (issueId: string, targetStage: IssueSyncStage): Promise<void> => {
    const issue = issues.find((item) => item.id === issueId);
    if (!issue) return;
    if (targetStage === 'merged') {
      notify('请在 PR 页面完成合并；真实 GitHub 合并 API 已提供');
      return;
    }
    try {
      const response = await fetch('/api/repositories/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({
          issueId: issue.id,
          repoUrl: issue.repoUrl,
          featureBranch: issue.featureBranch,
          targetBranch: issue.targetBranch,
          filePath: issue.targetFilePath || 'CHANGELOG.md',
          patch: issue.proposedChange || `Update for ${issue.code}`,
          title: issue.title,
          description: issue.description,
        }),
      });
      const data = (await response.json()) as { error?: string; commit?: { sha?: string }; pullRequest?: { number?: number } };
      if (!response.ok) throw new Error(data.error || 'GitHub 同步失败');
      setIssues((prev) =>
        prev.map((item) =>
          item.id === issueId
            ? {
                ...item,
                commitSha: data.commit?.sha,
                prNumber: data.pullRequest?.number,
                repoSyncStatus: 'pr_opened',
                status: 'pr_submitted',
                updatedAt: now(),
              }
            : item,
        ),
      );
      notify(`${issue.code} 已同步到 GitHub`);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'GitHub 同步失败');
    }
  };

  return { addIssue, updateIssue, deleteIssue, addComment, syncIssue };
}
