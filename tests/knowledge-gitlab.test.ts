import { afterEach, describe, expect, it, vi } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { initSchema } from '../src/server/database/schema';
import { writeKnowledgeLayers } from '../src/server/database/writeOperations';
import type { KnowledgeTowerLayer } from '../src/types/fde';
import {
  directoryForLayer,
  layerForPath,
  isKnowledgeMarkdownPath,
  sanitizeDocFileName,
  safeRepositoryPath,
  buildKnowledgeMarkdown,
  repositoryFileUrl,
} from '../src/server/knowledge/repository';
import { parseKnowledgeMarkdown } from '../src/server/knowledge/markdown';
import {
  syncKnowledgeFromGitLab,
  getKnowledgeSyncState,
  createKnowledgeDocInGitLab,
} from '../src/server/knowledge/knowledgeSync';
import type { GitLabRepositoryClient, GitLabTreeEntry } from '../src/server/knowledge/gitlabClient';

function makeLayer(id: KnowledgeTowerLayer['id'], floor: number, name: string): KnowledgeTowerLayer {
  return {
    id,
    floorNumber: floor,
    name,
    subtitle: name,
    accentColor: '#111111',
    topColor: '#222222',
    southColor: '#333333',
    eastColor: '#444444',
    accessFrequency: 10,
    minTargetItems: 2,
    items: [],
  };
}

