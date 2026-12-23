import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  FdeProject,
  FdeTask,
  OpenGlobalContextMenuFn,
  SelectedEntity,
  WorkbenchView,
} from '../types/fde';
import { MemberMetrics, STATUS_META } from '../utils/fdeMetrics';

interface RealtimeChartsPanelProps {
  projects: FdeProject[];
  memberMetrics: MemberMetrics[];
  tasks: FdeTask[];
  throughputSeries: number[];
  selected: SelectedEntity;
  onSelect: (entity: SelectedEntity) => void;
  onNavigateView?: (view: WorkbenchView) => void;
  onOpenContextMenu?: OpenGlobalContextMenuFn;
  onOpenDispatch?: (opts?: { taskId?: string; toMemberId?: string; reason?: string }) => void;
}

export const RealtimeChartsPanel = React.memo(function RealtimeChartsPanel({
  projects,
  memberMetrics,
  tasks,
  throughputSeries,
  selected,
  onSelect,
  onNavigateView,
  onOpenContextMenu,
  onOpenDispatch,
}: RealtimeChartsPanelProps) {
  const latestThroughput = throughputSeries[throughputSeries.length - 1] ?? 0;
  const prevThroughput = throughputSeries[throughputSeries.length - 2] ?? latestThroughput;
  const throughputDelta = latestThroughput - prevThroughput;

  const throughputChartData = useMemo(
    () =>
      throughputSeries.map((val, idx) => ({
        tick: `T-${throughputSeries.length - 1 - idx === 0 ? '0' : throughputSeries.length - 1 - idx}`,
        val,
      })),
    [throughputSeries],
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* 1. Project Key Progress & Target Delta */}
      <section className="lg:col-span-5 bg-background-primary-default border border-border-button-default rounded-xl p-4 flex flex-col">
        <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-separator-border">
          <h2 className="text-sm font-semibold text-text-primary">项目进度与目标</h2>
          {onNavigateView && (
            <button
              type="button"
              onClick={() => onNavigateView('projects')}
              className="text-xs font-medium text-accent-600 hover:text-accent-700 cursor-pointer whitespace-nowrap"
            >
              项目矩阵
            </button>
          )}
        </div>

        <div className="mt-3 space-y-2.5 flex-1">
          {projects.map((proj) => {
            const isSelected = selected?.type === 'project' && selected.id === proj.id;
            const delta = proj.progress - proj.targetProgress;
            const meta = STATUS_META[proj.status];
            const barColor =
              proj.status === 'critical'
                ? 'bg-text-error-primary'
                : proj.status === 'warning'
                ? 'bg-status-yellow-text'
                : 'bg-accent-600';

            return (
              <button
                key={proj.id}
                type="button"
                onClick={() => onSelect({ type: 'project', id: proj.id })}
                onContextMenu={(e) =>
                  onOpenContextMenu?.(e, {
                    title: proj.name,
                    subtitle: `${proj.stage} · ${proj.progress}% / 目标 ${proj.targetProgress}%`,
                    actions: [
                      {
                        id: 'focus-proj',
                        label: '在 2.5D 舞台定位矿区',
                        tone: 'primary',
                        onSelect: () => onSelect({ type: 'project', id: proj.id }),
                      },
                      ...(onOpenDispatch
                        ? [
                            {
                              id: 'dispatch-proj',
                              label: '跨区调度增援',
                              onSelect: () => {
                                const t = tasks.find((tk) => tk.projectId === proj.id);
                                onOpenDispatch({
                                  taskId: t?.id,
                                  reason: `增援 ${proj.name}`,
                                });
                              },
                            },
                          ]
                        : []),
                      ...(onNavigateView
                        ? [
                            {
                              id: 'open-projects',
                              label: '进入项目交付矩阵',
                              dividerBefore: true,
                              onSelect: () => onNavigateView('projects'),
                            },
                          ]
                        : []),
                    ],
                  })
                }
                className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-accent-50/70 ring-1 ring-border-focus-ring/30'
                    : 'hover:bg-background-secondary-default'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-medium text-text-primary truncate">{proj.name}</span>
                    <span className="text-text-tertiary hidden sm:inline">·</span>
                    <span className="text-text-tertiary truncate hidden sm:inline">{proj.stage}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-mono-tabular">
                    <span className={`text-[11px] font-medium ${meta.textColor}`}>
                      {delta >= 0 ? `+${delta}%` : `${delta}%`}
                    </span>
                    <span className="font-semibold text-text-primary">
                      {proj.progress}%
                    </span>
                    <span className="text-[11px] text-text-tertiary">
                      / {proj.targetProgress}%
                    </span>
                  </div>
                </div>

                {/* Progress Bar with SLA Target Marker */}
                <div className="relative mt-1.5 h-2 w-full bg-background-tertiary-default rounded-sm overflow-visible">
                  <div
                    className={`h-full rounded-sm transition-all duration-300 ${barColor}`}
                    style={{ width: `${Math.min(100, proj.progress)}%` }}
                  />
                  {/* SLA Target Notch */}
                  <div
                    title={`SLA 期望进度: ${proj.targetProgress}%`}
                    className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-text-primary/80"
                    style={{ left: `${Math.min(99, proj.targetProgress)}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Member Task Load Stacked Distribution */}
      <section className="lg:col-span-4 bg-background-primary-default border border-border-button-default rounded-xl p-4 flex flex-col">
        <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-separator-border">
          <h2 className="text-sm font-semibold text-text-primary">成员负荷</h2>
          {onNavigateView && (
            <button
              type="button"
              onClick={() => onNavigateView('members')}
              className="text-xs font-medium text-accent-600 hover:text-accent-700 cursor-pointer whitespace-nowrap"
            >
              一人一档
            </button>
          )}
        </div>

        <div className="mt-3 space-y-2 flex-1">
          {memberMetrics.map((mm) => {
            const isSelected = selected?.type === 'member' && selected.id === mm.member.id;
            const maxScaleHours = 52; // 130% visual cap
            const deployH = mm.tasks
              .filter((t) => t.category === '现场部署')
              .reduce((s, t) => s + t.hours, 0);
            const archH = mm.tasks
              .filter((t) => t.category === '架构联调')
              .reduce((s, t) => s + t.hours, 0);
            const debugH = mm.tasks
              .filter((t) => t.category === '故障排障')
              .reduce((s, t) => s + t.hours, 0);

            const toWidth = (h: number) => `${Math.min(100, (h / maxScaleHours) * 100)}%`;
            const capLineLeft = `${(mm.member.capacityHours / maxScaleHours) * 100}%`;

            return (
              <button
                key={mm.member.id}
                type="button"
                onClick={() => onSelect({ type: 'member', id: mm.member.id })}
                onContextMenu={(e) =>
                  onOpenContextMenu?.(e, {
                    title: `${mm.member.name} · ${mm.loadPct}%`,
                    subtitle: `${mm.member.teamGroup} · ${mm.assignedHours}/${mm.member.capacityHours}h`,
                    actions: [
                      {
                        id: 'focus-member',
                        label: '在 2.5D 舞台定位成员',
                        tone: 'primary',
                        onSelect: () => onSelect({ type: 'member', id: mm.member.id }),
                      },
                      ...(onOpenDispatch && mm.tasks[0]
                        ? [
                            {
                              id: 'dispatch-member',
                              label: '跨区调度分流任务',
                              onSelect: () =>
                                onOpenDispatch({
                                  taskId: mm.tasks[0].id,
                                  reason: `调整 ${mm.member.name} 负荷 (${mm.loadPct}%)`,
                                }),
                            },
                          ]
                        : []),
                      ...(onNavigateView
                        ? [
                            {
                              id: 'open-dossier',
                              label: '查看一人一档与晶石',
                              dividerBefore: true,
                              onSelect: () => onNavigateView('members'),
                            },
                            {
                              id: 'open-perf',
                              label: '查看月度绩效评分',
                              onSelect: () => onNavigateView('performance'),
                            },
                          ]
                        : []),
                    ],
                  })
                }
                className={`w-full text-left px-2 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-accent-50/70 ring-1 ring-border-focus-ring/30'
                    : 'hover:bg-background-secondary-default'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-medium text-text-primary">{mm.member.name}</span>
                    <span className="text-text-tertiary">·</span>
                    <span className="text-[11px] text-text-tertiary truncate">{mm.member.mode}</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono-tabular shrink-0">
                    <span className="text-[11px] text-text-tertiary">
                      {mm.assignedHours}/{mm.member.capacityHours}h
                    </span>
                    <span
                      className={`font-semibold w-10 text-right ${
                        mm.loadPct > 100
                          ? 'text-text-error-primary'
                          : mm.loadPct >= 88
                          ? 'text-status-yellow-text'
                          : mm.loadPct <= 68
                          ? 'text-state-success-text'
                          : 'text-text-primary'
                      }`}
                    >
                      {mm.loadPct}%
                    </span>
                  </div>
                </div>

                {/* Stacked Bar with 100% Cap Marker */}
                <div className="relative mt-1 h-2 w-full bg-background-tertiary-default rounded-sm flex overflow-hidden">
                  {deployH > 0 && (
                    <div
                      className="h-full bg-accent-600"
                      style={{ width: toWidth(deployH) }}
                      title={`现场部署 ${deployH}h`}
                    />
                  )}
                  {archH > 0 && (
                    <div
                      className="h-full bg-background-quaternary-hover"
                      style={{ width: toWidth(archH) }}
                      title={`架构联调 ${archH}h`}
                    />
                  )}
                  {debugH > 0 && (
                    <div
                      className={`h-full ${mm.loadPct > 100 ? 'bg-text-error-primary' : 'bg-status-yellow-text'}`}
                      style={{ width: toWidth(debugH) }}
                      title={`故障排障 ${debugH}h`}
                    />
                  )}
                  {/* 40h (100%) vertical cap line */}
                  <div
                    className="absolute top-0 bottom-0 w-px bg-text-primary/50"
                    style={{ left: capLineLeft }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Minimal inline legend */}
        <div className="mt-3 pt-2.5 border-t border-separator-border flex items-center gap-4 text-[11px] text-text-tertiary">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 bg-accent-600 inline-block rounded-xs" />
            部署
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 bg-background-quaternary-hover inline-block rounded-xs" />
            联调
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 bg-status-yellow-text inline-block rounded-xs" />
            排障
          </span>
        </div>
      </section>

      {/* 3. Live Team Velocity & Bottleneck Breakdown (Recharts) */}
      <section className="lg:col-span-3 bg-background-primary-default border border-border-button-default rounded-xl p-4 flex flex-col justify-between">
        <div>
          <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-separator-border">
            <h2 className="text-sm font-semibold text-text-primary">日报提交趋势</h2>
            <span
              className={`text-xs font-mono-tabular font-medium ${
                throughputDelta >= 0 ? 'text-state-success-text' : 'text-text-error-primary'
              }`}
            >
              {throughputDelta >= 0 ? `+${throughputDelta}` : throughputDelta}
            </span>
          </div>

          <div className="mt-3">
            <span className="text-2xl font-bold font-mono-tabular text-text-primary">
              {latestThroughput}
            </span>
          </div>

          <div className="mt-2 h-[112px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={throughputChartData}
                margin={{ top: 6, right: 4, left: -24, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="cockpitVelocityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-accent-600)" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="var(--color-accent-600)" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-button-default)" vertical={false} />
                <XAxis
                  dataKey="tick"
                  tick={{ fontSize: 10, fill: 'var(--color-text-tertiary)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 'auto']}
                  tick={{ fontSize: 10, fill: 'var(--color-text-tertiary)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload as { tick: string; val: number };
                    return (
                      <div className="bg-text-primary text-background-primary-default px-2 py-1 rounded text-[11px] font-mono-tabular shadow">
                        {item.tick}: 日报 {item.val} 份
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="val"
                  stroke="var(--color-accent-600)"
                  strokeWidth={2}
                  fill="url(#cockpitVelocityFill)"
                  dot={false}
                  activeDot={{ r: 3.5, fill: 'var(--color-accent-600)' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category breakdown */}
        <div className="mt-3 pt-3 border-t border-separator-border grid grid-cols-3 gap-2 text-center">
          {(['现场部署', '架构联调', '故障排障'] as const).map((cat) => {
            const hrs = tasks
              .filter((t) => t.category === cat)
              .reduce((sum, t) => sum + t.hours, 0);
            return (
              <div key={cat} className="bg-background-secondary-default rounded-lg py-2 px-1">
                <div className="text-sm font-semibold font-mono-tabular text-text-primary">
                  {hrs}h
                </div>
                <div className="text-[11px] text-text-tertiary mt-0.5">{cat}</div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
});
