import { describe, expect, it } from 'vitest';
import { createIssueHandlers } from '@/src/app/handlers/issues';
import type { ProjectIssue, UserSettings } from '@/src/types/fde';

function setup(initial: ProjectIssue[] = []) {
  let issues = initial;
  const notifications: string[] = [];
  const handlers = createIssueHandlers({
    get issues() { return issues; },
    userSettings: { defaultRepoUrl: 'https://github.com/acme/repo.git' } as UserSettings,
    getCurrentUser: () => ({ name: '测试员', memberId: 'fde-test' } as never),
    setIssues: (updater) => {
      issues = typeof updater === 'function' ? (updater as (prev: ProjectIssue[]) => ProjectIssue[])(issues) : updater;
    },
    notify: (text) => notifications.push(text),
    pushNotification: () => undefined,
  });
  return { handlers, getIssues: () => issues, notifications };
}

describe('issue handlers', () => {
  it('creates a draft issue with repo fallback', () => {
    const { handlers, getIssues } = setup();
    const created = handlers.addIssue({ kind: 'optimization', title: '测试', description: '描述', targetModule: '全局', targetBranch: 'main', featureBranch: 'feat/x', priority: 'P1' });
    expect(created.repoUrl).toBe('https://github.com/acme/repo.git');
    expect(created.repoSyncStatus).toBe('local_draft');
    expect(getIssues()).toHaveLength(1);
  });

  it('updates and deletes issues', () => {
    const { handlers, getIssues } = setup();
    const created = handlers.addIssue({ kind: 'optimization', title: 't', description: 'd', targetModule: 'm', targetBranch: 'main', featureBranch: 'f', priority: 'P2' });
    handlers.updateIssue(created.id, { status: 'reviewing' });
    expect(getIssues()[0].status).toBe('reviewing');
    handlers.deleteIssue(created.id);
    expect(getIssues()).toHaveLength(0);
  });

  it('appends comments', () => {
    const { handlers, getIssues } = setup();
    const created = handlers.addIssue({ kind: 'optimization', title: 't', description: 'd', targetModule: 'm', targetBranch: 'main', featureBranch: 'f', priority: 'P2' });
    handlers.addComment(created.id, '跟进');
    expect(getIssues()[0].comments[0].body).toBe('跟进');
  });
});