function makeDb() {
  const db = new DatabaseSync(':memory:');
  initSchema(db);
  writeKnowledgeLayers(db, [
    makeLayer('norms', 1, '制度规范'),
    makeLayer('templates', 2, '方案模板'),
    makeLayer('tech-docs', 3, '技术资料'),
    makeLayer('cases', 4, '项目案例'),
    makeLayer('blogs', 5, '博客'),
    makeLayer('training', 6, '培训材料'),
    makeLayer('skills', 7, '技能'),
    makeLayer('tools', 8, '工具'),
    makeLayer('repos', 9, '代码仓'),
    makeLayer('ai-trends', 10, 'AI 行业动态'),
  ]);
  db.prepare(`INSERT INTO members (id, name, initials, team_group, role, specialty, mode, employment_status, mole_title, mole_variant, home_zone, knowledge_contributed, capacity_hours, grid_pos_json, zone_box_json, resource_mine_pos_json, resource_mine_name, primary_knowledge_layer_id, throughput_history_json, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    'fde-mingan', '明安', '明', 'AI 项目组', 'AI 助手', 'RAG', '远程联调', 'active', '蓝图学者鼹', 'scholar', 'z', 0, 40, '{}', '{}', '{}', 'm', 'tech-docs', '[]', 0,
  );
  return db;
}

const tree: GitLabTreeEntry[] = [
  { path: '业务/制度规范/README.md', type: 'blob', name: 'README.md' },
  { path: '工程资产/代码仓/README.md', type: 'blob', name: 'README.md' },
  { path: '工程资产/代码仓/交付引擎说明.md', type: 'blob', name: '交付引擎说明.md' },
  { path: '00-索引/README.md', type: 'blob', name: 'README.md' },
  { path: '业务/制度规范', type: 'tree', name: '制度规范' },
];

const files: Record<string, string> = {
  '业务/制度规范/README.md':
    '---\n密级: L2 公司内\n责任人: 明安\n最后更新: 2026-12-23\n---\n\n# 业务 / 制度规范\n\n交付红线与评审规范。\n',
  '工程资产/代码仓/README.md':
    '---\n密级: L2 公司内\n责任人: @TODO-OWNER\n最后更新: 2026-12-23\n---\n\n# 工程资产 / 代码仓\n\n核心工程仓、SDK 与公共组件入口。\n',
  '工程资产/代码仓/交付引擎说明.md':
    '---\n密级: L3 团队内\n责任人: 墨轲\n最后更新: 2026-12-20\n---\n\n# 交付卡点引擎\n\n串联诉讼、交付、报修端到端里程碑状态机。\n\n## 细节\n\n更多内容。\n',
};

function mockClient(commitAuthors: Record<string, string> = {}): GitLabRepositoryClient & {
  created: Array<{ path: string; branch: string; content: string; commitMessage: string }>;
} {
  const created: Array<{ path: string; branch: string; content: string; commitMessage: string }> = [];
  return {
    created,
    async listTree() {
      return tree;
    },
    async getFile(repoPath: string) {
      if (repoPath in files) {
        return { file_name: repoPath.split('/').pop()!, file_path: repoPath, content: files[repoPath], encoding: 'text' as const };
      }
      throw new Error('GITLAB_404:404 File Not Found');
    },
    async getFileLastCommit(repoPath: string) {
      const author = commitAuthors[repoPath] ?? 'liuwenwu';
      return { id: 'c1', authorName: author };
    },
    async createFile(params) {
      created.push(params);
      return {};
    },
    async updateFile(params) {
      created.push(params);
      return {};
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('fde-agent layer directory mapping', () => {
  it('maps the 10 fde-agent layer directories and ignores retained dirs', () => {
    expect(layerForPath('工程资产/代码仓/README.md')).toBe('repos');
    expect(layerForPath('业务/制度规范/制度/红线.md')).toBe('norms');
    expect(layerForPath('Agent&skill/AI 行业动态/2026-12.md')).toBe('ai-trends');
    expect(layerForPath('00-索引/README.md')).toBeNull();
    expect(layerForPath('70-团队/人员名录.md')).toBeNull();
    expect(isKnowledgeMarkdownPath('工程资产/代码仓/README.md')).toBe(true);
    expect(isKnowledgeMarkdownPath('工程资产/代码仓/arch.zip')).toBe(false);
    expect(directoryForLayer('repos')?.directory).toBe('工程资产/代码仓');
  });

  it('sanitizes file names and blocks repository path traversal', () => {
    expect(sanitizeDocFileName('交付引擎 说明 v2').fileName).toBe('交付引擎 说明 v2');
    expect(sanitizeDocFileName('a/b:c*d?').fileName).toBe('a-b-c-d');
    expect(safeRepositoryPath('工程资产/代码仓/交付说明.md')).toBe('工程资产/代码仓/交付说明.md');
    expect(() => safeRepositoryPath('工程资产/../秘密.md')).toThrow('INVALID_REPOSITORY_PATH');
    expect(safeRepositoryPath('/工程资产/代码仓/a.md')).toBe('工程资产/代码仓/a.md');
    expect(() => safeRepositoryPath('a\\b.md')).toThrow('INVALID_REPOSITORY_PATH');
  });

  it('builds GitLab file URLs with encoded path segments', () => {
    const url = repositoryFileUrl('https://git.example.test/', 'ai/fde-agent', 'main', 'Agent&skill/技能/README.md');
    expect(url).toBe('https://git.example.test/ai/fde-agent/-/blob/main/Agent%26skill/%E6%8A%80%E8%83%BD/README.md');
  });
});

describe('knowledge markdown parsing', () => {
  it('extracts frontmatter, H1 title and first paragraph summary', () => {
    const parsed = parseKnowledgeMarkdown('工程资产/代码仓/交付引擎说明.md', files['工程资产/代码仓/交付引擎说明.md']);
    expect(parsed.title).toBe('交付卡点引擎');
    expect(parsed.summary).toBe('串联诉讼、交付、报修端到端里程碑状态机。');
    expect(parsed.level).toBe('L3 团队内');
    expect(parsed.owner).toBe('墨轲');
    expect(parsed.updated).toBe('2026-12-20');
  });

  it('falls back to the file name when no H1 exists', () => {
    const parsed = parseKnowledgeMarkdown('案例库/项目案例/诉讼复盘.md', '没有标题的一段文字说明。');
    expect(parsed.title).toBe('诉讼复盘');
    expect(parsed.summary).toBe('没有标题的一段文字说明。');
    expect(parsed.owner).toBeNull();
  });

  it('produces a valid fde-agent markdown document', () => {
    const doc = buildKnowledgeMarkdown({
      title: '交付说明',
      summary: '说明内容',
      frontmatter: { level: 'L2 公司内', owner: '明安', updated: '2026-12-24' },
    });
    expect(doc).toContain('密级: L2 公司内');
    expect(doc).toContain('责任人: 明安');
    expect(doc).toContain('最后更新: 2026-12-24');
    expect(doc).toContain('# 交付说明');
    expect(doc).toContain('说明内容');
  });
});

describe('syncKnowledgeFromGitLab', () => {
  it('replaces knowledge layer items from fde-agent and records state', async () => {
    const db = makeDb();
    try {
      const result = await syncKnowledgeFromGitLab(db, { client: mockClient(), now: new Date('2026-12-24T10:00:00Z') });
      expect(result.status).toBe('success');
      expect(result.fileCount).toBe(3);
      expect(result.layerCounts).toEqual({ norms: 1, repos: 2 });

      const norms = JSON.parse((db.prepare("SELECT items_json FROM knowledge_layers WHERE id='norms'").get() as { items_json: string }).items_json);
      expect(norms).toHaveLength(1);
      expect(norms[0].path).toBe('业务/制度规范/README.md');
      expect(norms[0].source).toBe('fde-agent');

      const repos = JSON.parse((db.prepare("SELECT items_json FROM knowledge_layers WHERE id='repos'").get() as { items_json: string }).items_json);
      expect(repos.map((item: { title: string }) => item.title)).toEqual(['工程资产 / 代码仓', '交付卡点引擎']);
      expect(repos[1].summary).toContain('串联诉讼、交付、报修端到端里程碑状态机');
      expect(repos[1].authorMemberId).toBe('gitlab:liuwenwu'); // 未映射时保留 GitLab 提交作者

      const state = getKnowledgeSyncState(db);
      expect(state?.last_status).toBe('success');
      expect(state?.file_count).toBe(3);
    } finally {
      db.close();
    }
  });

  it('keeps existing data and records failure when GitLab fails', async () => {
    const db = makeDb();
    try {
      const before = db.prepare("SELECT items_json FROM knowledge_layers WHERE id='repos'").get();
      const failing: GitLabRepositoryClient = {
        async listTree() {
          throw new Error('GITLAB_500:boom');
        },
        async getFile() {
          throw new Error('unused');
        },
        async createFile() {
          return {};
        },
        async updateFile() {
          return {};
        },
      };
      const result = await syncKnowledgeFromGitLab(db, { client: failing });
      expect(result.status).toBe('failed');
      expect(result.error).toContain('GITLAB_500');
      expect(db.prepare("SELECT items_json FROM knowledge_layers WHERE id='repos'").get()).toEqual(before);
      expect(getKnowledgeSyncState(db)?.last_status).toBe('failed');
    } finally {
      db.close();
    }
  });

  it('maps GitLab commit authors to members via gitlabUsername and falls back to gitlab:<user>', async () => {
    const db = makeDb();
    try {
      db.prepare("UPDATE members SET gitlab_username = 'liuwenwu' WHERE id = 'fde-mingan'").run();
      const result = await syncKnowledgeFromGitLab(db, { client: mockClient(), now: new Date('2026-12-24T10:00:00Z') });
      expect(result.status).toBe('success');
      const repos = JSON.parse((db.prepare("SELECT items_json FROM knowledge_layers WHERE id='repos'").get() as { items_json: string }).items_json);
      expect(repos.map((item: { authorMemberId: string }) => item.authorMemberId)).toEqual(['fde-mingan', 'fde-mingan']);
      const norms = JSON.parse((db.prepare("SELECT items_json FROM knowledge_layers WHERE id='norms'").get() as { items_json: string }).items_json);
      expect(norms[0].authorMemberId).toBe('fde-mingan');
    } finally {
      db.close();
    }
  });

  it('uses per-file commit authors from the repository as contributor data', async () => {
    const db = makeDb();
    try {
      db.prepare("UPDATE members SET gitlab_username = 'huanghaifeng' WHERE id = 'fde-mingan'").run();
      const result = await syncKnowledgeFromGitLab(db, {
        client: mockClient({ '工程资产/代码仓/交付引擎说明.md': 'huanghaifeng' }),
      });
      expect(result.status).toBe('success');
      const repos = JSON.parse((db.prepare("SELECT items_json FROM knowledge_layers WHERE id='repos'").get() as { items_json: string }).items_json);
      expect(repos[1].authorMemberId).toBe('fde-mingan');
      expect(repos[0].authorMemberId).toBe('gitlab:liuwenwu');
    } finally {
      db.close();
    }
  });

  it('skips sync when GITLAB_TOKEN is missing', async () => {
    const db = makeDb();
    const old = process.env.GITLAB_TOKEN;
    delete process.env.GITLAB_TOKEN;
    try {
      const result = await syncKnowledgeFromGitLab(db);
      expect(result.status).toBe('skipped');
      expect(getKnowledgeSyncState(db)?.last_status).toBe('skipped');
    } finally {
      if (old) process.env.GITLAB_TOKEN = old;
      db.close();
    }
  });
});

describe('createKnowledgeDocInGitLab', () => {
  it('creates a markdown file under the mapped layer directory with frontmatter', async () => {
    const client = mockClient();
    const result = await createKnowledgeDocInGitLab(
      { layerId: 'repos', title: '交付引擎说明新版', summary: '新的代码仓说明', authorName: '明安' },
      { client, now: new Date('2026-12-24T10:00:00Z') },
    );
    expect(result.status).toBe('created');
    expect(result.path).toBe('工程资产/代码仓/交付引擎说明新版.md');
    expect(client.created).toHaveLength(1);
    expect(client.created[0].branch).toBe('main');
    expect(client.created[0].content).toContain('密级: L2 公司内');
    expect(client.created[0].content).toContain('责任人: 明安');
    expect(client.created[0].content).toContain('# 交付引擎说明新版');
    expect(client.created[0].content).toContain('新的代码仓说明');
  });

  it('appends a timestamp when the target file already exists', async () => {
    const client = mockClient();
    const result = await createKnowledgeDocInGitLab(
      { layerId: 'repos', title: '交付引擎说明', summary: '重复标题', authorName: '明安' },
      { client, now: new Date('2026-12-24T10:00:00Z') },
    );
    expect(result.status).toBe('created');
    expect(result.path).toBe('工程资产/代码仓/交付引擎说明-20261224100000.md');
  });

  it('rejects unknown layers and missing token', async () => {
    const client = mockClient();
    const bad = await createKnowledgeDocInGitLab(
      { layerId: 'nope', title: 'x', summary: 'y', authorName: '明安' },
      { client },
    );
    expect(bad.status).toBe('failed');
    expect(bad.error).toBe('INVALID_LAYER');

    const old = process.env.GITLAB_TOKEN;
    delete process.env.GITLAB_TOKEN;
    try {
      const noToken = await createKnowledgeDocInGitLab({ layerId: 'repos', title: 'x', summary: 'y', authorName: '明安' });
      expect(noToken.status).toBe('failed');
      expect(noToken.error).toBe('GITLAB_NOT_CONFIGURED');
    } finally {
      if (old) process.env.GITLAB_TOKEN = old;
    }
  });
});
