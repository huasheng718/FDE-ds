import React, { useMemo, useState } from 'react';
import {
  Bot,
  Calendar,
  Compass,
  FilePlus2,
  RefreshCw,
  Users,
  X,
  Search,
} from 'lucide-react';
import { InputBase } from '@/components/base/input/input';
import {
  AiAgentWorker,
  DailyReportEntry,
  FdeMember,
  FdeProject,
  OpenGlobalContextMenuFn,
  PerspectiveMode,
  SelectedEntity,
} from '../types/fde';
import { MoleCharacterSvg } from './MoleCharacterSvg';
import { AgentBeeSvg } from './AgentBeeSvg';

interface DailyReportsViewProps {
  reports: DailyReportEntry[];
  members: FdeMember[];
  aiAgents: AiAgentWorker[];
  projects: FdeProject[];
  onOpenReportModal: () => void;
  onGenerateAiAgentReports: () => void;
  onLocateInCockpit: (entity: SelectedEntity, perspective: PerspectiveMode) => void;
  onOpenContextMenu: OpenGlobalContextMenuFn;
  onNotify?: (text: string) => void;
}

type HeatmapScope = 'all' | 'member' | 'agent';

interface CalendarDayCell {
  iso: string;
  month: number; // 0-11
  dayOfMonth: number;
  weekdayIndex: number; // 0=Mon .. 6=Sun
  inYear: boolean;
}

const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];
const MONTH_LABELS = [
  '1月',
  '2月',
  '3月',
  '4月',
  '5月',
  '6月',
  '7月',
  '8月',
  '9月',
  '10月',
  '11月',
  '12月',
];

function buildYearCalendarWeeks(year: number): {
  weeks: CalendarDayCell[][];
  monthStartCols: Array<{ month: number; colIndex: number }>;
} {
  const jan1 = new Date(Date.UTC(year, 0, 1));
  const dec31 = new Date(Date.UTC(year, 11, 31));
  // Convert JS getUTCDay (0=Sun..6=Sat) to Monday-first (0=Mon..6=Sun)
  const jan1Weekday = (jan1.getUTCDay() + 6) % 7;
  const gridStart = new Date(jan1);
  gridStart.setUTCDate(jan1.getUTCDate() - jan1Weekday);

  const dec31Weekday = (dec31.getUTCDay() + 6) % 7;
  const gridEnd = new Date(dec31);
  gridEnd.setUTCDate(dec31.getUTCDate() + (6 - dec31Weekday));

  const weeks: CalendarDayCell[][] = [];
  const monthStartCols: Array<{ month: number; colIndex: number }> = [];
  const seenMonths = new Set<number>();

  let curWeek: CalendarDayCell[] = [];
  for (let d = new Date(gridStart); d <= gridEnd; d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    const inYear = d.getUTCFullYear() === year;
    const month = d.getUTCMonth();
    const weekdayIndex = (d.getUTCDay() + 6) % 7;

    if (inYear && !seenMonths.has(month)) {
      seenMonths.add(month);
      monthStartCols.push({ month, colIndex: weeks.length });
    }

    curWeek.push({
      iso,
      month,
      dayOfMonth: d.getUTCDate(),
      weekdayIndex,
      inYear,
    });

    if (curWeek.length === 7) {
      weeks.push(curWeek);
      curWeek = [];
    }
  }
  if (curWeek.length > 0) weeks.push(curWeek);

  return { weeks, monthStartCols };
}

function getHeatCellColor(count: number, scope: HeatmapScope, isIndividual: boolean): string {
  if (count === 0) return 'bg-background-tertiary-default border-border-button-default/70';

  if (scope === 'agent') {
    if (isIndividual) return 'bg-chart-9-active border-chart-9-active';
    if (count === 1) return 'bg-chart-9/30 border-chart-9/50';
    if (count === 2) return 'bg-chart-9/60 border-chart-9/80';
    if (count === 3) return 'bg-chart-9/80 border-chart-9';
    return 'bg-chart-9 border-chart-9-active';
  }

  if (isIndividual) {
    return count >= 2
      ? 'bg-accent-700 border-accent-800'
      : 'bg-accent-500 border-accent-600';
  }

  if (count <= 2) return 'bg-accent-200 border-accent-300';
  if (count <= 5) return 'bg-accent-400 border-accent-500';
  if (count <= 8) return 'bg-accent-600 border-accent-700';
  return 'bg-accent-900 border-accent-950';
}

