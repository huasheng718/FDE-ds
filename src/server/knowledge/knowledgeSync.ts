import type { DatabaseSync } from 'node:sqlite';
import type { KnowledgeTowerItem, KnowledgeTowerLayer } from '../../types/fde';
import { writeKnowledgeLayers } from '../database/writeOperations';
import {
  buildKnowledgeMarkdown,
  directoryForLayer,
  isKnowledgeMarkdownPath,
  layerForPath,
  repositoryFileUrl,
  safeRepositoryPath,
  sanitizeDocFileName,
} from './repository';
import { parseKnowledgeMarkdown } from './markdown';
import {
  decodeGitLabFileContent,
  GitLabKnowledgeClient,
  isGitLabKnowledgeConfigured,
  type GitLabRepositoryClient,
  type GitLabTreeEntry,
} from './gitlabClient';

export interface KnowledgeSyncState {
  last_run_at: string | null;
  last_status: 'success' | 'failed' | 'skipped' | null;
  last_error: string | null;
  file_count: number;
  ref: string | null;
  commit_id: string | null;
}

export interface KnowledgeSyncResult {
  status: 'success' | 'failed' | 'skipped';
  message: string;
  fileCount: number;
  layerCounts: Record<string, number>;
  ref: string;
  error?: string;
}

const STATE_META_KEY = 'knowledge_sync_state';
const DEFAULT_REF = 'main';
const FETCH_CONCURRENCY = 4;
const MAX_SUMMARY_LENGTH = 140;

export function getKnowledgeSyncState(db: DatabaseSync): KnowledgeSyncState | null {
  const row = db.prepare('SELECT value FROM app_meta WHERE key = ?').get(STATE_META_KEY) as
    | { value: string }
    | undefined;
  if (!row?.value) return null;
  try {
    const parsed = JSON.parse(row.value) as Partial<KnowledgeSyncState>;
    return {
      last_run_at: parsed.last_run_at ?? null,
      last_status: parsed.last_status ?? null,
      last_error: parsed.last_error ?? null,
      file_count: Number(parsed.file_count ?? 0),
      ref: parsed.ref ?? null,
      commit_id: parsed.commit_id ?? null,
    };
  } catch {
    return null;
  }
}

export function saveKnowledgeSyncState(db: DatabaseSync, state: KnowledgeSyncState): void {
  db.prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)').run(
    STATE_META_KEY,
    JSON.stringify(state),
  );
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const run = async () => {
    for (;;) {
      const index = cursor;
      cursor += 1;
      if (index >= items.length) return;
      results[index] = await worker(items[index], index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => run()));
  return results;
}

export interface GitLabSyncOptions {
  ref?: string;
  client?: GitLabRepositoryClient;
  maxFiles?: number;
  /** Called for each layer's items before writing; allows tests to inject determinism. */
  now?: Date;
}

function truncate(text: string, max: number): string {
  const compact = text.replace(/\s+/g, ' ').trim();
  return compact.length > max ? `${compact.slice(0, max)}…` : compact;
}

/**
 * 从 fde-agent 仓库拉取知识文档，并更新 SQLite 中 knowledge_layers 的 items。
 * 仅替换与仓库对应的层；失败不修改数据库内容。
 */
