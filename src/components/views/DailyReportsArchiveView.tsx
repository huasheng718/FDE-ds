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
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">日报台账</h2>
        <button
          type="button"
          onClick={onOpenReportModal}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          <span>录入日报</span>
        </button>
      </div>

      <div className="divide-y divide-slate-100">
        {reports.map((rep) => {
          const member = members.find((m) => m.id === rep.memberId);
          const proj = projects.find((p) => p.id === rep.projectId);
          return (
            <div key={rep.id} className="p-4 hover:bg-slate-50/70 transition-colors">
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
                    <div className="text-xs font-semibold text-slate-900">
                      {member?.name} · {proj?.name}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono-tabular">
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
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>驾驶舱定位</span>
                  </button>
                )}
              </div>

              <p className="mt-2 text-xs text-slate-700 leading-relaxed">{rep.summary}</p>

              <div className="mt-2.5 flex flex-wrap gap-4 text-[11px]">
                {rep.risks.length > 0 && (
                  <div className="text-red-600">
                    <span className="font-semibold">风险：</span>
                    {rep.risks.map((r) => r.text).join('；')}
                  </div>
                )}
                {rep.todos.length > 0 && (
                  <div className="text-slate-700">
                    <span className="font-semibold">待办：</span>
                    {rep.todos.map((t) => t.text).join('；')}
                  </div>
                )}
                {rep.knowledgeDocs.length > 0 && (
                  <div className="text-cyan-700">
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
