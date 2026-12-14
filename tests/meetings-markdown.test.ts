import { describe, expect, it } from 'vitest';
import { formatMarkdownSelection } from '../src/components/meetingsMarkdown';
describe('Markdown editing toolbar', () => {
  it.each([['heading', '## ', ''], ['bold', '**', '**'], ['list', '- ', ''], ['quote', '> ', ''], ['code', '`', '`']] as const)('formats selected text with %s', (action, before, after) => {
    expect(formatMarkdownSelection(action, '议题')[Symbol.toStringTag] ?? [formatMarkdownSelection(action, '议题').before, formatMarkdownSelection(action, '议题').selectedText, formatMarkdownSelection(action, '议题').after].join('')).toBe(before + '议题' + after);
  });
  it('provides an editable placeholder when there is no selection', () => { expect(formatMarkdownSelection('bold', '')).toEqual({ before: '**', after: '**', selectedText: '文本' }); });
});