export async function syncKnowledgeFromGitLab(
  db: DatabaseSync,
  options: GitLabSyncOptions = {},
): Promise<KnowledgeSyncResult> {
  const ref = options.ref ?? process.env.GITLAB_KNOWLEDGE_REF?.trim() ?? DEFAULT_REF;
  const now = options.now ?? new Date();
  const client = options.client ?? new GitLabKnowledgeClient();

  if (!options.client && !isGitLabKnowledgeConfigured()) {
    const result: KnowledgeSyncResult = {
      status: 'skipped',
      message: '未配置 GITLAB_TOKEN，跳过知识库同步',
      fileCount: 0,
      layerCounts: {},
      ref,
    };
    saveKnowledgeSyncState(db, {
      last_run_at: now.toISOString(),
      last_status: 'skipped',
      last_error: null,
      file_count: 0,
      ref,
      commit_id: null,
    });
    return result;
  }

  let tree: GitLabTreeEntry[];
  try {
    tree = await client.listTree(ref);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const result: KnowledgeSyncResult = {
      status: 'failed',
      message: `读取 fde-agent 仓库目录失败：${message}`,
      fileCount: 0,
      layerCounts: {},
      ref,
      error: message,
    };
    saveKnowledgeSyncState(db, {
      last_run_at: now.toISOString(),
      last_status: 'failed',
      last_error: message,
      file_count: 0,
      ref,
      commit_id: null,
    });
    return result;
  }

  const markdownPaths = tree
    .filter((entry) => entry.type === 'blob' && isKnowledgeMarkdownPath(entry.path))
    .map((entry) => entry.path)
    .sort();
  const selectedPaths = options.maxFiles ? markdownPaths.slice(0, options.maxFiles) : markdownPaths;

  // 先取成员账号映射，再读文件；每个文件同时拉取内容与最近提交作者。
  const memberRows = db
    .prepare('SELECT id, name, gitlab_username FROM members ORDER BY sort_order')
    .all() as Array<{ id: string; name: string; gitlab_username: string | null }>;
  const memberByGitlabUsername = new Map<string, string>();
  for (const row of memberRows) {
    if (row.gitlab_username?.trim()) memberByGitlabUsername.set(row.gitlab_username.trim().toLowerCase(), row.id);
  }

  const fetched: Array<{ path: string; content: string; authorName: string }> = [];
  try {
    const batches = chunk(selectedPaths, FETCH_CONCURRENCY);
    for (const batch of batches) {
      const results = await mapWithConcurrency(batch, FETCH_CONCURRENCY, async (repoPath) => {
        const file = await client.getFile(repoPath, ref);
        let authorName = '';
        if (typeof client.getFileLastCommit === 'function') {
          const commit = await client.getFileLastCommit(repoPath, ref).catch(() => null);
          authorName = commit?.authorName?.trim() ?? '';
        }
        return { path: repoPath, content: decodeGitLabFileContent(file), authorName };
      });
      fetched.push(...results);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const result: KnowledgeSyncResult = {
      status: 'failed',
      message: `读取 fde-agent 文档失败：${message}`,
      fileCount: 0,
      layerCounts: {},
      ref,
      error: message,
    };
    saveKnowledgeSyncState(db, {
      last_run_at: now.toISOString(),
      last_status: 'failed',
      last_error: message,
      file_count: 0,
      ref,
      commit_id: null,
    });
    return result;
  }

  // 读取现有层元数据（颜色、楼层、名称）与成员映射。
  const existingRows = db.prepare('SELECT * FROM knowledge_layers ORDER BY floor_number DESC').all() as Array<
    Record<string, unknown>
  >;
  const existingById = new Map<string, KnowledgeTowerLayer>();
  for (const row of existingRows) {
    existingById.set(String(row.id), {
      id: row.id as KnowledgeTowerLayer['id'],
      floorNumber: Number(row.floor_number),
      name: String(row.name),
      subtitle: String(row.subtitle),
      accentColor: String(row.accent_color),
      topColor: String(row.top_color),
      southColor: String(row.south_color),
      eastColor: String(row.east_color),
      accessFrequency: Number(row.access_frequency),
      minTargetItems: Number(row.min_target_items),
      items: JSON.parse(String(row.items_json ?? '[]')),
    });
  }

  // 把文件分配到对应层。
  const itemsByLayer = new Map<string, KnowledgeTowerItem[]>();
  const layerCounts: Record<string, number> = {};
  for (const entry of fetched) {
    const layerId = layerForPath(entry.path);
    if (!layerId) continue;
    const parsed = parseKnowledgeMarkdown(entry.path, entry.content);
    // 贡献人取仓库提交作者（GitLab username / commit author），再经成员管理的
    // gitlab_username 映射为成员；未映射时保留 GitLab 账号，避免误显示为其他成员。
    const commitAuthor = entry.authorName?.trim() ?? '';
    const mappedMember = commitAuthor ? memberByGitlabUsername.get(commitAuthor.toLowerCase()) : undefined;
    const authorId = mappedMember ?? (commitAuthor ? `gitlab:${commitAuthor}` : '');
    const fileName = entry.path.split('/').pop() ?? entry.path;
    const title = fileName === 'README.md' && parsed.title ? parsed.title : parsed.title || fileName.replace(/\.md$/, '');
    const item: KnowledgeTowerItem = {
      id: `kt-gl-${hashPath(entry.path)}`,
      title,
      authorMemberId: authorId,
      updatedAt: formatUpdatedAt(parsed.updated, now),
      summary: truncate(parsed.summary || `${layerId} 知识文档：${title}`, MAX_SUMMARY_LENGTH),
      path: entry.path,
      url: repositoryFileUrl(
        process.env.GITLAB_BASE_URL?.replace(/\/+$/, '') || 'https://git.dahuangf.com',
        process.env.GITLAB_KNOWLEDGE_PROJECT || 'ai/fde-agent',
        ref,
        entry.path,
      ),
      source: 'fde-agent',
    } as KnowledgeTowerItem;
    const bucket = itemsByLayer.get(layerId) ?? [];
    bucket.push(item);
    itemsByLayer.set(layerId, bucket);
  }

  // 仅更新有数据/有映射的层，保留原有层元数据。
  const nextLayers: KnowledgeTowerLayer[] = existingRows
    .map((row) => existingById.get(String(row.id)))
    .filter((layer): layer is KnowledgeTowerLayer => Boolean(layer))
    .map((layer) => {
      const items = itemsByLayer.get(layer.id);
      if (!items) return layer;
      return { ...layer, items };
    })
    .sort((a, b) => b.floorNumber - a.floorNumber);

  for (const layer of nextLayers) {
    if (itemsByLayer.has(layer.id)) layerCounts[layer.id] = itemsByLayer.get(layer.id)!.length;
  }

  try {
    db.exec('BEGIN IMMEDIATE');
    try {
      writeKnowledgeLayers(db, nextLayers);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const result: KnowledgeSyncResult = {
      status: 'failed',
      message: `写入知识库失败：${message}`,
      fileCount: 0,
      layerCounts: {},
      ref,
      error: message,
    };
    saveKnowledgeSyncState(db, {
      last_run_at: now.toISOString(),
      last_status: 'failed',
      last_error: message,
      file_count: 0,
      ref,
      commit_id: null,
    });
    return result;
  }

  const result: KnowledgeSyncResult = {
    status: 'success',
    message: `已从 fde-agent 同步 ${fetched.length} 份知识文档`,
    fileCount: fetched.length,
    layerCounts,
    ref,
  };
  saveKnowledgeSyncState(db, {
    last_run_at: now.toISOString(),
    last_status: 'success',
    last_error: null,
    file_count: fetched.length,
    ref,
    commit_id: null,
  });
  return result;
}

function hashPath(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16);
}

function formatUpdatedAt(raw: string | null, now: Date): string {
  const source = raw?.trim() || now.toISOString().slice(0, 10);
  const match = source.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) return `${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
  return source.slice(0, 10);
}

export interface CreateKnowledgeDocInput {
  layerId: string;
  title: string;
  summary: string;
  authorName: string;
  level?: string;
  updated?: string;
}

export interface CreateKnowledgeDocResult {
  status: 'created' | 'failed';
  path?: string;
  url?: string;
  message: string;
  error?: string;
}

/** 在 fde-agent 仓库创建一份新的知识文档（GitLab API），并返回仓库内路径。 */
export async function createKnowledgeDocInGitLab(
  input: CreateKnowledgeDocInput,
  options: { client?: GitLabRepositoryClient; branch?: string; baseUrl?: string; project?: string; now?: Date } = {},
): Promise<CreateKnowledgeDocResult> {
  const directory = directoryForLayer(input.layerId as never);
  if (!directory) {
    return { status: 'failed', message: '未知的知识目录', error: 'INVALID_LAYER' };
  }
  const safeTitle = sanitizeDocFileName(input.title);
  if (!safeTitle.fileName) {
    return { status: 'failed', message: '文档标题不能为空', error: 'EMPTY_TITLE' };
  }
  const repoPath = safeRepositoryPath(`${directory.directory}/${safeTitle.fileName}.md`);
  const now = options.now ?? new Date();
  const frontmatter = {
    level: input.level?.trim() || 'L2 公司内',
    owner: input.authorName.trim() || '@TODO-OWNER',
    updated: input.updated?.trim() || now.toISOString().slice(0, 10),
  };
  const markdown = buildKnowledgeMarkdown({
    title: safeTitle.title,
    summary: input.summary.trim() || `归档至「${directory.category} / ${directory.directory.split('/').pop()}」目录`,
    frontmatter,
  });

  if (!options.client && !isGitLabKnowledgeConfigured()) {
    return {
      status: 'failed',
      message: '未配置 GITLAB_TOKEN，无法写回 fde-agent 仓库',
      error: 'GITLAB_NOT_CONFIGURED',
    };
  }
  const client = options.client ?? new GitLabKnowledgeClient();
  const branch = options.branch ?? process.env.GITLAB_KNOWLEDGE_WRITE_BRANCH?.trim() ?? 'main';
  try {
    // 若文件已存在则追加时间戳，避免覆盖。
    let targetPath = repoPath;
    try {
      await client.getFile(repoPath, branch);
      const suffix = now.toISOString().replace(/[-:T]/g, '').slice(0, 14);
      targetPath = safeRepositoryPath(`${directory.directory}/${safeTitle.fileName}-${suffix}.md`);
    } catch {
      // 文件不存在，正常创建。
    }
    await client.createFile({
      path: targetPath,
      branch,
      content: markdown,
      commitMessage: `知识库：新增 ${safeTitle.title}`,
    });
    const baseUrl = options.baseUrl ?? (process.env.GITLAB_BASE_URL?.replace(/\/+$/, '') || 'https://git.dahuangf.com');
    const project = options.project ?? process.env.GITLAB_KNOWLEDGE_PROJECT ?? 'ai/fde-agent';
    return {
      status: 'created',
      path: targetPath,
      url: repositoryFileUrl(baseUrl, project, branch, targetPath),
      message: `已写入 fde-agent 仓库：${targetPath}`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      status: 'failed',
      message: `写入 fde-agent 仓库失败：${message}`,
      error: message,
    };
  }
}
