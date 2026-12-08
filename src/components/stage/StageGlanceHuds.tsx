import React, { useMemo, useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  FolderKanban,
  MapPin,
  Users,
} from 'lucide-react';
import {
  AiAgentWorker,
  FdeProject,
  FdeTask,
  SelectedEntity,
  VacantBpSlot,
} from '../../types/fde';
import { MemberMetrics } from '../../utils/fdeMetrics';
import { BP_DORMANT_PIT_LAYOUT, SceneLightingConfig } from './stageGeometry';

interface BpExpansionHudProps {
  vacantBpSlots: VacantBpSlot[];
  memberMetrics: MemberMetrics[];
  selected: SelectedEntity;
  onSelect: (entity: SelectedEntity) => void;
  ambientLight: SceneLightingConfig;
}

export const BpExpansionHud = React.memo(function BpExpansionHud({
  vacantBpSlots,
  memberMetrics,
  selected,
  onSelect,
  ambientLight,
}: BpExpansionHudProps) {
  const [expanded, setExpanded] = useState(true);
  const memberNameById = useMemo(
    () => new Map(memberMetrics.map((m) => [m.member.id, m.member.name])),
    [memberMetrics],
  );
  const coveredCount = vacantBpSlots.filter((s) => Boolean(s.coveredByMemberId)).length;
  const haltedCount = vacantBpSlots.length - coveredCount;

  return (
    <div
      className={`hidden xl:flex flex-col absolute bottom-3 left-3 z-20 w-[202px] rounded-xl border shadow-xs overflow-hidden transition-colors ${
        ambientLight.isDarkScene
          ? 'bg-slate-900/95 border-amber-500/35 text-slate-100'
          : 'bg-white/95 border-amber-200/90 text-slate-900'
      }`}
      onPointerDown={(e) => e.stopPropagation()}
      data-testid="bp-expansion-hud"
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
        <span className="flex items-center gap-1.5 whitespace-nowrap min-w-0">
          <MapPin
            className={`w-3.5 h-3.5 shrink-0 ${
              ambientLight.isDarkScene ? 'text-amber-400' : 'text-amber-600'
            }`}
          />
          <span>BP 扩编工位</span>
          <span
            className={`font-mono-tabular ${
              ambientLight.isDarkScene ? 'text-amber-300' : 'text-amber-700'
            }`}
          >
            {vacantBpSlots.length}
          </span>
          <span
            className={`text-[10px] font-mono-tabular font-normal ${
              ambientLight.isDarkScene ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            · 缺{haltedCount}/管{coveredCount}
          </span>
        </span>
        {expanded ? (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        ) : (
          <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="p-1 space-y-0.5 max-h-[min(246px,calc(32vh-24px))] overflow-y-auto">
          {vacantBpSlots.map((slot) => {
            const layout = BP_DORMANT_PIT_LAYOUT[slot.id];
            const isSelected =
              selected?.type === 'vacant-bp' && selected.slotId === slot.id;
            const coveredByName = slot.coveredByMemberId
              ? memberNameById.get(slot.coveredByMemberId)
              : undefined;
            const isCovered = Boolean(slot.coveredByMemberId);

            return (
              <button
                key={slot.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect({ type: 'vacant-bp', slotId: slot.id });
                }}
                title={`${slot.department}：${slot.priorityNote}`}
                className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded text-[11px] transition-colors cursor-pointer ${
                  isSelected
                    ? ambientLight.isDarkScene
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-slate-900 text-white'
                    : ambientLight.isDarkScene
                    ? 'text-slate-200 hover:bg-slate-800/75'
                    : 'text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <span className="truncate font-medium">
                  {layout?.shortLabel ?? slot.department}
                </span>
                <span
                  className={`shrink-0 font-mono-tabular text-[10px] font-medium ${
                    isSelected
                      ? ambientLight.isDarkScene
                        ? 'text-slate-900'
                        : 'text-amber-300'
                      : isCovered
                      ? ambientLight.isDarkScene
                        ? 'text-emerald-300'
                        : 'text-emerald-700'
                      : ambientLight.isDarkScene
                      ? 'text-amber-300'
                      : 'text-amber-700'
                  }`}
                >
                  {isCovered
                    ? coveredByName
                      ? `${coveredByName}兼`
                      : '兼管中'
                    : '停工中'}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});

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

interface TeamWorkloadGlanceHudProps {
  memberMetrics: MemberMetrics[];
  aiAgents: AiAgentWorker[];
  tasks: FdeTask[];
  selected: SelectedEntity;
  onSelect: (entity: SelectedEntity) => void;
  ambientLight: SceneLightingConfig;
}

export const TeamWorkloadGlanceHud = React.memo(function TeamWorkloadGlanceHud({
  memberMetrics,
  aiAgents,
  tasks,
  selected,
  onSelect,
  ambientLight,
}: TeamWorkloadGlanceHudProps) {
  const [expanded, setExpanded] = useState(true);

  const taskCountByMemberId = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tasks) {
      map.set(t.assigneeId, (map.get(t.assigneeId) ?? 0) + 1);
    }
    return map;
  }, [tasks]);

  const overloadedCount = memberMetrics.filter((m) => m.loadPct > 100).length;

  return (
    <div
      className={`hidden xl:flex flex-col absolute bottom-3 right-3 z-20 w-[252px] rounded-xl border shadow-xs overflow-hidden transition-colors ${
        ambientLight.isDarkScene
          ? 'bg-slate-900/95 border-slate-700 text-slate-100'
          : 'bg-white/95 border-slate-200 text-slate-900'
      }`}
      onPointerDown={(e) => e.stopPropagation()}
      data-testid="team-workload-glance-hud"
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
          <Users
            className={`w-3.5 h-3.5 shrink-0 ${
              ambientLight.isDarkScene ? 'text-cyan-400' : 'text-blue-600'
            }`}
          />
          <span>成员负荷 · AI 蜂群</span>
          {overloadedCount > 0 && (
            <span
              className={`text-[10px] font-mono-tabular ${
                ambientLight.isDarkScene ? 'text-red-300' : 'text-red-600'
              }`}
            >
              · 超载 {overloadedCount}
            </span>
          )}
        </span>
        {expanded ? (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        ) : (
          <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="p-2 space-y-2 max-h-[min(272px,calc(32vh-24px))] overflow-y-auto">
          <div className="grid grid-cols-2 gap-1">
            {memberMetrics.map((mm) => {
              const isSelected =
                selected?.type === 'member' && selected.id === mm.member.id;
              const tCount = taskCountByMemberId.get(mm.member.id) ?? 0;
              return (
                <button
                  key={mm.member.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect({ type: 'member', id: mm.member.id });
                  }}
                  className={`flex items-center justify-between gap-1 px-2 py-1 rounded text-[10.5px] transition-colors cursor-pointer ${
                    isSelected
                      ? ambientLight.isDarkScene
                        ? 'bg-cyan-500 text-slate-950 font-semibold'
                        : 'bg-slate-900 text-white'
                      : ambientLight.isDarkScene
                      ? 'bg-slate-800/55 text-slate-200 hover:bg-slate-800'
                      : 'bg-slate-50 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate font-medium">{mm.member.name}</span>
                  <span
                    className={`font-mono-tabular font-semibold shrink-0 ${
                      isSelected
                        ? ambientLight.isDarkScene
                          ? 'text-slate-950'
                          : 'text-blue-300'
                        : mm.loadPct > 100
                        ? ambientLight.isDarkScene
                          ? 'text-red-300'
                          : 'text-red-600'
                        : mm.loadPct >= 88
                        ? ambientLight.isDarkScene
                          ? 'text-amber-300'
                          : 'text-amber-700'
                        : mm.loadPct <= 68
                        ? ambientLight.isDarkScene
                          ? 'text-emerald-300'
                          : 'text-emerald-700'
                        : ambientLight.isDarkScene
                        ? 'text-cyan-300'
                        : 'text-blue-700'
                    }`}
                    title={`${mm.assignedHours}/${mm.member.capacityHours}h · ${tCount}任务`}
                  >
                    {mm.loadPct}%
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className={`pt-1.5 border-t space-y-1 ${
              ambientLight.isDarkScene ? 'border-slate-800' : 'border-slate-100'
            }`}
          >
            <div
              className={`flex items-center gap-1 text-[10px] font-medium ${
                ambientLight.isDarkScene ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              <Bot className="w-3 h-3" />
              <span>AI 蜂群今日协同</span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {aiAgents.map((agent) => {
                const isSelected =
                  selected?.type === 'agent' && selected.id === agent.id;
                const isPaused = agent.status === 'paused';
                return (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect({ type: 'agent', id: agent.id });
                    }}
                    className={`flex items-center justify-between gap-1 px-2 py-1 rounded text-[10.5px] transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 text-white'
                        : ambientLight.isDarkScene
                        ? 'bg-slate-800/40 text-slate-300 hover:bg-slate-800'
                        : 'bg-slate-50/80 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="truncate font-medium">
                      {agent.name}
                      {isPaused ? '·停' : ''}
                    </span>
                    <span
                      className="font-mono-tabular font-semibold shrink-0"
                      style={
                        isSelected
                          ? { color: '#67E8F9' }
                          : isPaused
                          ? { color: '#94A3B8' }
                          : { color: agent.accentHex }
                      }
                    >
                      {agent.tasksCompletedToday}次
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
