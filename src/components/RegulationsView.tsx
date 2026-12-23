import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';

// Static snapshots copied from the workspace source docs; replace public/regulations files when sources change.
const DOCUMENTS = [
  {
    id: 'policy',
    label: '部门管理制度',
    title: 'FDE 部门管理制度 · V1.0（内部试运行）',
    src: '/regulations/fde-department-policy-v1.0-internal.html',
  },
  {
    id: 'coverage',
    label: '钉钉组织覆盖快照',
    title: '钉钉组织覆盖快照 V1.0（交互版）',
    src: '/regulations/dingtalk-org-coverage-v1.0-interactive.html',
  },
] as const;

type DocumentId = (typeof DOCUMENTS)[number]['id'];

export default function RegulationsView() {
  const [activeId, setActiveId] = useState<DocumentId>('policy');
  const [availableHeight, setAvailableHeight] = useState<number | null>(null);
  const [docContent, setDocContent] = useState<{ id: DocumentId; html: string } | null>(null);
  const [loadErrorId, setLoadErrorId] = useState<DocumentId | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const measure = () => {
      const root = rootRef.current;
      if (!root) return;
      const main = root.closest('main');
      const bottomPad = main
        ? Math.max(12, Math.round(parseFloat(getComputedStyle(main).paddingBottom) || 16))
        : 16;
      const next = Math.max(
        420,
        Math.floor(window.innerHeight - Math.max(0, root.getBoundingClientRect().top) - bottomPad),
      );
      setAvailableHeight((prev) => (prev === next ? prev : next));
    };
    measure();
    window.addEventListener('resize', measure);
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    return () => {
      window.removeEventListener('resize', measure);
      observer.disconnect();
    };
  }, []);

  const activeDoc = DOCUMENTS.find((doc) => doc.id === activeId) ?? DOCUMENTS[0];
  const docFailed = loadErrorId === activeDoc.id;

  useEffect(() => {
    let cancelled = false;
    setLoadErrorId(null);
    fetch(activeDoc.src)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.text();
      })
      .then((html) => {
        if (!cancelled) setDocContent({ id: activeDoc.id, html });
      })
      .catch(() => {
        if (!cancelled) setLoadErrorId(activeDoc.id);
      });
    return () => {
      cancelled = true;
    };
  }, [activeDoc.id, activeDoc.src]);

  return (
    <div
      ref={rootRef}
      className="min-h-0 flex flex-col gap-3"
      style={availableHeight ? { height: `${availableHeight}px` } : { minHeight: '480px' }}
      data-testid="regulations-view"
    >
      <div className="bg-background-primary-default border border-border-button-default rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div
          className="flex flex-wrap items-center gap-1 p-1 bg-background-tertiary-default rounded-lg"
          role="tablist"
          aria-label="制度文档"
        >
          {DOCUMENTS.map((doc) => {
            const active = activeId === doc.id;
            return (
              <button
                key={doc.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="regulations-doc-panel"
                data-testid={`regulations-tab-${doc.id}`}
                onClick={() => setActiveId(doc.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-background-primary-default text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {doc.label}
              </button>
            );
          })}
        </div>
        <a
          href={activeDoc.src}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-background-secondary-default rounded-md transition-colors whitespace-nowrap"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>在新窗口打开</span>
        </a>
      </div>

      <div
        id="regulations-doc-panel"
        role="tabpanel"
        className="min-h-0 flex-1 overflow-hidden rounded-xl border border-border-button-default bg-background-primary-default"
      >
        {docFailed ? (
          <div className="h-full flex flex-col items-center justify-center gap-2 p-6 text-center text-xs text-text-secondary">
            <p>文档加载失败，请尝试在新窗口打开。</p>
            <a
              href={activeDoc.src}
              target="_blank"
              rel="noreferrer"
              className="text-accent-600 hover:underline"
            >
              打开文档
            </a>
          </div>
        ) : docContent?.id === activeDoc.id ? (
          <iframe
            key={activeDoc.id}
            title={activeDoc.title}
            srcDoc={docContent.html}
            className="block h-full w-full border-0"
          />
        ) : (
          <div className="h-full flex items-center justify-center text-xs text-text-tertiary">
            文档加载中...
          </div>
        )}
      </div>
    </div>
  );
}
