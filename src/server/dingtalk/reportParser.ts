import type { DailyReportEntry, DailyReportKnowledge, DailyReportRisk, DailyReportTodo } from '../../types/fde';

export interface ParsedDingTalkReport {
  messageId: string;
  sentAt: string;
  date: string;
  time: string;
  sender: string;
  authorName: string;
  title: string;
  summary: string;
  risks: DailyReportRisk[];
  todos: DailyReportTodo[];
  knowledgeDocs: DailyReportKnowledge[];
  rawText: string;
}

export interface DingTalkMessageInput {
  messageId: string;
  createTime: string;
  sender: string;
  text?: string;
  content?: string;
  messageType?: string;
}

/** A daily report starts with a 「【…日报…】/【…工程师…】/【…设计师…】」 header. */
const REPORT_HEADER_KEYS = /日报|工程师|设计师/;
const DIGEST_HEADER_RE = /^(AI|行业|产业|周报|月报)/;

function stableHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16);
}

function cleanLine(line: string): string {
  return line
    .replace(/\*\*/g, '')
    .replace(/^\s*[·•▪\-–—]\s*/u, '')
    .replace(/^\s*#+\s*/, '')
    .trim();
}

function parseHeader(block: string): { date?: string; author?: string; title?: string } | null {
  const parts = block
    .split(/[｜|]/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length < 2) return null;
  const date = parts.find((part) => /^\d{4}-\d{2}-\d{2}$/.test(part));
  if (!date) return null;
  const index = parts.indexOf(date);
  const author = parts[index + 1];
  const title = parts[index + 2] ?? '日报';
  return { date, author, title };
}

type SectionKey = 'summary' | 'risk' | 'todo' | 'neutral';

function sectionKey(line: string): SectionKey | null {
  const cleaned = cleanLine(line);
  if (!cleaned || cleaned.length > 60) return null;
  // 章节标题用中文序号（一、二、…），条目用阿拉伯数字（1. 2. …）或圆点，
  // 不能把「1. 明日计划某事」误判为章节标题。
  const numbered = cleaned.match(/^(?:[一二三四五六七八九十]+|\d+)[、.．]\s*(.+)$/);
  const heading = (numbered ? numbered[1] : cleaned).replace(/[：:]\s*$/, '').trim();
  if (numbered && /^[一二三四五六七八九十]+/.test(cleaned)) {
    if (/风险|阻塞|卡点/.test(heading)) return 'risk';
    if (/明日计划|下周计划|后续计划|待办|下一步/.test(heading)) return 'todo';
    if (/学习|研究|复盘|总结/.test(heading)) return 'neutral';
    if (/目标|结果|进展|完成|建设|梳理|研究/.test(heading) || /^今日|^FDE|^AI/.test(heading)) return 'summary';
    return 'summary';
  }
  if (!/^(今日目标与结果|今日完成|今日进展|FDE.{0,6}进展|AI.{0,6}进展|风险与协同|风险|阻塞|明日计划|下周计划|后续计划|待办|今日学习与研究|学习与研究|今日学习|项目复盘|本周总结)$/.test(heading)) {
    return null;
  }
  if (/风险|阻塞|卡点/.test(heading)) return 'risk';
  if (/明日计划|下周计划|后续计划|待办|下一步/.test(heading)) return 'todo';
  if (/学习|研究|复盘|总结/.test(heading)) return 'neutral';
  return 'summary';
}

/** Some DingTalk rich text glues later headings onto the same line as a bullet; split them out. */
function normalizeLines(rawLines: string[]): string[] {
  const out: string[] = [];
  for (const raw of rawLines) {
    let line = raw;
    let cursor = 0;
    const splitPoints: number[] = [];
    // Look for 「二、」「三、」... embedded after the first 4 characters.
    const embedded = Array.from(line.matchAll(/([一二三四五六七八九十]+、[^，。；：]{2,20})/g));
    for (const match of embedded) {
      const index = match.index ?? 0;
      if (index > cursor + 3) {
        splitPoints.push(index);
        cursor = index;
      }
    }
    if (splitPoints.length === 0) {
      out.push(line);
      continue;
    }
    let start = 0;
    for (const point of splitPoints) {
      if (point > start) out.push(line.slice(start, point));
      start = point;
    }
    out.push(line.slice(start));
  }
  return out;
}

function collectSections(lines: string[]): Record<SectionKey, string[]> {
  const sections: Record<SectionKey, string[]> = { summary: [], risk: [], todo: [], neutral: [] };
  let active: SectionKey | null = 'summary';
  for (const raw of normalizeLines(lines)) {
    const key = sectionKey(raw);
    if (key) {
      active = key;
      continue;
    }
    const line = cleanLine(raw);
    if (!line || !active) continue;
    if (active === 'summary' && /^(总体)?状态[：:]/.test(line)) continue;
    sections[active].push(line);
  }
  return sections;
}

function extractItems(lines: string[], limit: number): string[] {
  const items = lines
    .map((line) =>
      line
        .replace(/^\d+[、.．)]\s*/, '')
        .replace(/^(实际结果|验收证据|今日进展|计划|状态)[：:]\s*/, '')
        .replace(/^\*+/, '')
        .trim(),
    )
    .filter(
      (line) =>
        line.length >= 6 &&
        !/^(状态|计划|验收证据|AI辅助生成|本日报由工具|已由本人核验|日报由工具)/.test(line) &&
        !/^\[图片|^\[文件|^\[链接/.test(line),
    )
    .map((line) => line.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'));
  const unique: string[] = [];
  for (const item of items) {
    if (!unique.some((u) => u.includes(item) || item.includes(u))) unique.push(item);
    if (unique.length >= limit) break;
  }
  return unique;
}

function makeRisks(bucket: string[]): DailyReportRisk[] {
  const cleaned = bucket.filter((line) => !/^(暂无|无|没有)[。.]?$/.test(cleanLine(line).replace(/^[·•▪\-–—]\s*/u, '')));
  return extractItems(cleaned, 3).map((text, index) => ({
    id: `dk-risk-${stableHash(text)}-${index}`,
    text,
    severity: /严重|阻塞|延期|失败/.test(text) ? 'critical' : 'warning',
    resolved: false,
  }));
}

function makeTodos(bucket: string[]): DailyReportTodo[] {
  return extractItems(bucket, 4).map((text, index) => ({
    id: `dk-todo-${stableHash(text)}-${index}`,
    text,
    done: false,
    priority: /上线|发布|验收|截止|必须/.test(text) ? '高' : '中',
  }));
}

function makeKnowledge(rawText: string, headerTitle: string): DailyReportKnowledge[] {
  const matches = Array.from(rawText.matchAll(/《([^》]{2,40})》/g)).slice(0, 3);
  const titles = matches.map((match) => match[1]);
  if (titles.length === 0 && headerTitle !== '日报' && /复盘|SOP|清单|手册|方案|文档|沉淀/.test(rawText)) {
    titles.push(headerTitle);
  }
  return titles.map((item, index) => ({
    id: `dk-kn-${stableHash(item)}-${index}`,
    title: item,
    docType: /复盘/.test(item) ? '架构复盘' : /清单|手册|SOP/.test(item) ? '实施清单' : '排障 SOP',
  }));
}

/**
 * Parse a DingTalk group message into a daily report. Returns null for chat
 * messages and external digests (e.g. 「AI 行业产业日报」) that are not member
 * reports.
 */
export function parseDingTalkDailyReport(message: DingTalkMessageInput): ParsedDingTalkReport | null {
  const rawText = String(message.text ?? message.content ?? '').trim();
  if (!rawText) return null;
  const normalized = rawText.replace(/\*\*/g, '');
  const firstLine = normalized.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? '';
  const headerMatch = firstLine.match(/^【([^】]+)】/);
  if (!headerMatch) return null;
  const headerBlock = headerMatch[1];
  if (!REPORT_HEADER_KEYS.test(headerBlock)) return null;
  if (DIGEST_HEADER_RE.test(headerBlock)) return null;
  const header = parseHeader(headerBlock);
  if (!header || !header.date) return null;

  const lines = normalized.split(/\r?\n/).slice(1);
  const sections = collectSections(lines);
  const summaryItems = extractItems(sections.summary, 1);
  const summary =
    summaryItems[0]?.slice(0, 220) ||
    (header.title && header.title !== '日报' ? header.title : '') ||
    '日报';
  const sentAt = message.createTime || new Date().toISOString();
  const date = header.date;
  const time = sentAt.length >= 16 ? sentAt.slice(11, 16) : sentAt.slice(0, 5);

  return {
    messageId: message.messageId,
    sentAt,
    date,
    time,
    sender: message.sender,
    authorName: header.author || message.sender,
    title: header.title || '日报',
    summary,
    risks: makeRisks(sections.risk),
    todos: makeTodos(sections.todo),
    knowledgeDocs: makeKnowledge(normalized, header.title || '日报'),
    rawText,
  };
}

export function toDailyReportEntry(
  parsed: ParsedDingTalkReport,
  memberId: string,
  projectId: string,
): DailyReportEntry {
  return {
    id: `dr-dt-${stableHash(parsed.messageId || `${parsed.date}-${parsed.authorName}`)}`,
    date: parsed.date,
    time: parsed.time,
    authorType: 'member',
    memberId,
    projectId,
    summary:
      parsed.title && parsed.title !== '日报' && !parsed.summary.includes(parsed.title)
        ? `${parsed.title}：${parsed.summary}`
        : parsed.summary,
    monthlyGoalDelta: parsed.risks.length === 0 ? 2 : 0,
    risks: parsed.risks,
    todos: parsed.todos,
    knowledgeDocs: parsed.knowledgeDocs,
    rawText: parsed.rawText,
  };
}
