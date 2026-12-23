export type MarkdownAction = 'heading' | 'bold' | 'list' | 'quote' | 'code';

export function formatMarkdownSelection(action: MarkdownAction, selected: string): { before: string; after: string; selectedText: string } {
  switch (action) {
    case 'heading': return { before: '## ', after: '', selectedText: selected || '标题' };
    case 'bold': return { before: '**', after: '**', selectedText: selected || '文本' };
    case 'list': return { before: '- ', after: '', selectedText: selected || '列表项' };
    case 'quote': return { before: '> ', after: '', selectedText: selected || '引用' };
    case 'code': return { before: '`', after: '`', selectedText: selected || '代码' };
  }
}
