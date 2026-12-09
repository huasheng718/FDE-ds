import type { DatabaseSync } from 'node:sqlite';
import type { ProjectIssue } from '../../types/fde';

export function rowToIssue(row: Record<string, unknown>): ProjectIssue {
  return {
    id: String(row.id),
    code: String(row.code),
    kind: row.kind as ProjectIssue['kind'],
    title: String(row.title),
    description: String(row.description),
    targetModule: String(row.target_module),
    targetFilePath: row.target_file_path ? String(row.target_file_path) : undefined,
    repoUrl: String(row.repo_url),
    targetBranch: String(row.target_branch),
    featureBranch: String(row.feature_branch),
    proposedChange: row.proposed_change ? String(row.proposed_change) : undefined,
    commitSha: row.commit_sha ? String(row.commit_sha) : undefined,
    prNumber: row.pr_number !== null && row.pr_number !== undefined ? Number(row.pr_number) : undefined,
    repoSyncStatus: row.repo_sync_status as ProjectIssue['repoSyncStatus'],
    status: row.status as ProjectIssue['status'],
    priority: row.priority as ProjectIssue['priority'],
    authorName: String(row.author_name),
    authorMemberId: row.author_member_id ? String(row.author_member_id) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    comments: JSON.parse(String(row.comments_json)),
  };
}

export function listIssues(db: DatabaseSync): ProjectIssue[] {
  const rows = db.prepare('SELECT * FROM issues ORDER BY sort_order ASC').all() as Array<Record<string, unknown>>;
  return rows.map(rowToIssue);
}

export function writeIssues(db: DatabaseSync, items: ProjectIssue[]): void {
  db.prepare('DELETE FROM issues').run();
  const stmt = db.prepare(`
    INSERT INTO issues (
      id, code, kind, title, description, target_module, target_file_path,
      repo_url, target_branch, feature_branch, proposed_change, commit_sha,
      pr_number, repo_sync_status, status, priority, author_name,
      author_member_id, created_at, updated_at, comments_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((item, index) => {
    stmt.run(
      item.id,
      item.code,
      item.kind,
      item.title,
      item.description,
      item.targetModule,
      item.targetFilePath ?? null,
      item.repoUrl,
      item.targetBranch,
      item.featureBranch,
      item.proposedChange ?? null,
      item.commitSha ?? null,
      item.prNumber ?? null,
      item.repoSyncStatus,
      item.status,
      item.priority,
      item.authorName,
      item.authorMemberId ?? null,
      item.createdAt,
      item.updatedAt,
      JSON.stringify(item.comments ?? []),
      index,
    );
  });
}