export function DailyReportsView({
  reports,
  members,
  aiAgents,
  projects,
  onOpenReportModal,
  onGenerateAiAgentReports,
  onLocateInCockpit,
  onOpenContextMenu,
  onNotify,
}: DailyReportsViewProps) {
  const [heatmapScope, setHeatmapScope] = useState<HeatmapScope>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(20);

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const agentMap = useMemo(() => new Map(aiAgents.map((a) => [a.id, a])), [aiAgents]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const calendar2026 = useMemo(() => buildYearCalendarWeeks(2026), []);

  const resolveAuthor = (rep: DailyReportEntry) => {
    const isAgent = rep.authorType === 'agent' || agentMap.has(rep.memberId);
    if (isAgent) {
      const ag = agentMap.get(rep.memberId);
      return {
        isAgent: true,
        name: ag?.name ?? 'AI Agent',
        subtitle: ag ? `${ag.role} · ${ag.code}` : 'AI Agent',
        agent: ag,
        member: undefined,
      };
    }
    const mb = memberMap.get(rep.memberId);
    return {
      isAgent: false,
      name: mb?.name ?? '未知成员',
      subtitle: mb?.role ?? 'FDE',
      agent: undefined,
      member: mb,
    };
  };

  // Reports filtered by scope + specific owner (drives BOTH heatmap & stats)
  const scopedReports = useMemo(() => {
    return reports.filter((r) => {
      const isAgent = r.authorType === 'agent' || agentMap.has(r.memberId);
      if (heatmapScope === 'member' && isAgent) return false;
      if (heatmapScope === 'agent' && !isAgent) return false;
      if (ownerFilter !== 'all') {
        const [fType, fId] = ownerFilter.split('::');
        if (fType === 'agent' && (!isAgent || r.memberId !== fId)) return false;
        if (fType === 'member' && (isAgent || r.memberId !== fId)) return false;
      }
      return true;
    });
  }, [reports, heatmapScope, ownerFilter, agentMap]);

  // Aggregate per-date counts & breakdown for 2026 heatmap
  const dailyBucketMap = useMemo(() => {
    const map = new Map<
      string,
      {
        total: number;
        humanCount: number;
        agentCount: number;
        names: string[];
      }
    >();
    for (const r of scopedReports) {
      if (!r.date.startsWith('2026-')) continue;
      const isAgent = r.authorType === 'agent' || agentMap.has(r.memberId);
      const name = isAgent
        ? agentMap.get(r.memberId)?.name ?? 'AI Agent'
        : memberMap.get(r.memberId)?.name ?? '成员';
      const existing = map.get(r.date);
      if (existing) {
        existing.total += 1;
        if (isAgent) existing.agentCount += 1;
        else existing.humanCount += 1;
        if (!existing.names.includes(name)) existing.names.push(name);
      } else {
        map.set(r.date, {
          total: 1,
          humanCount: isAgent ? 0 : 1,
          agentCount: isAgent ? 1 : 0,
          names: [name],
        });
      }
    }
    return map;
  }, [scopedReports, agentMap, memberMap]);

  // Summary metrics across 2026
  const summaryStats = useMemo(() => {
    const total2026 = reports.filter((r) => r.date.startsWith('2026-'));
    const humanTotal = total2026.filter(
      (r) => !(r.authorType === 'agent' || agentMap.has(r.memberId)),
    ).length;
    const agentTotal = total2026.length - humanTotal;

    let activeDays = 0;
    let peakCount = 0;
    let peakDate = '';
    for (const [dateStr, bucket] of dailyBucketMap.entries()) {
      if (bucket.total > 0) activeDays += 1;
      if (bucket.total > peakCount) {
        peakCount = bucket.total;
        peakDate = dateStr;
      }
    }

    const todayReports = reports.filter((r) => r.date === '2026-12-06');
    const todayHumans = todayReports.filter(
      (r) => !(r.authorType === 'agent' || agentMap.has(r.memberId)),
    ).length;
    const todayAgents = todayReports.length - todayHumans;

    return {
      totalAll: total2026.length,
      humanTotal,
      agentTotal,
      activeDays,
      peakCount,
      peakDate,
      todayHumans,
      todayAgents,
    };
  }, [reports, dailyBucketMap, agentMap]);

  // Ledger list filtered further by clicked heatmap date + text search
  const filteredLedgerReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedReports.filter((r) => {
      if (selectedDate && r.date !== selectedDate) return false;
      if (!q) return true;
      const author = resolveAuthor(r);
      const proj = projectMap.get(r.projectId);
      return (
        author.name.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        (proj?.name.toLowerCase().includes(q) ?? false) ||
        r.date.includes(q)
      );
    });
  }, [scopedReports, selectedDate, searchQuery, projectMap]);

  const inspectDate = hoveredDate ?? selectedDate ?? '2026-12-06';
  const inspectBucket = dailyBucketMap.get(inspectDate);
  const inspectWeekdayLabel = useMemo(() => {
    const d = new Date(`${inspectDate}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return '';
    return `周${WEEKDAY_LABELS[(d.getUTCDay() + 6) % 7]}`;
  }, [inspectDate]);

  const visibleLedgerReports = selectedDate
    ? filteredLedgerReports
    : filteredLedgerReports.slice(0, visibleLimit);

  return (
    <div className="space-y-4" data-testid="daily-reports-view">
      {/* 4-Column Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-background-primary-default border border-border-button-default rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-border-button-default">
        <div className="p-4">
          <div className="text-xs text-text-tertiary">2026 年度日报总数</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-text-primary">
              {summaryStats.totalAll} 份
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              人 {summaryStats.humanTotal} · AI {summaryStats.agentTotal}
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">活跃提交天数（当前筛选）</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-accent-700">
              {summaryStats.activeDays} 天
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              峰值 {summaryStats.peakCount} 份/日
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">今日提交情况 (12-06)</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-text-primary">
              {summaryStats.todayHumans + summaryStats.todayAgents} 份
            </span>
            <span className="text-xs font-mono-tabular text-status-purple-text font-medium">
              人类 {summaryStats.todayHumans}/{members.length} · AI {summaryStats.todayAgents}/
              {aiAgents.length}
            </span>
          </div>
        </div>

        <div className="p-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs text-text-tertiary">AI 员工日报联动</div>
            <div className="mt-1.5 text-sm font-semibold text-text-primary truncate">
              蜂一 — 蜂四自动述职
            </div>
          </div>
          <button
            type="button"
            data-testid="generate-ai-reports-btn"
            onClick={onGenerateAiAgentReports}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-status-purple-text bg-status-purple-background/40 hover:bg-status-purple-background/60 border border-status-purple-background rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>AI 生成今日日报</span>
          </button>
        </div>
      </div>

      {/* 2026 Annual Calendar Heatmap Card */}
      <section
        className="bg-background-primary-default border border-border-button-default rounded-xl p-5 space-y-4"
        data-testid="annual-report-heatmap"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-text-primary flex items-center gap-2">
            <Calendar className="w-4 h-4 text-accent-600" />
            <span>2026 年度日报提交热力图</span>
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-1 p-1 bg-background-tertiary-default rounded-lg"
              role="tablist"
              aria-label="热力图成员类型筛选"
            >
              {(
                [
                  { id: 'all', label: '全部成员', icon: Users },
                  { id: 'member', label: '人类 FDE', icon: Users },
                  { id: 'agent', label: 'AI 员工', icon: Bot },
                ] as const
              ).map((tab) => {
                const active = heatmapScope === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setHeatmapScope(tab.id);
                      setOwnerFilter('all');
                    }}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-background-primary-default text-text-primary shadow-xs'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <select
              aria-label="按具体成员或 AI 员工筛选热力图"
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs text-text-secondary bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
            >
              <option value="all">全部人员与 AI 员工</option>
              {heatmapScope !== 'agent' && (
                <optgroup label="人类 FDE">
                  {members.map((m) => (
                    <option key={m.id} value={`member::${m.id}`}>
                      {m.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {heatmapScope !== 'member' && (
                <optgroup label="AI Agent 员工">
                  {aiAgents.map((a) => (
                    <option key={a.id} value={`agent::${a.id}`}>
                      {a.name} · {a.role}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
        </div>

        {/* Calendar Grid */}
        <div className="overflow-x-auto pb-1">
          <div className="w-full min-w-[680px]">
            {/* Month Labels */}
            <div className="flex items-center gap-1.5 mb-1.5">
              <div className="w-5 pr-1 shrink-0" aria-hidden="true" />
              <div
                className="flex-1 grid gap-[3px] h-4 text-[11px] font-mono-tabular text-text-tertiary"
                style={{
                  gridTemplateColumns: `repeat(${calendar2026.weeks.length}, minmax(0, 1fr))`,
                }}
              >
                {calendar2026.monthStartCols.map(({ month, colIndex }) => {
                  const spanCols = Math.max(
                    1,
                    Math.min(3, calendar2026.weeks.length - colIndex),
                  );
                  return (
                    <span
                      key={month}
                      className="whitespace-nowrap leading-4 justify-self-start"
                      style={{
                        gridColumn: `${colIndex + 1} / span ${spanCols}`,
                        gridRow: 1,
                      }}
                    >
                      {MONTH_LABELS[month]}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="flex items-stretch gap-1.5">
              {/* Weekday Labels (Mon..Sun) */}
              <div className="grid grid-rows-7 gap-[3px] pr-1 text-[10px] text-text-tertiary font-mono-tabular select-none w-5 shrink-0">
                {WEEKDAY_LABELS.map((wd, idx) => (
                  <div key={wd} className="flex items-center justify-end leading-none">
                    {idx % 2 === 0 ? wd : ''}
                  </div>
                ))}
              </div>

              {/* 53 Weeks Columns */}
              <div
                className="flex-1 grid gap-[3px]"
                style={{
                  gridTemplateColumns: `repeat(${calendar2026.weeks.length}, minmax(0, 1fr))`,
                }}
              >
                {calendar2026.weeks.map((week, wIdx) => (
                  <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                    {week.map((cell) => {
                      if (!cell.inYear) {
                        return (
                          <div
                            key={cell.iso}
                            className="w-full aspect-square max-h-[22px] rounded-[2px] bg-transparent"
                            aria-hidden="true"
                          />
                        );
                      }
                      const bucket = dailyBucketMap.get(cell.iso);
                      const count = bucket?.total ?? 0;
                      const isSelected = selectedDate === cell.iso;
                      const isToday = cell.iso === '2026-12-06';
                      const colorClass = getHeatCellColor(
                        count,
                        heatmapScope,
                        ownerFilter !== 'all',
                      );
                      return (
                        <button
                          key={cell.iso}
                          type="button"
                          aria-pressed={isSelected}
                          data-heatmap-date={cell.iso}
                          data-heatmap-count={count}
                          onMouseEnter={() => setHoveredDate(cell.iso)}
                          onMouseLeave={() => setHoveredDate(null)}
                          onClick={() =>
                            setSelectedDate((prev) =>
                              prev === cell.iso ? null : cell.iso,
                            )
                          }
                          title={`${cell.iso} · ${count} 份`}
                          aria-label={`${cell.iso} 提交 ${count} 份`}
                          className={`w-full aspect-square max-h-[22px] rounded-[2px] border transition-transform hover:scale-110 hover:relative hover:z-10 cursor-pointer ${colorClass} ${
                            isSelected
                              ? 'ring-2 ring-accent-600 ring-offset-1'
                              : isToday
                              ? 'ring-1 ring-chart-8'
                              : ''
                          }`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Heatmap Status Inspection & Legend */}
        <div className="pt-3 border-t border-separator-border flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-text-secondary min-w-0">
            <span className="font-mono-tabular font-semibold text-text-primary">
              {inspectDate} ({inspectWeekdayLabel})
            </span>
            <span className="text-text-tertiary">·</span>
            {inspectBucket && inspectBucket.total > 0 ? (
              <span className="truncate">
                提交 <span className="font-mono-tabular font-semibold">{inspectBucket.total}</span> 份
                <span className="text-text-tertiary ml-1.5 font-mono-tabular">
                  (人类 {inspectBucket.humanCount} · AI {inspectBucket.agentCount})
                </span>
                <span className="text-text-tertiary ml-2">
                  ：{inspectBucket.names.join('、')}
                </span>
              </span>
            ) : (
              <span className="text-text-tertiary">当日暂无提交记录</span>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-text-tertiary shrink-0">
            <span>少</span>
            <span className="w-3 h-3 rounded-[2px] bg-background-tertiary-default border border-border-button-default/70" />
            <span
              className={`w-3 h-3 rounded-[2px] border ${
                heatmapScope === 'agent'
                  ? 'bg-chart-9/30 border-chart-9/50'
                  : 'bg-accent-200 border-accent-300'
              }`}
            />
            <span
              className={`w-3 h-3 rounded-[2px] border ${
                heatmapScope === 'agent'
                  ? 'bg-chart-9/60 border-chart-9/80'
                  : 'bg-accent-400 border-accent-500'
              }`}
            />
            <span
              className={`w-3 h-3 rounded-[2px] border ${
                heatmapScope === 'agent'
                  ? 'bg-chart-9/80 border-chart-9'
                  : 'bg-accent-600 border-accent-700'
              }`}
            />
            <span
              className={`w-3 h-3 rounded-[2px] border ${
                heatmapScope === 'agent'
                  ? 'bg-chart-9 border-chart-9-active'
                  : 'bg-accent-900 border-accent-950'
              }`}
            />
            <span>多</span>
          </div>
        </div>
      </section>

      {/* Daily Reports Ledger */}
      <div className="bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border-button-default flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-base font-semibold text-text-primary">
              {selectedDate ? `${selectedDate} 日报明细` : '团队与 AI 员工日报台账'}
            </h2>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              {filteredLedgerReports.length} 份
            </span>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-text-secondary bg-background-tertiary-default hover:bg-background-secondary-hover rounded-md cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>清除日期筛选</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <InputBase
              type="text"
              size="small"
              aria-label="搜索日报内容"
              leadingIcon={Search}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索姓名、AI 员工、项目、摘要..."
              fieldClassName="w-52"
            />

            <button
              type="button"
              onClick={onOpenReportModal}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>录入日报</span>
            </button>
          </div>
        </div>

        {visibleLedgerReports.length === 0 ? (
          <div className="py-12 text-center text-xs text-text-tertiary">
            当前筛选条件下暂无日报记录
          </div>
        ) : (
          <div className="divide-y divide-separator-border">
            {visibleLedgerReports.map((rep) => {
              const author = resolveAuthor(rep);
              const proj = projectMap.get(rep.projectId);
              return (
                <div
                  key={rep.id}
                  data-report-id={rep.id}
                  onContextMenu={(e) => {
                    onOpenContextMenu(e, {
                      subtitle: `${rep.date} ${rep.time} · ${proj?.name ?? '全局协同'}`,
                      title: `${author.name} 的工作日报`,
                      actions: [
                        ...(author.isAgent && author.agent
                          ? [
                              {
                                id: 'report-locate-agent',
                                label: '在 2.5D 驾驶舱定位 AI 工位',
                                tone: 'primary' as const,
                                onSelect: () =>
                                  onLocateInCockpit(
                                    { type: 'agent', id: author.agent!.id },
                                    'isometric',
                                  ),
                              },
                            ]
                          : proj
                          ? [
                              {
                                id: 'report-locate-project',
                                label: '在 2.5D 驾驶舱定位项目',
                                tone: 'primary' as const,
                                onSelect: () =>
                                  onLocateInCockpit(
                                    { type: 'project', id: proj.id },
                                    'isometric',
                                  ),
                              },
                            ]
                          : []),
                        {
                          id: 'report-filter-date',
                          label:
                            selectedDate === rep.date
                              ? '取消当日筛选'
                              : `仅看 ${rep.date} 日报`,
                          onSelect: () =>
                            setSelectedDate((prev) =>
                              prev === rep.date ? null : rep.date,
                            ),
                        },
                        {
                          id: 'report-open-modal',
                          label: '录入新工作日报',
                          onSelect: onOpenReportModal,
                        },
                        {
                          id: 'report-copy-summary',
                          label: '复制日报摘要',
                          dividerBefore: true,
                          onSelect: () => {
                            const text = `[${rep.date}] ${author.name}：${rep.summary}`;
                            if (typeof navigator !== 'undefined' && navigator.clipboard) {
                              void navigator.clipboard.writeText(text);
                            }
                            onNotify?.(`已复制 ${author.name} 的 ${rep.date} 日报摘要`);
                          },
                        },
                      ],
                    });
                  }}
                  className="p-4 hover:bg-background-secondary-default/70 transition-colors cursor-context-menu"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {author.isAgent && author.agent ? (
                        <div className="bg-status-purple-background/40 rounded-lg p-0.5 border border-status-purple-background/80 shrink-0">
                          <AgentBeeSvg
                            variant={author.agent.variant}
                            status={author.agent.status}
                            size={28}
                            animated={false}
                          />
                        </div>
                      ) : author.member ? (
                        <MoleCharacterSvg
                          variant={author.member.moleVariant}
                          status="nominal"
                          size={30}
                        />
                      ) : null}
                      <div>
                        <div className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
                          <span>{author.name}</span>
                          {author.isAgent && (
                            <span className="text-[11px] font-medium text-status-purple-text">
                              · AI 员工
                            </span>
                          )}
                          <span className="text-text-tertiary">·</span>
                          <span>{proj?.name ?? '全局协同'}</span>
                        </div>
                        <div className="text-[11px] text-text-tertiary font-mono-tabular">
                          {rep.date} {rep.time} · +{rep.monthlyGoalDelta}%
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        author.isAgent && author.agent
                          ? onLocateInCockpit(
                              { type: 'agent', id: author.agent.id },
                              'isometric',
                            )
                          : proj &&
                            onLocateInCockpit(
                              { type: 'project', id: proj.id },
                              'isometric',
                            )
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent-600 hover:text-accent-700 cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>{author.isAgent ? 'AI 工位定位' : '驾驶舱定位'}</span>
                    </button>
                  </div>

                  <p className="mt-2 text-xs text-text-secondary leading-relaxed">{rep.summary}</p>

                  {(rep.risks.length > 0 ||
                    rep.todos.length > 0 ||
                    rep.knowledgeDocs.length > 0) && (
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
                  )}
                </div>
              );
            })}
          </div>
        )}

        {!selectedDate && filteredLedgerReports.length > visibleLimit && (
          <div className="px-5 py-3 border-t border-separator-border bg-background-secondary-default/60 flex items-center justify-between text-xs">
            <span className="text-text-tertiary font-mono-tabular">
              当前显示 {visibleLedgerReports.length} / {filteredLedgerReports.length} 份
            </span>
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + 30)}
              className="px-3 py-1.5 font-medium text-accent-600 hover:bg-accent-50 rounded-md cursor-pointer"
            >
              加载更多历史日报
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
