import React, { useState } from 'react';
import { ChevronDown, ChevronUp, FolderKanban } from 'lucide-react';
import type { FdeProject, SelectedEntity } from '../../types/fde';
import type { SceneLightingConfig } from './sceneLighting';

interface ProjectsGlanceHudProps {
  projects: FdeProject[];
  selected: SelectedEntity;
  onSelect: (entity: SelectedEntity) => void;
  ambientLight: SceneLightingConfig;
}

export const ProjectsGlanceHud = React.memo(function ProjectsGlanceHud({
  projects,
  selected,
  onSelect,
  ambientLight,
}: ProjectsGlanceHudProps) {
  const [expanded, setExpanded] = useState(true);
  const criticalCount = projects.filter((p) => p.status === 'critical').length;

  return (
    <div
      className={`hidden xl:flex flex-col absolute top-3 right-3 z-20 w-[252px] rounded-xl border shadow-xs overflow-hidden transition-colors ${
        ambientLight.isDarkScene
          ? 'bg-slate-900/95 border-slate-700 text-slate-100'
          : 'bg-white/95 border-slate-200 text-slate-900'
      }`}
      onPointerDown={(e) => e.stopPropagation()}
      data-testid="projects-glance-hud"
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className={`w-full flex items-center justify-between px-2.5 py-2 text-[11px] font-semibold border-b transition-colors cursor-pointer ${
          ambientLight.isDarkScene
            ? 'text-slate-100 border-slate-800 hover:bg-slate-800/80'
            : 'text-slate-900 border-slate-100 hover:bg-slate-50/80'
        }`}
      >
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <FolderKanban
            className={`w-3.5 h-3.5 shrink-0 ${
              ambientLight.isDarkScene ? 'text-cyan-400' : 'text-blue-600'
            }`}
          />
          <span>核心项目</span>
          <span
            className={`font-mono-tabular ${
              ambientLight.isDarkScene ? 'text-cyan-300' : 'text-blue-700'
            }`}
          >
            {projects.length}
          </span>
          {criticalCount > 0 && (
            <span
              className={`text-[10px] font-mono-tabular ${
                ambientLight.isDarkScene ? 'text-red-300' : 'text-red-600'
              }`}
            >
              · 告警 {criticalCount}
            </span>
          )}
        </span>
        {expanded ? (
          <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        )}
      </button>

      {expanded && (
        <div
          className={`divide-y max-h-[min(272px,calc(32vh-24px))] overflow-y-auto ${
            ambientLight.isDarkScene ? 'divide-slate-800/80' : 'divide-slate-100'
          }`}
        >
          {projects.map((proj) => {
            const isSelected =
              selected?.type === 'project' && selected.id === proj.id;
            const delta = proj.progress - proj.targetProgress;
            return (
              <button
                key={proj.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect({ type: 'project', id: proj.id });
                }}
                className={`w-full text-left px-2.5 py-1.5 transition-colors cursor-pointer space-y-1 ${
                  isSelected
                    ? ambientLight.isDarkScene
                      ? 'bg-cyan-500/20'
                      : 'bg-blue-50/90'
                    : ambientLight.isDarkScene
                    ? 'hover:bg-slate-800/70'
                    : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 text-[11px] leading-tight">
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`font-mono-tabular text-[10px] shrink-0 ${
                        ambientLight.isDarkScene ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      {proj.code}
                    </span>
                    <span className="font-medium truncate">{proj.name}</span>
                  </span>
                  <span
                    className={`font-mono-tabular text-[10.5px] font-semibold shrink-0 ${
                      proj.status === 'critical'
                        ? ambientLight.isDarkScene
                          ? 'text-red-300'
                          : 'text-red-600'
                        : proj.status === 'warning'
                        ? ambientLight.isDarkScene
                          ? 'text-amber-300'
                          : 'text-amber-700'
                        : ambientLight.isDarkScene
                        ? 'text-cyan-300'
                        : 'text-blue-700'
                    }`}
                  >
                    {proj.progress}%
                    <span
                      className={`font-normal ${
                        ambientLight.isDarkScene ? 'text-slate-500' : 'text-slate-400'
                      }`}
                    >
                      /{proj.targetProgress}%
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div
                    className={`relative h-1.5 flex-1 rounded-xs overflow-hidden ${
                      ambientLight.isDarkScene ? 'bg-slate-800' : 'bg-slate-100'
                    }`}
                  >
                    <div
                      className={`h-full rounded-xs ${
                        proj.status === 'critical'
                          ? 'bg-red-500'
                          : proj.status === 'warning'
                          ? 'bg-amber-500'
                          : 'bg-blue-600'
                      }`}
                      style={{ width: `${Math.min(100, proj.progress)}%` }}
                    />
                  </div>
                  <span
                    className={`text-[9.5px] font-mono-tabular shrink-0 ${
                      proj.status === 'critical'
                        ? ambientLight.isDarkScene
                          ? 'text-red-300'
                          : 'text-red-600'
                        : delta < 0
                        ? ambientLight.isDarkScene
                          ? 'text-amber-300'
                          : 'text-amber-700'
                        : ambientLight.isDarkScene
                        ? 'text-emerald-300'
                        : 'text-emerald-700'
                    }`}
                  >
                    {proj.status === 'critical'
                      ? `阻塞 ${proj.slaDaysLeft}d`
                      : delta >= 0
                      ? `+${delta}%`
                      : `${delta}%`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});
