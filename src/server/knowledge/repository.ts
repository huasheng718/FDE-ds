import type { KnowledgeLayerId } from '../../types/fde';

/**
 * fde-agent 仓库的 6 大分类 / 10 子目录与 FDE 工作台知识塔层级的映射。
 * 目录名与 fde-agent 的 检查.py KNOWLEDGE_STRUCTURE 保持一致。
 */
export interface LayerDirectory {
  layerId: KnowledgeLayerId;
  category: string;
  directory: string;
}

export const LAYER_DIRECTORIES: LayerDirectory[] = [
  { layerId: 'norms', category: '业务', directory: '业务/制度规范' },
  { layerId: 'templates', category: '业务', directory: '业务/方案模板' },
  { layerId: 'blogs', category: '方法论', directory: '方法论/博客' },
  { layerId: 'skills', category: 'Agent&skill', directory: 'Agent&skill/技能' },
  { layerId: 'ai-trends', category: 'Agent&skill', directory: 'Agent&skill/AI 行业动态' },
  { layerId: 'tech-docs', category: '工程资产', directory: '工程资产/技术资料' },
  { layerId: 'tools', category: '工程资产', directory: '工程资产/工具' },
  { layerId: 'repos', category: '工程资产', directory: '工程资产/代码仓' },
  { layerId: 'cases', category: '案例库', directory: '案例库/项目案例' },
  { layerId: 'training', category: '学习库', directory: '学习库/培训材料' },
];

export const KNOWLEDGE_LAYER_IDS = LAYER_DIRECTORIES.map((entry) => entry.layerId);

export function directoryForLayer(layerId: KnowledgeLayerId): LayerDirectory | undefined {
  return LAYER_DIRECTORIES.find((entry) => entry.layerId === layerId);
}

/** 将仓库相对路径映射到知识层 id；不在知识分类目录内返回 null。 */
export function layerForPath(repoPath: string): KnowledgeLayerId | null {
  const normalized = repoPath.replace(/^\/+/, '');
  let best: LayerDirectory | null = null;
  for (const entry of LAYER_DIRECTORIES) {
    if (normalized === entry.directory) continue;
    if (normalized.startsWith(`${entry.directory}/`)) {
      if (!best || entry.directory.length > best.directory.length) best = entry;
    }
  }
  return best?.layerId ?? null;
}

/** 过滤掉仓库内的非知识分类文件（索引、归档、外部资源等）。 */
export function isKnowledgeMarkdownPath(repoPath: string): boolean {
  return repoPath.endsWith('.md') && layerForPath(repoPath) !== null;
}

/** 生成 GitLab 仓库内文件的网页链接。 */
export function repositoryFileUrl(baseUrl: string, project: string, ref: string, repoPath: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/${project}/-/blob/${encodeURIComponent(ref)}/${repoPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')}`;
}

export interface SanitizedDocName {
  fileName: string;
  title: string;
}

const FORBIDDEN_NAME_CHARS = /[\\/:*?"<>|#%]/g;

/**
 * 依据 fde-agent CONTRIBUTING 的命名约定生成安全文件名：
 * 保留中文/字母/数字/连字符与空格（目录允许），去掉危险字符，不做 NFC 破坏。
 */
export function sanitizeDocFileName(rawTitle: string): SanitizedDocName {
  const title = rawTitle.replace(/\s+/g, ' ').trim();
  const cleaned = title
    .replace(FORBIDDEN_NAME_CHARS, '-')
    .replace(/\.+/g, '.')
    .replace(/^[-.\s]+|[-.\s]+$/g, '');
  const base = cleaned || '未命名文档';
  return {
    fileName: base.normalize('NFC'),
    title: title || '未命名文档',
  };
}

/** 校验并规范化仓库内目标路径，拒绝目录穿越。 */
export function safeRepositoryPath(repoPath: string): string {
  const normalized = repoPath.replace(/^\/+/, '').trim();
  const segments = normalized.split('/');
  if (
    !normalized ||
    normalized.includes('\\') ||
    normalized.includes('\0') ||
    segments.some((segment) => !segment || segment === '.' || segment === '..')
  ) {
    throw new Error('INVALID_REPOSITORY_PATH');
  }
  return normalized.normalize('NFC');
}

export interface KnowledgeDocFrontmatter {
  level: string;
  owner: string;
  updated: string;
}

/** 按 fde-agent 规范拼装带 frontmatter 的 Markdown 文档。 */
export function buildKnowledgeMarkdown(params: {
  title: string;
  summary: string;
  frontmatter: KnowledgeDocFrontmatter;
}): string {
  const body = params.summary.trim();
  return [
    '---',
    `密级: ${params.frontmatter.level}`,
    `责任人: ${params.frontmatter.owner}`,
    `最后更新: ${params.frontmatter.updated}`,
    '---',
    '',
    `# ${params.title}`,
    '',
    body,
    '',
  ].join('\n');
}
