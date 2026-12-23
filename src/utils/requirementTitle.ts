function stripMarkdownLine(rawLine: string): string {
  let line = rawLine.trim();
  if (!line || /^```/.test(line)) return '';
  let previous = '';
  while (previous !== line) {
    previous = line;
    line = line
      .replace(/^>\s*/, '')
      .replace(/^#{1,6}\s+/, '')
      .replace(/^[-*+]\s+/, '')
      .replace(/^\d+[.)]\s+/, '')
      .trim();
  }
  return line
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|~~|\*|_)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Fallback title: the complete first sentence of the requirement description. */
export function deriveRequirementFallbackTitle(rawDescription: string): string {
  const lines = (rawDescription ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(stripMarkdownLine)
    .filter(Boolean);
  const firstLine = lines[0];
  if (!firstLine) return '未命名原始需求';

  let end = firstLine.length;
  for (let i = 0; i < firstLine.length; i += 1) {
    const char = firstLine[i];
    if ('。！？!?'.includes(char)) {
      end = i;
      break;
    }
    if (char === '.' && (i === firstLine.length - 1 || /\s/.test(firstLine[i + 1] ?? ''))) {
      end = i;
      break;
    }
  }
  const title = firstLine.slice(0, end).trim();
  return title || '未命名原始需求';
}

/** Clean up the single-line title returned by the AI model. */
export function sanitizeAiRequirementTitle(raw: string): string {
  const line =
    (raw ?? '')
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((part) => part.trim())
      .find(Boolean) ?? '';
  return line
    .replace(/^(?:[-*+]|\d+[.)])\s+/, '')
    .replace(/^(?:需求)?标题[：:]\s*/, '')
    .replace(/^[`"'“”‘’\s]+|[`"'“”‘’\s]+$/g, '')
    .replace(/[。；;，,]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
