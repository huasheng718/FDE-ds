export interface ParsedKnowledgeMarkdown {
  title: string;
  summary: string;
  level: string | null;
  owner: string | null;
  updated: string | null;
}

function stripFrontmatter(text: string): string {
  if (!text.startsWith('---')) return text;
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  return match ? text.slice(match[0].length) : text;
}

function parseFrontmatter(text: string): Record<string, string> {
  if (!text.startsWith('---')) return {};
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};
  const fields: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const index = line.indexOf(':');
    if (index <= 0) continue;
    const key = line.slice(0, index).trim();
    const value = line.slice(index + 1).trim().replace(/^["']|["']$/g, '');
    if (key) fields[key] = value;
  }
  return fields;
}

function firstHeading(body: string): string | null {
  for (const line of body.split(/\r?\n/)) {
    const match = line.match(/^#\s+(.+?)\s*$/);
    if (match) return match[1].replace(/[*_`]/g, '').trim();
  }
  return null;
}

function summarize(body: string): string {
  const lines = body.split(/\r?\n/);
  const paragraphs: string[] = [];
  let current: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      if (current.length > 0) {
        paragraphs.push(current.join(' '));
        current = [];
      }
      continue;
    }
    if (line.startsWith('#')) {
      if (current.length > 0) {
        paragraphs.push(current.join(' '));
        current = [];
      }
      continue;
    }
    if (line.startsWith('---') || line.startsWith('===')) continue;
    if (line.startsWith('|')) {
      // Skip markdown tables for the summary; keep scanning.
      if (current.length > 0) {
        paragraphs.push(current.join(' '));
        current = [];
      }
      continue;
    }
    current.push(line.replace(/^[-*+]\s+/, '').replace(/^>\s+/, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'));
    if (current.join(' ').length > 160) break;
  }
  if (current.length > 0) paragraphs.push(current.join(' '));
  const first = paragraphs.find((p) => p.length > 0) ?? '';
  const compact = first.replace(/\s+/g, ' ').trim();
  return compact.length > 140 ? `${compact.slice(0, 140)}…` : compact;
}

/** 解析 fde-agent 的 Markdown 文档：标题、摘要与 frontmatter 元数据。 */
export function parseKnowledgeMarkdown(repoPath: string, content: string): ParsedKnowledgeMarkdown {
  const frontmatter = parseFrontmatter(content);
  const body = stripFrontmatter(content);
  const fileTitle = repoPath.split('/').pop()?.replace(/\.md$/i, '') ?? repoPath;
  const title = firstHeading(body) || fileTitle;
  return {
    title,
    summary: summarize(body),
    level: frontmatter['密级'] ?? frontmatter['级别'] ?? null,
    owner: frontmatter['责任人'] ?? null,
    updated: frontmatter['最后更新'] ?? frontmatter['更新时间'] ?? null,
  };
}
