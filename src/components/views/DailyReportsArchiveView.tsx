import React from 'react';
import { Compass, FilePlus2 } from 'lucide-react';
import type { DailyReportEntry, FdeMember, FdeProject, PerspectiveMode, SelectedEntity } from '../../types/fde';
import { MoleCharacterSvg } from '../MoleCharacterSvg';

interface DailyReportsArchiveViewProps {
  reports: DailyReportEntry[];
  members: FdeMember[];
  projects: FdeProject[];
  onOpenReportModal: () => void;
  onLocateInCockpit: (entity: SelectedEntity, perspective: PerspectiveMode) => void;
}

export function DailyReportsArchiveView({
  reports,
  members,
  projects,
  onOpenReportModal,
  onLocateInCockpit,
}: DailyReportsArchiveViewProps) {
  return (
    <div className="bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-border-button-default flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-text-primary">日报台账</h2>
        <button
          type="button"
          onClick={onOpenReportModal}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg transition-colors cursor-pointer"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          <span>录入日报</span>
        </button>
      </div>

      <div className="divide-y divide-separator-border">
        {reports.map((rep) => {
          const member = members.find((m) => m.id === rep.memberId);
          const proj = projects.find((p) => p.id === rep.projectId);
          return (
            <div key={rep.id} className="p-4 hover:bg-background-secondary-default/70 transition-colors">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {member && (
                    <MoleCharacterSvg
                      variant={member.moleVariant}
                      status="nominal"
                      size={30}
                    />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-text-primary">
                      {member?.name} · {proj?.name}
                    </div>
                    <div className="text-[11px] text-text-tertiary font-mono-tabular">
                      {rep.date} {rep.time} · +{rep.monthlyGoalDelta}%
                    </div>
                  </div>
                </div>
                {proj && (
                  <button
                    type="button"
                    onClick={() =>
                      onLocateInCockpit({ type: 'project', id: proj.id }, 'isometric')
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-accent-600 hover:text-accent-700 cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>驾驶舱定位</span>
                  </button>
                )}
              </div>

              <p className="mt-2 text-xs text-text-secondary leading-relaxed">{rep.summary}</p>

              <div className="mt-2.5 flex flex-wrap gap-4 text-[11px]">
                {rep.risks.length > 0 && (
                  <div className="text-text-error-primary">
                    <span className="font-semibold">风险：</span>
                    {rep.risks.map((r) => r.text).join('；')}
                  </div>
                )}
                {rep.todos.length > 0 && (
                  <div className="text-text-secondary">
                    <span className="font-semibold">待办：</span>
                    {rep.todos.map((t) => t.text).join('；')}
                  </div>
                )}
                {rep.knowledgeDocs.length > 0 && (
                  <div className="text-status-cyan-text">
                    <span className="font-semibold">知识沉淀：</span>
                    {rep.knowledgeDocs.map((k) => k.title).join('、')}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
