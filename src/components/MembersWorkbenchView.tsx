import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Award,
  BookOpen,
  Bot,
  Briefcase,
  CheckSquare,
  Compass,
  FileText,
  Gem,
  GraduationCap,
  History,
  MessageSquarePlus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Square,
  Target,
  TrendingUp,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react';
import {
  AiAgentWorker,
  AuthUser,
  CrystalAcquisitionRecord,
  CrystalSourceType,
  DispatchRecord,
  DossierEvaluationItem,
  EmploymentStatus,
  FdeGroup,
  FdeProject,
  KnowledgeCategory,
  KnowledgeLayerId,
  KnowledgeTowerLayer,
  MemberDossier,
  MoleVariant,
  OpenGlobalContextMenuFn,
  PerspectiveMode,
  SelectedEntity,
  WorkGoal,
  WorkMode,
} from '../types/fde';
import { FDE_RANK_SYSTEM, TRAINING_SYSTEM_TRACKS } from '../config/workspaceConfig';
import { AI_AGENT_STATUS_META, MemberMetrics } from '../utils/fdeMetrics';
import {
  CHINA_MOBILE_HINT,
  isValidChinaMobile,
  normalizeChinaMobile,
} from '../utils/phone';
import { MoleCharacterSvg } from './MoleCharacterSvg';
import { AgentBeeSvg } from './AgentBeeSvg';
import { DispatchLogsView } from './SecondaryWorkbenchViews';
import { AccountApprovalPanel } from './AccountApprovalPanel';

export type MembersSubTab = 'profiles' | 'training' | 'dossier' | 'logs';

export interface RegisterMemberPayload {
  name: string;
  teamGroup: FdeGroup;
  role: string;
  specialty: string;
  mode: WorkMode;
  capacityHours: number;
  employmentStatus: EmploymentStatus;
  joinedDate: string;
  resignedDate?: string;
  currentRank: string;
  mentorName: string;
  moleVariant: MoleVariant;
  enableProbation: boolean;
  /** Login phone to pre-register together with the member profile (required for active members). */
  phone?: string;
  email?: string;
}

const MOLE_VARIANT_OPTIONS: Array<{ value: MoleVariant; label: string }> = [
  { value: 'sapper', label: '护目工兵鼹' },
  { value: 'foreman', label: '探灯工头鼹' },
  { value: 'scholar', label: '蓝图学者鼹' },
  { value: 'driller', label: '重装钻机鼹' },
  { value: 'sonar', label: '声呐勘探鼹' },
  { value: 'laser', label: '激光精炼鼹' },
  { value: 'cart', label: '机动矿车鼹' },
];

interface MembersWorkbenchViewProps {
  currentUser: AuthUser;
  memberMetrics: MemberMetrics[];
  aiAgents: AiAgentWorker[];
  projects: FdeProject[];
  goals: WorkGoal[];
  dossiers: MemberDossier[];
  knowledgeLayers: KnowledgeTowerLayer[];
  dispatchLogs: DispatchRecord[];
  onRegisterMember: (payload: RegisterMemberPayload) => Promise<void>;
  onUpdateMemberStatus: (
    memberId: string,
    status: EmploymentStatus,
    resignedDate?: string,
  ) => void;
  onToggleStudyItem: (memberId: string, itemId: string) => void;
  onAddStudyItem: (
    memberId: string,
    payload: { title: string; sourceCategory: KnowledgeCategory; dueLabel: string },
  ) => void;
  onTogglePracticalItem: (memberId: string, itemId: string) => void;
  onAddPracticalItem: (
    memberId: string,
    payload: {
      title: string;
      projectId?: string;
      acceptanceCriteria: string;
      dueLabel: string;
    },
  ) => void;
  onAddEvaluation: (
    memberId: string,
    payload: Omit<DossierEvaluationItem, 'id'>,
  ) => void;
  onAddCrystalRecord: (
    memberId: string,
    payload: Omit<CrystalAcquisitionRecord, 'id'>,
  ) => void;
  onUpdateDossierRank: (
    memberId: string,
    patch: Partial<Pick<MemberDossier, 'currentRank' | 'targetRank' | 'targetPromotionWindow' | 'specialtyDirection'>>,
  ) => void;
  onLocateInCockpit: (entity: SelectedEntity, perspective: PerspectiveMode) => void;
  onOpenDispatch: (opts?: { taskId?: string; toMemberId?: string; reason?: string }) => void;
  onRunAiAgentCycle: (agentId: string) => void;
  onToggleAiAgentStatus: (agentId: string) => void;
  onRevertDispatch: (recordId: string) => void;
  onNavigateView: (view: 'goals' | 'knowledge') => void;
  onOpenContextMenu: OpenGlobalContextMenuFn;
}

const RATING_TEXT_COLOR: Record<DossierEvaluationItem['rating'], string> = {
  超出预期: 'text-state-success-text',
  符合预期: 'text-accent-700',
  待加强: 'text-status-yellow-text',
};

const CRYSTAL_SOURCE_TYPES: CrystalSourceType[] = [
  '知识入库',
  '日报沉淀',
  '项目复盘',
  '跨区协防',
];

export function MembersWorkbenchView({
  currentUser,
  memberMetrics,
  aiAgents,
  projects,
  goals,
  dossiers,
  knowledgeLayers,
  dispatchLogs,
  onRegisterMember,
  onUpdateMemberStatus,
  onToggleStudyItem,
  onAddStudyItem,
  onTogglePracticalItem,
  onAddPracticalItem,
  onAddEvaluation,
  onAddCrystalRecord,
  onUpdateDossierRank,
  onLocateInCockpit,
  onOpenDispatch,
  onRunAiAgentCycle,
  onToggleAiAgentStatus,
  onRevertDispatch,
  onNavigateView,
  onOpenContextMenu,
}: MembersWorkbenchViewProps) {
  const [activeTab, setActiveTab] = useState<MembersSubTab>('profiles');
  const [groupFilter, setGroupFilter] = useState<
    'ALL' | '业务 BP 组' | 'AI 项目组' | 'AI Agent'
  >('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | EmploymentStatus>('ALL');
  const [selectedDossierMemberId, setSelectedDossierMemberId] = useState<string>(
    dossiers[0]?.memberId ?? memberMetrics[0]?.member.id ?? 'fde-cunzhong',
  );

  // Register new member modal state
  const todayStr = new Date().toISOString().slice(0, 10);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [regName, setRegName] = useState('');
  const [regGroup, setRegGroup] = useState<FdeGroup>('业务 BP 组');
  const [regRole, setRegRole] = useState('');
  const [regSpecialty, setRegSpecialty] = useState('');
  const [regMode, setRegMode] = useState<WorkMode>('现场驻场');
  const [regCapacityHours, setRegCapacityHours] = useState(40);
  const [regStatus, setRegStatus] = useState<EmploymentStatus>('active');
  const [regJoinedDate, setRegJoinedDate] = useState(todayStr);
  const [regResignedDate, setRegResignedDate] = useState(todayStr);
  const [regRank, setRegRank] = useState(
    `${FDE_RANK_SYSTEM[0].code} · ${FDE_RANK_SYSTEM[0].name}`,
  );
  const [regMentor, setRegMentor] = useState('明安');
  const [regMoleVariant, setRegMoleVariant] = useState<MoleVariant>('sapper');
  const [regEnableProbation, setRegEnableProbation] = useState(true);
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regError, setRegError] = useState<string | null>(null);
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [accountsRefreshKey, setAccountsRefreshKey] = useState(0);
  const canManageAccounts =
    currentUser.role === 'admin' || currentUser.role === 'lead';

  // Inline forms for 一人一档
  const [showStudyForm, setShowStudyForm] = useState(false);
  const [newStudyTitle, setNewStudyTitle] = useState('');
  const [newStudyCategory, setNewStudyCategory] = useState<KnowledgeCategory>('学习库');
  const [newStudyDue, setNewStudyDue] = useState('12-20');

  const [showPracticalForm, setShowPracticalForm] = useState(false);
  const [newPracticalTitle, setNewPracticalTitle] = useState('');
  const [newPracticalProjectId, setNewPracticalProjectId] = useState<string>(
    projects[0]?.id ?? '',
  );
  const [newPracticalCriteria, setNewPracticalCriteria] = useState('');
  const [newPracticalDue, setNewPracticalDue] = useState('12-25');

  const [showEvalForm, setShowEvalForm] = useState(false);
  const [newEvalStage, setNewEvalStage] = useState('12月阶段评估');
  const [newEvalEvaluator, setNewEvalEvaluator] = useState('导师 / 团队负责人');
  const [newEvalRating, setNewEvalRating] =
    useState<DossierEvaluationItem['rating']>('符合预期');
  const [newEvalComment, setNewEvalComment] = useState('');
  const [newEvalReflection, setNewEvalReflection] = useState('');

  const [showCrystalForm, setShowCrystalForm] = useState(false);
  const [newCrystalTitle, setNewCrystalTitle] = useState('');
  const [newCrystalAmount, setNewCrystalAmount] = useState(1);
  const [newCrystalSource, setNewCrystalSource] =
    useState<CrystalSourceType>('知识入库');
  const [newCrystalLayerId, setNewCrystalLayerId] = useState<KnowledgeLayerId>(
    knowledgeLayers[0]?.id ?? 'tech-docs',
  );
  const [newCrystalProjectId, setNewCrystalProjectId] = useState<string>(
    projects[0]?.id ?? '',
  );
  const [newCrystalNote, setNewCrystalNote] = useState('');

  const memberOptions = useMemo(
    () =>
      memberMetrics.map((m) => ({
        id: m.member.id,
        name: m.member.name,
        teamGroup: m.member.teamGroup,
      })),
    [memberMetrics],
  );

  const dossierMap = useMemo(
    () => new Map(dossiers.map((d) => [d.memberId, d])),
    [dossiers],
  );
  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );
  const layerMap = useMemo(
    () => new Map(knowledgeLayers.map((l) => [l.id, l])),
    [knowledgeLayers],
  );

  const activeMetric =
    memberMetrics.find((m) => m.member.id === selectedDossierMemberId) ??
    memberMetrics[0];
  const activeDossier =
    dossierMap.get(activeMetric?.member.id ?? '') ?? dossiers[0];

  const activeCrystalRecords = useMemo(
    () => activeDossier?.crystalRecords ?? [],
    [activeDossier],
  );
  const totalCrystalsEarned = useMemo(
    () => activeCrystalRecords.reduce((sum, rec) => sum + rec.crystals, 0),
    [activeCrystalRecords],
  );
  const topCrystalFloor = useMemo(() => {
    const counts = new Map<string, number>();
    activeCrystalRecords.forEach((rec) => {
      counts.set(rec.layerLabel, (counts.get(rec.layerLabel) ?? 0) + rec.crystals);
    });
    let best = '—';
    let bestVal = 0;
    counts.forEach((val, label) => {
      if (val > bestVal) {
        best = label;
        bestVal = val;
      }
    });
    return best;
  }, [activeCrystalRecords]);

  const activeMemberGoals = useMemo(() => {
    if (!activeMetric) return [];
    return goals.filter(
      (g) => g.ownerType === 'member' && g.ownerId === activeMetric.member.id,
    );
  }, [goals, activeMetric]);

  const openMemberDossier = (memberId: string) => {
    setSelectedDossierMemberId(memberId);
    setActiveTab('dossier');
    setShowStudyForm(false);
    setShowPracticalForm(false);
    setShowEvalForm(false);
    setShowCrystalForm(false);
  };

  const activeHumanMetrics = useMemo(
    () => memberMetrics.filter((m) => m.member.employmentStatus !== 'resigned'),
    [memberMetrics],
  );
  const activeBpCount = useMemo(
    () => activeHumanMetrics.filter((m) => m.member.teamGroup === '业务 BP 组').length,
    [activeHumanMetrics],
  );
  const activeAiCount = useMemo(
    () => activeHumanMetrics.filter((m) => m.member.teamGroup === 'AI 项目组').length,
    [activeHumanMetrics],
  );
  const resignedCount = memberMetrics.length - activeHumanMetrics.length;

  const filteredHumans = useMemo(() => {
    if (groupFilter === 'AI Agent') return [];
    return memberMetrics.filter((m) => {
      if (groupFilter !== 'ALL' && m.member.teamGroup !== groupFilter) {
        return false;
      }
      const empStatus: EmploymentStatus = m.member.employmentStatus ?? 'active';
      if (statusFilter !== 'ALL' && empStatus !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [memberMetrics, groupFilter, statusFilter]);

  const showAgents =
    (groupFilter === 'ALL' || groupFilter === 'AI Agent') &&
    statusFilter !== 'resigned';
  const showHumans = groupFilter !== 'AI Agent';

  const handleRegisterMemberSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (regSubmitting) return;
    const name = regName.trim();
    const role = regRole.trim();
    if (!name || !role) {
      setRegError('请填写成员姓名与岗位角色。');
      return;
    }
    const phone = normalizeChinaMobile(regPhone);
    const email = regEmail.trim().toLowerCase();
    if (regStatus !== 'resigned' && !isValidChinaMobile(phone)) {
      setRegError(`请输入有效的登录手机号（${CHINA_MOBILE_HINT}）`);
      return;
    }
    setRegSubmitting(true);
    setRegError(null);
    try {
      await onRegisterMember({
        name,
        teamGroup: regGroup,
        role,
        specialty: regSpecialty.trim() || '端到端交付 · 业务架构协同',
        mode: regMode,
        capacityHours: Math.max(8, Math.min(60, Number(regCapacityHours) || 40)),
        employmentStatus: regStatus,
        joinedDate: regJoinedDate || todayStr,
        resignedDate:
          regStatus === 'resigned' ? regResignedDate || todayStr : undefined,
        currentRank: regRank,
        mentorName: regMentor.trim() || '明安',
        moleVariant: regMoleVariant,
        enableProbation: regStatus === 'active' && regEnableProbation,
        phone: regStatus === 'resigned' ? undefined : phone,
        email: email || undefined,
      });
      setRegName('');
      setRegRole('');
      setRegSpecialty('');
      setRegPhone('');
      setRegEmail('');
      setRegError(null);
      setRegStatus('active');
      setAccountsRefreshKey((key) => key + 1);
      setRegisterModalOpen(false);
      setActiveTab('profiles');
      setGroupFilter('ALL');
      setStatusFilter('ALL');
    } catch (error) {
      setRegError(
        error instanceof Error ? error.message : '登记成员失败，请稍后重试',
      );
    } finally {
      setRegSubmitting(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="members-workbench-view">
      {/* Top Sub-Tab Bar (成员画像 | 培养体系 | 一人一档 | 调度记录) */}
      <div className="bg-background-primary-default border border-border-button-default rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1 p-1 bg-background-tertiary-default rounded-lg"
          role="tablist"
          aria-label="成员中心子模块"
        >
          {(
            [
              {
                id: 'profiles',
                label: '成员画像',
                icon: Users,
                count: `${activeHumanMetrics.length}+${aiAgents.length}`,
              },
              {
                id: 'training',
                label: '培养体系',
                icon: GraduationCap,
                count: `${FDE_RANK_SYSTEM.length}级`,
              },
              {
                id: 'dossier',
                label: '一人一档',
                icon: UserCheck,
                count: `${dossiers.length}档`,
              },
              {
                id: 'logs',
                label: '调度记录',
                icon: History,
                count: `${dispatchLogs.length}`,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                data-members-tab={tab.id}
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-background-primary-default text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-text-tertiary" />
                <span>{tab.label}</span>
                <span className="font-mono-tabular text-[11px] text-text-tertiary">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-xs text-text-tertiary font-mono-tabular">
            <span>
              在职 BP {activeBpCount} 人 · AI 项目组 {activeAiCount} 人
              {resignedCount > 0 ? ` · 离职 ${resignedCount} 人` : ''} · AI Agent{' '}
              {aiAgents.length} 蜂
            </span>
          </div>
          {canManageAccounts && (
            <button
              type="button"
              data-testid="open-register-member-btn"
              onClick={() => {
                setRegError(null);
                setRegisterModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>登记新成员</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: 成员画像 */}
      {activeTab === 'profiles' && (
        <div className="space-y-4">
          <AccountApprovalPanel
            canManage={canManageAccounts}
            currentUserId={currentUser.id}
            memberOptions={memberOptions}
            refreshKey={accountsRefreshKey}
          />
          <div className="bg-background-primary-default border border-border-button-default rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-xs font-semibold text-text-primary">团队成员</div>
              <div className="flex items-center gap-1 p-0.5 bg-background-tertiary-default rounded-lg">
                {(
                  [
                    { id: 'ALL', label: `全部 (${memberMetrics.length})` },
                    { id: 'active', label: `在职 (${activeHumanMetrics.length})` },
                    { id: 'resigned', label: `离职 (${resignedCount})` },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    data-status-filter={st.id}
                    onClick={() => setStatusFilter(st.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      statusFilter === st.id
                        ? 'bg-background-primary-default text-text-primary shadow-xs'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['ALL', '业务 BP 组', 'AI 项目组', 'AI Agent'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupFilter(g)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    groupFilter === g
                      ? 'bg-accent-600 text-text-white border-accent-600'
                      : 'bg-background-primary-default text-text-secondary border-border-button-default hover:bg-background-secondary-default'
                  }`}
                >
                  {g === 'ALL' ? '全部分组' : g}
                </button>
              ))}
            </div>
          </div>

          {showAgents && (
            <section aria-label="AI Agent 员工工作状态" className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-semibold text-text-secondary flex items-center gap-1.5">
                  <Bot className="w-4 h-4 text-status-purple-text" />
                  <span>AI Agent 员工（{aiAgents.length}）</span>
                </h3>
                <span className="text-[11px] font-mono-tabular text-text-tertiary">
                  在线 {aiAgents.filter((a) => a.status !== 'paused').length} / {aiAgents.length}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
                {aiAgents.map((agent) => {
                  const statusMeta = AI_AGENT_STATUS_META[agent.status];
                  const isPaused = agent.status === 'paused';
                  return (
                    <div
                      key={agent.id}
                      data-entity-type="agent"
                      data-entity-id={agent.id}
                      onContextMenu={(e) => {
                        onOpenContextMenu(e, {
                          subtitle: `${agent.role} · ${agent.code}`,
                          title: agent.name,
                          actions: [
                            {
                              id: 'agent-run-cycle',
                              label: '立即执行一次巡检',
                              tone: 'primary',
                              onSelect: () => onRunAiAgentCycle(agent.id),
                            },
                            {
                              id: 'agent-toggle-status',
                              label: isPaused ? '恢复自动运行' : '暂停自动运行',
                              onSelect: () => onToggleAiAgentStatus(agent.id),
                            },
                            {
                              id: 'agent-locate',
                              label: '在 2.5D 驾驶舱定位',
                              onSelect: () =>
                                onLocateInCockpit(
                                  { type: 'agent', id: agent.id },
                                  'workload',
                                ),
                            },
                          ],
                        });
                      }}
                      className={`bg-background-primary-default border rounded-xl p-4 flex flex-col justify-between ${
                        isPaused ? 'border-border-button-default opacity-85' : 'border-status-purple-background/80'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 pb-3 border-b border-separator-border">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="bg-background-tertiary-default rounded-lg p-1 border border-border-button-default shrink-0">
                              <AgentBeeSvg
                                variant={agent.variant}
                                status={agent.status}
                                size={38}
                                animated={false}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-text-primary truncate">
                                {agent.name}
                              </div>
                              <div className="text-[11px] text-text-tertiary truncate">
                                {agent.role} · {agent.code}
                              </div>
                            </div>
                          </div>
                          <div className="text-right font-mono-tabular shrink-0">
                            <div className={`text-xs font-semibold ${statusMeta.textColor}`}>
                              {statusMeta.label}
                            </div>
                            <div className="text-[11px] text-text-tertiary mt-0.5">
                              {agent.efficiencyPct}%
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-2 text-center bg-background-secondary-default rounded-lg py-2 px-1 font-mono-tabular">
                          <div>
                            <div className="text-sm font-bold text-text-primary">
                              {agent.tasksCompletedToday}
                            </div>
                            <div className="text-[10px] text-text-tertiary">今日处理</div>
                          </div>
                          <div>
                            <div className="text-sm font-bold text-text-primary">
                              {agent.pendingQueue}
                            </div>
                            <div className="text-[10px] text-text-tertiary">队列</div>
                          </div>
                          <div>
                            <div className="text-sm font-bold text-status-cyan-text">
                              {agent.avgLatencySec}s
                            </div>
                            <div className="text-[10px] text-text-tertiary">耗时</div>
                          </div>
                        </div>

                        <p className="mt-3 text-xs text-text-secondary leading-relaxed">
                          {agent.currentJob}
                        </p>
                        {agent.recentOutputs[0] && (
                          <p className="mt-1.5 text-[11px] text-text-tertiary truncate">
                            {agent.recentOutputs[0]}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 pt-3 border-t border-separator-border flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onRunAiAgentCycle(agent.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-text-primary bg-background-tertiary-default hover:bg-background-secondary-hover rounded transition-colors cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>巡检</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleAiAgentStatus(agent.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-text-secondary hover:bg-background-tertiary-default rounded transition-colors cursor-pointer"
                          >
                            {isPaused ? (
                              <>
                                <Play className="w-3 h-3 text-state-success-text" />
                                <span>恢复</span>
                              </>
                            ) : (
                              <>
                                <Pause className="w-3 h-3" />
                                <span>暂停</span>
                              </>
                            )}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onLocateInCockpit({ type: 'agent', id: agent.id }, 'workload')
                          }
                          className="inline-flex items-center gap-1 font-medium text-accent-600 hover:text-accent-700 cursor-pointer whitespace-nowrap"
                        >
                          <Compass className="w-3.5 h-3.5" />
                          <span>驾驶舱定位</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {showHumans && (
            <section aria-label="人类 FDE 成员画像" className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-semibold text-text-secondary">
                  FDE 工程师（{filteredHumans.length}）
                </h3>
              </div>

              {filteredHumans.length === 0 ? (
                <div className="bg-background-primary-default border border-border-button-default rounded-xl p-8 text-center text-xs text-text-tertiary">
                  当前筛选条件下暂无 FDE 成员
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredHumans.map((mm) => {
                    const { member, assignedHours, loadPct, freeHours, tasks, status } = mm;
                    const dossier = dossierMap.get(member.id);
                    const isResigned = member.employmentStatus === 'resigned';
                    const isOver = !isResigned && loadPct > 100;
                    const defaultToday = new Date().toISOString().slice(0, 10);
                    return (
                      <div
                        key={member.id}
                        data-entity-type="member"
                        data-entity-id={member.id}
                        data-employment-status={member.employmentStatus ?? 'active'}
                        data-status={status}
                        data-load-pct={loadPct}
                        onContextMenu={(e) => {
                          onOpenContextMenu(e, {
                            subtitle: `${member.teamGroup} · ${isResigned ? '已离职' : `负荷 ${loadPct}%`}`,
                            title: member.name,
                            actions: [
                              {
                                id: 'member-open-dossier',
                                label: '打开一人一档详情',
                                tone: 'primary',
                                onSelect: () => openMemberDossier(member.id),
                              },
                              ...(!isResigned
                                ? [
                                    {
                                      id: 'member-locate',
                                      label: '在 2.5D 驾驶舱定位',
                                      onSelect: () =>
                                        onLocateInCockpit(
                                          { type: 'member', id: member.id },
                                          'workload',
                                        ),
                                    },
                                  ]
                                : []),
                              ...(tasks[0]
                                ? [
                                    {
                                      id: 'member-dispatch',
                                      label: isResigned
                                        ? '转派名下遗留任务'
                                        : '发起跨区任务调度',
                                      onSelect: () =>
                                        onOpenDispatch({
                                          taskId: tasks[0].id,
                                          reason: isResigned
                                            ? `交接 ${member.name} 遗留任务`
                                            : `跨区调整 ${member.name} 负荷 (${loadPct}%)`,
                                        }),
                                    },
                                  ]
                                : []),
                              {
                                id: 'member-toggle-employment',
                                label: isResigned ? '恢复为在职状态' : '标记为已离职',
                                tone: isResigned ? 'default' : 'danger',
                                dividerBefore: true,
                                onSelect: () =>
                                  onUpdateMemberStatus(
                                    member.id,
                                    isResigned ? 'active' : 'resigned',
                                    isResigned ? undefined : defaultToday,
                                  ),
                              },
                              {
                                id: 'member-go-goals',
                                label: '查看团队目标表',
                                onSelect: () => onNavigateView('goals'),
                              },
                            ],
                          });
                        }}
                        className={`border rounded-xl p-4 flex flex-col justify-between transition-colors ${
                          isResigned
                            ? 'bg-background-secondary-default/80 border-border-button-default opacity-85'
                            : isOver
                            ? 'bg-background-primary-default border-border-error-default/70'
                            : 'bg-background-primary-default border-border-button-default'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2 pb-3 border-b border-separator-border">
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`bg-stone-100 rounded-lg p-1 border border-stone-200 shrink-0 ${
                                  isResigned ? 'grayscale opacity-70' : ''
                                }`}
                              >
                                <MoleCharacterSvg
                                  variant={member.moleVariant}
                                  status={isResigned ? 'nominal' : status}
                                  size={42}
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-text-primary flex flex-wrap items-center gap-1.5">
                                  <span>{member.name}</span>
                                  <span
                                    className={`px-1.5 py-0.5 text-[10px] font-medium rounded border ${
                                      isResigned
                                        ? 'bg-background-secondary-hover/80 text-text-secondary border-border-button-hover'
                                        : 'bg-state-success-base/30 text-state-success-text border-state-success-base'
                                    }`}
                                  >
                                    {isResigned ? '离职' : '在职'}
                                  </span>
                                  <span className="text-[11px] font-mono-tabular font-normal text-text-tertiary">
                                    {dossier?.currentRank.split(' · ')[0] ?? 'FDE'}
                                  </span>
                                </div>
                                <div className="text-xs text-text-tertiary mt-0.5 truncate">
                                  {member.role} · {member.knowledgeContributed} 篇知识
                                </div>
                              </div>
                            </div>
                            <div className="text-right font-mono-tabular shrink-0">
                              {isResigned ? (
                                <>
                                  <div className="text-xs font-semibold text-text-tertiary">
                                    已离职
                                  </div>
                                  <div className="text-[11px] text-text-tertiary">
                                    {member.resignedDate ?? '未填日期'}
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div
                                    className={`text-sm font-bold ${
                                      isOver
                                        ? 'text-text-error-primary'
                                        : loadPct >= 88
                                        ? 'text-status-yellow-text'
                                        : 'text-state-success-text'
                                    }`}
                                  >
                                    {loadPct}%
                                  </div>
                                  <div className="text-[11px] text-text-tertiary">
                                    {assignedHours}h / {member.capacityHours}h
                                  </div>
                                </>
                              )}
                            </div>
                          </div>

                          {dossier && (
                            <div className="mt-2.5 text-[11px] text-text-secondary flex items-center justify-between gap-2">
                              <span className="truncate">
                                方向：{dossier.specialtyDirection}
                              </span>
                              <span className="font-mono-tabular text-text-tertiary shrink-0">
                                导师：{dossier.mentorName.split('（')[0]}
                              </span>
                            </div>
                          )}

                          <div className="mt-3 space-y-2">
                            {tasks.map((task) => {
                              const proj = projects.find((p) => p.id === task.projectId);
                              return (
                                <div
                                  key={task.id}
                                  className="flex items-center justify-between gap-2 text-xs py-1.5 px-2.5 rounded-lg bg-background-secondary-default"
                                >
                                  <div className="min-w-0">
                                    <div className="font-medium text-text-primary truncate">
                                      {task.title}
                                    </div>
                                    <div className="text-[11px] text-text-tertiary">
                                      {proj?.zoneName} · {proj?.name}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="font-mono-tabular text-text-secondary font-medium">
                                      {task.hours}h
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenDispatch({
                                          taskId: task.id,
                                          reason: isResigned
                                            ? `交接离职成员 ${member.name} 任务`
                                            : `跨区调整 ${member.name} 负荷 (${loadPct}%)`,
                                        })
                                      }
                                      aria-label={`调度任务 ${task.title}`}
                                      className="p-1 text-accent-600 hover:bg-accent-100/70 rounded cursor-pointer"
                                      title="跨区转派此任务"
                                    >
                                      <ArrowRightLeft className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-separator-border flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono-tabular text-text-tertiary">
                            {isResigned
                              ? `离职交接${tasks.length > 0 ? ` · 待交接 ${tasks.length} 项` : '已完成'}`
                              : isOver
                              ? `超载 +${assignedHours - member.capacityHours}h`
                              : `机动余量 ${freeHours}h`}
                          </span>
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              data-testid={`toggle-employment-${member.id}`}
                              onClick={() =>
                                onUpdateMemberStatus(
                                  member.id,
                                  isResigned ? 'active' : 'resigned',
                                  isResigned ? undefined : defaultToday,
                                )
                              }
                              className={`inline-flex items-center gap-1 font-medium cursor-pointer whitespace-nowrap ${
                                isResigned
                                  ? 'text-state-success-text hover:text-state-success-text'
                                  : 'text-text-tertiary hover:text-text-error-primary'
                              }`}
                            >
                              {isResigned ? (
                                <>
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>恢复在职</span>
                                </>
                              ) : (
                                <>
                                  <UserX className="w-3.5 h-3.5" />
                                  <span>标记离职</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => openMemberDossier(member.id)}
                              className="inline-flex items-center gap-1 font-medium text-text-secondary hover:text-text-primary cursor-pointer whitespace-nowrap"
                            >
                              <UserCheck className="w-3.5 h-3.5 text-text-tertiary" />
                              <span>一人一档</span>
                            </button>
                            {!isResigned && (
                              <button
                                type="button"
                                onClick={() =>
                                  onLocateInCockpit(
                                    { type: 'member', id: member.id },
                                    'workload',
                                  )
                                }
                                className="inline-flex items-center gap-1 font-medium text-accent-600 hover:text-accent-700 cursor-pointer whitespace-nowrap"
                              >
                                <Compass className="w-3.5 h-3.5" />
                                <span>驾驶舱定位</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* TAB 2: 培养体系 */}
      {activeTab === 'training' && (
        <div className="space-y-4" data-testid="training-system-panel">
          {/* Rank Progression Matrix */}
          <section className="bg-background-primary-default border border-border-button-default rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-separator-border">
              <h2 className="text-sm font-semibold text-text-primary">
                FDE 职级体系（L1 — L4）
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateView('goals')}
                  className="px-3 py-1.5 text-xs font-medium text-text-secondary bg-background-secondary-default hover:bg-background-tertiary-default border border-border-button-default rounded-lg cursor-pointer whitespace-nowrap"
                >
                  查看试用期目标表
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateView('knowledge')}
                  className="px-3 py-1.5 text-xs font-medium text-accent-700 bg-accent-50 hover:bg-accent-100 border border-accent-200 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  前往知识学习库
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {FDE_RANK_SYSTEM.map((tier) => (
                <div
                  key={tier.code}
                  onContextMenu={(e) => {
                    onOpenContextMenu(e, {
                      subtitle: 'FDE 职级体系',
                      title: `${tier.code} · ${tier.name}`,
                      actions: [
                        {
                          id: 'rank-go-dossier',
                          label: '查看成员一人一档',
                          tone: 'primary',
                          onSelect: () => setActiveTab('dossier'),
                        },
                        {
                          id: 'rank-go-goals',
                          label: '查看试用期目标表',
                          onSelect: () => onNavigateView('goals'),
                        },
                      ],
                    });
                  }}
                  className="border border-border-button-default rounded-xl p-4 bg-background-secondary-default/50 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono-tabular text-sm font-bold text-accent-700">
                        {tier.code}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-text-tertiary">
                        {tier.minMonths === 0 ? '入职 0–3月' : `建议 ≥ ${tier.minMonths}月`}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-text-primary">
                      {tier.name}
                    </div>
                    <p className="mt-1 text-xs text-text-secondary leading-relaxed">
                      {tier.focus}
                    </p>

                    <ul className="mt-3 space-y-1.5 text-xs text-text-secondary">
                      {tier.requirements.map((req, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="font-mono-tabular text-text-tertiary shrink-0">
                            {idx + 1}.
                          </span>
                          <span>{req}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-border-button-default/80 text-[11px] text-text-secondary">
                    <span className="font-semibold text-text-primary">验收基线：</span>
                    {tier.deliverableBenchmark}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Structured Training Tracks */}
          <section className="bg-background-primary-default border border-border-button-default rounded-xl p-5">
            <div className="pb-3 border-b border-separator-border">
              <h2 className="text-sm font-semibold text-text-primary">
                分层培养路径与训练营
              </h2>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              {TRAINING_SYSTEM_TRACKS.map((track) => (
                <div
                  key={track.id}
                  onContextMenu={(e) => {
                    onOpenContextMenu(e, {
                      subtitle: track.stageLabel,
                      title: track.title,
                      actions: [
                        {
                          id: 'track-go-knowledge',
                          label: '前往知识学习库',
                          tone: 'primary',
                          onSelect: () => onNavigateView('knowledge'),
                        },
                        {
                          id: 'track-go-dossier',
                          label: '前往一人一档学习计划',
                          onSelect: () => setActiveTab('dossier'),
                        },
                      ],
                    });
                  }}
                  className="border border-border-button-default rounded-xl p-4 flex flex-col justify-between bg-background-primary-default"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-accent-700">
                        {track.stageLabel}
                      </span>
                      <span className="font-mono-tabular text-text-tertiary">
                        {track.durationLabel}
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-text-primary">
                      {track.title}
                    </h3>
                    <div className="mt-1 text-[11px] text-text-tertiary">
                      面向人群：{track.targetAudience}
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs text-text-secondary bg-background-secondary-default rounded-lg p-3 border border-separator-border">
                      {track.courses.map((c, idx) => (
                        <div key={idx} className="leading-relaxed">
                          {c}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-separator-border text-xs text-text-secondary">
                    <span className="font-semibold text-state-success-text">通关门禁：</span>
                    {track.assessmentGate}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Team Mentorship & Growth Overview Table */}
          <section className="bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border-button-default flex items-center justify-between">
              <h2 className="text-sm font-semibold text-text-primary">
                全员职级跃迁与导师带教矩阵
              </h2>
              <span className="text-xs font-mono-tabular text-text-tertiary">
                {memberMetrics.length} 名成员已建档
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-button-default bg-background-secondary-default/70 text-[11px] font-semibold text-text-tertiary">
                    <th className="py-2.5 px-4">成员</th>
                    <th className="py-2.5 px-4">当前职级</th>
                    <th className="py-2.5 px-4">目标职级与窗口</th>
                    <th className="py-2.5 px-4">专业培养方向</th>
                    <th className="py-2.5 px-4">导师</th>
                    <th className="py-2.5 px-4 text-center">学习 / 实战完成</th>
                    <th className="py-2.5 px-4 text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-separator-border text-xs">
                  {memberMetrics.map((mm) => {
                    const d = dossierMap.get(mm.member.id);
                    if (!d) return null;
                    const studyDone = d.studyPlan.filter((s) => s.done).length;
                    const practicalDone = d.practicalPlan.filter((p) => p.done).length;
                    const isResigned = mm.member.employmentStatus === 'resigned';
                    return (
                      <tr key={mm.member.id} className="hover:bg-background-secondary-default/80">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-text-primary">
                              {mm.member.name}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 text-[10px] font-medium rounded border ${
                                isResigned
                                  ? 'bg-background-tertiary-default text-text-tertiary border-border-button-default'
                                  : 'bg-state-success-base/30 text-state-success-text border-state-success-base'
                              }`}
                            >
                              {isResigned ? '离职' : '在职'}
                            </span>
                          </div>
                          <div className="text-[11px] text-text-tertiary">{mm.member.teamGroup}</div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-medium text-text-primary">
                          {d.currentRank}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-medium text-accent-700">{d.targetRank}</div>
                          <div className="text-[11px] font-mono-tabular text-text-tertiary">
                            {d.targetPromotionWindow}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-text-secondary max-w-xs">
                          {d.specialtyDirection}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-text-secondary">
                          {d.mentorName}
                        </td>
                        <td className="py-3 px-4 text-center font-mono-tabular text-text-secondary">
                          学习 {studyDone}/{d.studyPlan.length} · 实战 {practicalDone}/
                          {d.practicalPlan.length}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openMemberDossier(mm.member.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-accent-600 hover:text-accent-800 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>打开档案</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: 一人一档 (8 Complete Sections) */}
      {activeTab === 'dossier' && activeMetric && activeDossier && (
        <div className="space-y-4" data-testid="member-dossier-view">
          {/* Member Selector Strip */}
          <div className="bg-background-primary-default border border-border-button-default rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {memberMetrics.map((mm) => {
                const isSelected = mm.member.id === activeMetric.member.id;
                const d = dossierMap.get(mm.member.id);
                const isResigned = mm.member.employmentStatus === 'resigned';
                return (
                  <button
                    key={mm.member.id}
                    type="button"
                    data-dossier-member={mm.member.id}
                    onClick={() => openMemberDossier(mm.member.id)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-accent-600 text-text-white border-accent-600'
                        : isResigned
                        ? 'bg-background-secondary-default text-text-tertiary border-border-button-default hover:bg-background-tertiary-default'
                        : 'bg-background-secondary-default text-text-secondary border-border-button-default hover:bg-background-tertiary-default'
                    }`}
                  >
                    <span className="font-semibold">
                      {mm.member.name}
                      {isResigned ? ' (离职)' : ''}
                    </span>
                    <span
                      className={`font-mono-tabular text-[11px] ${
                        isSelected ? 'text-text-disabled' : 'text-text-tertiary'
                      }`}
                    >
                      {d?.currentRank.split(' · ')[0] ?? 'FDE'} ·{' '}
                      {isResigned ? '离职' : `${mm.loadPct}%`}
                    </span>
                  </button>
                );
              })}
            </div>

            {activeMetric.member.employmentStatus !== 'resigned' && (
              <button
                type="button"
                onClick={() =>
                  onLocateInCockpit(
                    { type: 'member', id: activeMetric.member.id },
                    'workload',
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-accent-600 bg-accent-50 hover:bg-accent-100 border border-accent-200 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>2.5D 工位定位</span>
              </button>
            )}
          </div>

          {/* Member Identity Banner + Sections 1, 2, 3 */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Section 1: 初始画像 */}
            <section
              className="xl:col-span-6 bg-background-primary-default border border-border-button-default rounded-xl p-5"
              data-dossier-section="initial-profile"
            >
              {(() => {
                const isActiveResigned =
                  activeMetric.member.employmentStatus === 'resigned';
                const defaultToday = new Date().toISOString().slice(0, 10);
                return (
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-separator-border">
                    <div className="flex items-center gap-3">
                      <div
                        className={`bg-stone-100 rounded-lg p-1.5 border border-stone-200 shrink-0 ${
                          isActiveResigned ? 'grayscale opacity-70' : ''
                        }`}
                      >
                        <MoleCharacterSvg
                          variant={activeMetric.member.moleVariant}
                          status={isActiveResigned ? 'nominal' : activeMetric.status}
                          size={48}
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-text-tertiary">
                            01 · 初始画像
                          </span>
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-medium rounded border ${
                              isActiveResigned
                                ? 'bg-background-secondary-hover/80 text-text-secondary border-border-button-hover'
                                : 'bg-state-success-base/30 text-state-success-text border-state-success-base'
                            }`}
                          >
                            {isActiveResigned ? '已离职' : '在职'}
                          </span>
                        </div>
                        <h2 className="text-base font-bold text-text-primary mt-0.5">
                          {activeMetric.member.name} · {activeMetric.member.teamGroup}
                        </h2>
                        <div className="text-xs text-text-tertiary mt-0.5">
                          {activeMetric.member.role} · {activeMetric.member.mode} · 入组{' '}
                          <span className="font-mono-tabular">
                            {activeMetric.member.joinedDate ??
                              activeDossier.initialProfile.joinedDate}
                          </span>
                          {isActiveResigned && (
                            <>
                              {' '}
                              · 离职{' '}
                              <span className="font-mono-tabular">
                                {activeMetric.member.resignedDate ?? defaultToday}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right font-mono-tabular text-xs flex flex-col items-end gap-1.5">
                      <div>
                        <div className="font-semibold text-text-primary">
                          {isActiveResigned ? '已离职' : `负荷 ${activeMetric.loadPct}%`}
                        </div>
                        <div className="text-[11px] text-text-tertiary">
                          {activeMetric.assignedHours}h / {activeMetric.member.capacityHours}h
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateMemberStatus(
                            activeMetric.member.id,
                            isActiveResigned ? 'active' : 'resigned',
                            isActiveResigned ? undefined : defaultToday,
                          )
                        }
                        className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-sans font-medium rounded border cursor-pointer ${
                          isActiveResigned
                            ? 'text-state-success-text bg-state-success-base/30 border-state-success-base hover:bg-state-success-base/60'
                            : 'text-text-secondary bg-background-secondary-default border-border-button-default hover:text-text-error-primary hover:border-border-error-default/50 hover:bg-background-tertiary-error/60'
                        }`}
                      >
                        {isActiveResigned ? (
                          <>
                            <RotateCcw className="w-3 h-3" />
                            <span>恢复在职</span>
                          </>
                        ) : (
                          <>
                            <UserX className="w-3 h-3" />
                            <span>标记离职</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })()}

              <div className="mt-3 space-y-2.5 text-xs">
                <div>
                  <span className="font-semibold text-text-primary">入职背景：</span>
                  <span className="text-text-secondary leading-relaxed">
                    {activeDossier.initialProfile.background}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-text-primary">初始优势特质：</span>
                  <span className="text-text-secondary">
                    {activeDossier.initialProfile.entryStrengths.join(' · ')}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-background-secondary-default border border-separator-border text-text-secondary leading-relaxed">
                  <span className="font-semibold text-text-primary">初始定位演进：</span>
                  {activeDossier.initialProfile.initialModeSummary}
                </div>
              </div>
            </section>

            {/* Section 2 & Section 3: 当前职级 + 目标职级 */}
            <section
              className="xl:col-span-6 bg-background-primary-default border border-border-button-default rounded-xl p-5 flex flex-col justify-between"
              data-dossier-section="rank-progression"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-separator-border">
                <div className="p-3.5 rounded-lg bg-background-secondary-default border border-border-button-default/80">
                  <div className="text-xs font-semibold text-text-tertiary flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-text-tertiary" />
                    <span>02 · 当前职级</span>
                  </div>
                  <div className="mt-2 text-sm font-bold text-text-primary">
                    {activeDossier.currentRank}
                  </div>
                  <div className="mt-2">
                    <select
                      aria-label="调整当前职级"
                      value={activeDossier.currentRank}
                      onChange={(e) =>
                        onUpdateDossierRank(activeMetric.member.id, {
                          currentRank: e.target.value,
                        })
                      }
                      className="w-full px-2 py-1 text-[11px] bg-background-primary-default border border-border-button-default rounded text-text-secondary cursor-pointer"
                    >
                      <option value={activeDossier.currentRank}>
                        {activeDossier.currentRank}
                      </option>
                      {FDE_RANK_SYSTEM.map((r) => {
                        const label = `${r.code} · ${r.name}`;
                        if (label === activeDossier.currentRank) return null;
                        return (
                          <option key={r.code} value={label}>
                            {label}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-accent-50/60 border border-accent-200/80">
                  <div className="text-xs font-semibold text-accent-700 flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-accent-600" />
                    <span>03 · 目标职级</span>
                  </div>
                  <div className="mt-2 text-sm font-bold text-text-primary">
                    {activeDossier.targetRank}
                  </div>
                  <div className="mt-1 text-[11px] font-mono-tabular text-accent-700">
                    预计晋升窗口：{activeDossier.targetPromotionWindow}
                  </div>
                  <div className="mt-2">
                    <select
                      aria-label="调整目标职级"
                      value={activeDossier.targetRank}
                      onChange={(e) =>
                        onUpdateDossierRank(activeMetric.member.id, {
                          targetRank: e.target.value,
                        })
                      }
                      className="w-full px-2 py-1 text-[11px] bg-background-primary-default border border-accent-200 rounded text-text-secondary cursor-pointer"
                    >
                      <option value={activeDossier.targetRank}>
                        {activeDossier.targetRank}
                      </option>
                      {FDE_RANK_SYSTEM.map((r) => {
                        const label = `${r.code} · ${r.name}`;
                        if (label === activeDossier.targetRank) return null;
                        return (
                          <option key={r.code} value={label}>
                            {label}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-center font-mono-tabular bg-background-secondary-default rounded-lg p-3 border border-separator-border">
                <div>
                  <div className="text-base font-bold text-text-primary">
                    {activeDossier.achievements.length} 项
                  </div>
                  <div className="text-[11px] text-text-tertiary">核心成果</div>
                </div>
                <div>
                  <div className="text-base font-bold text-status-cyan-text">
                    {activeMetric.member.knowledgeContributed} 篇
                  </div>
                  <div className="text-[11px] text-text-tertiary">知识入塔</div>
                </div>
                <div>
                  <div className="text-base font-bold text-accent-700">
                    {activeMemberGoals.length} 条
                  </div>
                  <div className="text-[11px] text-text-tertiary">关联目标</div>
                </div>
              </div>
            </section>
          </div>

          {/* Section 4: 能力差距与专业方向 */}
          <section
            className="bg-background-primary-default border border-border-button-default rounded-xl p-5"
            data-dossier-section="capability-gap"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-separator-border">
              <div>
                <div className="text-xs font-semibold text-text-tertiary">
                  04 · 能力差距与专业方向
                </div>
                <h3 className="text-sm font-semibold text-text-primary mt-0.5">
                  专业方向：{activeDossier.specialtyDirection}
                </h3>
              </div>
              <span className="text-xs font-mono-tabular text-text-tertiary">
                评估维度 {activeDossier.capabilityGaps.length} 项（当前分 / 目标分）
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
              {activeDossier.capabilityGaps.map((gap) => {
                const diff = gap.targetScore - gap.currentScore;
                return (
                  <div
                    key={gap.dimension}
                    className="p-3.5 rounded-lg border border-border-button-default bg-background-secondary-default/50 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-text-primary">{gap.dimension}</span>
                      <span className="font-mono-tabular font-semibold text-text-primary">
                        {gap.currentScore} / {gap.targetScore}
                        <span
                          className={`ml-1.5 text-[11px] ${
                            diff > 10 ? 'text-status-yellow-text' : 'text-state-success-text'
                          }`}
                        >
                          (-{Math.max(0, diff)})
                        </span>
                      </span>
                    </div>

                    <div className="relative h-2 bg-background-secondary-hover rounded-sm overflow-hidden">
                      <div
                        className="absolute left-0 top-0 bottom-0 bg-accent-200"
                        style={{ width: `${gap.targetScore}%` }}
                      />
                      <div
                        className={`relative h-full ${
                          diff > 10 ? 'bg-status-yellow-text' : 'bg-accent-600'
                        }`}
                        style={{ width: `${gap.currentScore}%` }}
                      />
                    </div>

                    <p className="text-[11px] text-text-secondary leading-relaxed">{gap.note}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 5 & Section 6: 学习计划与导师 + 实战计划 */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Section 5: 学习计划与导师 */}
            <section
              className="bg-background-primary-default border border-border-button-default rounded-xl p-5 flex flex-col justify-between"
              data-dossier-section="learning-plan"
            >
              <div>
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-separator-border">
                  <div>
                    <div className="text-xs font-semibold text-text-tertiary">
                      05 · 学习计划与导师
                    </div>
                    <h3 className="text-sm font-semibold text-text-primary mt-0.5 flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-accent-600" />
                      <span>直属导师：{activeDossier.mentorName}</span>
                    </h3>
                    <div className="text-[11px] text-text-tertiary mt-0.5">
                      {activeDossier.mentorRole} · {activeDossier.mentoringCadence}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowStudyForm((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-accent-700 bg-accent-50 hover:bg-accent-100 border border-accent-200 rounded-md cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{showStudyForm ? '收起' : '新增学习项'}</span>
                  </button>
                </div>

                {showStudyForm && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newStudyTitle.trim()) return;
                      onAddStudyItem(activeMetric.member.id, {
                        title: newStudyTitle.trim(),
                        sourceCategory: newStudyCategory,
                        dueLabel: newStudyDue.trim() || '12-20',
                      });
                      setNewStudyTitle('');
                      setShowStudyForm(false);
                    }}
                    className="mt-3 p-3 rounded-lg bg-background-secondary-default border border-border-button-default space-y-2 text-xs"
                  >
                    <input
                      type="text"
                      required
                      value={newStudyTitle}
                      onChange={(e) => setNewStudyTitle(e.target.value)}
                      placeholder="输入学习课程 / 知识文档标题..."
                      className="w-full px-2.5 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                    />
                    <div className="flex items-center gap-2">
                      <select
                        value={newStudyCategory}
                        onChange={(e) =>
                          setNewStudyCategory(e.target.value as KnowledgeCategory)
                        }
                        className="px-2 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                      >
                        <option value="学习库">学习库</option>
                        <option value="业务">业务</option>
                        <option value="方法论">方法论</option>
                        <option value="Agent&skill">Agent&skill</option>
                        <option value="工程资产">工程资产</option>
                        <option value="案例库">案例库</option>
                      </select>
                      <input
                        type="text"
                        value={newStudyDue}
                        onChange={(e) => setNewStudyDue(e.target.value)}
                        placeholder="截止 12-20"
                        className="w-24 px-2 py-1.5 bg-background-primary-default border border-border-button-default rounded-md font-mono-tabular"
                      />
                      <button
                        type="submit"
                        className="ml-auto px-3 py-1.5 text-text-white bg-accent-600 hover:bg-accent-700 rounded-md cursor-pointer"
                      >
                        添加
                      </button>
                    </div>
                  </form>
                )}

                <div className="mt-3 divide-y divide-separator-border border border-border-button-default rounded-lg">
                  {activeDossier.studyPlan.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onToggleStudyItem(activeMetric.member.id, item.id)}
                      className="w-full flex items-start justify-between gap-3 px-3 py-2.5 text-left text-xs hover:bg-background-secondary-default transition-colors cursor-pointer"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        {item.done ? (
                          <CheckSquare className="w-4 h-4 text-state-success-text shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-text-tertiary shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div
                            className={`font-medium leading-snug ${
                              item.done
                                ? 'line-through text-text-tertiary'
                                : 'text-text-primary'
                            }`}
                          >
                            {item.title}
                          </div>
                          <div className="text-[11px] text-text-tertiary mt-0.5">
                            来源分类：{item.sourceCategory}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-text-tertiary shrink-0">
                        {item.dueLabel}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Section 6: 实战计划 */}
            <section
              className="bg-background-primary-default border border-border-button-default rounded-xl p-5 flex flex-col justify-between"
              data-dossier-section="practical-plan"
            >
              <div>
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-separator-border">
                  <div>
                    <div className="text-xs font-semibold text-text-tertiary">
                      06 · 实战计划
                    </div>
                    <h3 className="text-sm font-semibold text-text-primary mt-0.5 flex items-center gap-1.5">
                      <Target className="w-4 h-4 text-status-yellow-text" />
                      <span>项目实战与验收里程碑</span>
                    </h3>
                    <div className="text-[11px] text-text-tertiary mt-0.5">
                      绑定矿区真实交付卡点，在战中练兵与验收通关
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPracticalForm((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-accent-700 bg-accent-50 hover:bg-accent-100 border border-accent-200 rounded-md cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{showPracticalForm ? '收起' : '新增实战项'}</span>
                  </button>
                </div>

                {showPracticalForm && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newPracticalTitle.trim()) return;
                      onAddPracticalItem(activeMetric.member.id, {
                        title: newPracticalTitle.trim(),
                        projectId: newPracticalProjectId || undefined,
                        acceptanceCriteria:
                          newPracticalCriteria.trim() || '按期完成实战验收并沉淀复盘',
                        dueLabel: newPracticalDue.trim() || '12-25',
                      });
                      setNewPracticalTitle('');
                      setNewPracticalCriteria('');
                      setShowPracticalForm(false);
                    }}
                    className="mt-3 p-3 rounded-lg bg-background-secondary-default border border-border-button-default space-y-2 text-xs"
                  >
                    <input
                      type="text"
                      required
                      value={newPracticalTitle}
                      onChange={(e) => setNewPracticalTitle(e.target.value)}
                      placeholder="输入实战任务标题..."
                      className="w-full px-2.5 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                    />
                    <input
                      type="text"
                      value={newPracticalCriteria}
                      onChange={(e) => setNewPracticalCriteria(e.target.value)}
                      placeholder="验收标准（如：压测通过率 100%）"
                      className="w-full px-2.5 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                    />
                    <div className="flex items-center gap-2">
                      <select
                        value={newPracticalProjectId}
                        onChange={(e) => setNewPracticalProjectId(e.target.value)}
                        className="flex-1 px-2 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                      >
                        <option value="">通用跨区实战</option>
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} · {p.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={newPracticalDue}
                        onChange={(e) => setNewPracticalDue(e.target.value)}
                        className="w-20 px-2 py-1.5 bg-background-primary-default border border-border-button-default rounded-md font-mono-tabular"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 text-text-white bg-accent-600 hover:bg-accent-700 rounded-md cursor-pointer"
                      >
                        添加
                      </button>
                    </div>
                  </form>
                )}

                <div className="mt-3 divide-y divide-separator-border border border-border-button-default rounded-lg">
                  {activeDossier.practicalPlan.map((item) => {
                    const proj = item.projectId
                      ? projectMap.get(item.projectId)
                      : undefined;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          onTogglePracticalItem(activeMetric.member.id, item.id)
                        }
                        className="w-full flex items-start justify-between gap-3 px-3 py-2.5 text-left text-xs hover:bg-background-secondary-default transition-colors cursor-pointer"
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          {item.done ? (
                            <CheckSquare className="w-4 h-4 text-state-success-text shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-text-tertiary shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div
                              className={`font-medium leading-snug ${
                                item.done
                                  ? 'line-through text-text-tertiary'
                                  : 'text-text-primary'
                              }`}
                            >
                              {item.title}
                            </div>
                            <div className="text-[11px] text-text-tertiary mt-0.5">
                              {proj ? `${proj.name} · ` : ''}验收：{item.acceptanceCriteria}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono-tabular text-[11px] text-text-tertiary shrink-0">
                          {item.dueLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* Section 7 & Section 8: 成果档案 + 成长评价 */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Section 7: 成果档案 */}
            <section
              className="xl:col-span-5 bg-background-primary-default border border-border-button-default rounded-xl p-5"
              data-dossier-section="achievements"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-separator-border">
                <div>
                  <div className="text-xs font-semibold text-text-tertiary">
                    07 · 成果档案
                  </div>
                  <h3 className="text-sm font-semibold text-text-primary mt-0.5 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-status-cyan-text" />
                    <span>交付战果与沉淀资产</span>
                  </h3>
                </div>
                <span className="text-xs font-mono-tabular text-text-tertiary">
                  {activeDossier.achievements.length} 项代表作
                </span>
              </div>

              <div className="mt-3 space-y-2.5">
                {activeDossier.achievements.map((ach) => {
                  const proj = ach.projectId
                    ? projectMap.get(ach.projectId)
                    : undefined;
                  return (
                    <div
                      key={ach.id}
                      className="p-3 rounded-lg border border-border-button-default bg-background-secondary-default/50 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-text-primary leading-snug">
                          {ach.title}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-text-tertiary shrink-0">
                          {ach.dateLabel}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-status-cyan-text font-medium">
                        量化收益：{ach.impactMetric}
                      </div>
                      <div className="mt-1 text-[11px] text-text-tertiary flex items-center justify-between">
                        <span>类型：{ach.type}</span>
                        {proj && <span>来源：{proj.name}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>

              {activeMemberGoals.length > 0 && (
                <div className="mt-4 pt-3 border-t border-separator-border">
                  <div className="text-xs font-semibold text-text-secondary mb-2 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-text-tertiary" />
                    <span>当前周期核心目标 ({activeMemberGoals.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {activeMemberGoals.slice(0, 3).map((g) => (
                      <div
                        key={g.id}
                        className="flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded bg-background-secondary-default border border-separator-border"
                      >
                        <span className="text-text-secondary truncate">{g.title}</span>
                        <span className="font-mono-tabular font-semibold text-text-primary shrink-0">
                          {g.progressPct}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Section 8: 成长评价 */}
            <section
              className="xl:col-span-7 bg-background-primary-default border border-border-button-default rounded-xl p-5"
              data-dossier-section="growth-evaluations"
            >
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-separator-border">
                <div>
                  <div className="text-xs font-semibold text-text-tertiary">
                    08 · 成长评价
                  </div>
                  <h3 className="text-sm font-semibold text-text-primary mt-0.5">
                    导师阶段评语、综合评定与自我复盘
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEvalForm((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-md cursor-pointer whitespace-nowrap shrink-0"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>{showEvalForm ? '收起评价表' : '新增阶段评价'}</span>
                </button>
              </div>

              {showEvalForm && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newEvalComment.trim()) return;
                    onAddEvaluation(activeMetric.member.id, {
                      dateLabel: new Date().toISOString().slice(0, 10),
                      evaluator: newEvalEvaluator.trim() || '导师',
                      stageLabel: newEvalStage.trim() || '阶段评估',
                      rating: newEvalRating,
                      comment: newEvalComment.trim(),
                      selfReflection:
                        newEvalReflection.trim() || '持续推进能力差距项补齐与知识沉淀。',
                    });
                    setNewEvalComment('');
                    setNewEvalReflection('');
                    setShowEvalForm(false);
                  }}
                  className="mt-3 p-3.5 rounded-lg bg-background-secondary-default border border-border-button-default space-y-2.5 text-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={newEvalStage}
                      onChange={(e) => setNewEvalStage(e.target.value)}
                      placeholder="评估阶段（如：12月评估）"
                      className="px-2.5 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                    />
                    <input
                      type="text"
                      value={newEvalEvaluator}
                      onChange={(e) => setNewEvalEvaluator(e.target.value)}
                      placeholder="评价人"
                      className="px-2.5 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                    />
                    <select
                      value={newEvalRating}
                      onChange={(e) =>
                        setNewEvalRating(
                          e.target.value as DossierEvaluationItem['rating'],
                        )
                      }
                      className="px-2.5 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                    >
                      <option value="超出预期">超出预期</option>
                      <option value="符合预期">符合预期</option>
                      <option value="待加强">待加强</option>
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={newEvalComment}
                    onChange={(e) => setNewEvalComment(e.target.value)}
                    placeholder="填写导师 / 团队综合评价与改进建议..."
                    className="w-full px-2.5 py-1.5 bg-background-primary-default border border-border-button-default rounded-md resize-y"
                  />
                  <textarea
                    rows={2}
                    value={newEvalReflection}
                    onChange={(e) => setNewEvalReflection(e.target.value)}
                    placeholder="填写个人成长复盘与下阶段重点行动..."
                    className="w-full px-2.5 py-1.5 bg-background-primary-default border border-border-button-default rounded-md resize-y"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-md cursor-pointer"
                    >
                      保存至个人成长档案
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-3 space-y-3">
                {activeDossier.evaluations.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3.5 rounded-lg border border-border-button-default bg-background-primary-default space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-separator-border">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-text-primary">
                          {ev.stageLabel}
                        </span>
                        <span className="text-text-tertiary">·</span>
                        <span className="text-text-secondary">评价人：{ev.evaluator}</span>
                      </div>
                      <div className="flex items-center gap-2.5 font-mono-tabular">
                        <span
                          className={`font-semibold ${RATING_TEXT_COLOR[ev.rating]}`}
                        >
                          {ev.rating}
                        </span>
                        <span className="text-[11px] text-text-tertiary">{ev.dateLabel}</span>
                      </div>
                    </div>

                    <p className="text-text-primary leading-relaxed">
                      <span className="font-semibold text-text-primary">导师评语：</span>
                      {ev.comment}
                    </p>
                    <p className="text-text-secondary leading-relaxed bg-background-secondary-default p-2.5 rounded border border-separator-border">
                      <span className="font-semibold text-text-primary">个人复盘：</span>
                      {ev.selfReflection}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Section 9: 晶石获取记录 */}
          <section
            className="bg-background-primary-default border border-border-button-default rounded-xl p-5"
            data-dossier-section="crystal-records"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-separator-border">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <div className="text-xs font-semibold text-text-tertiary">
                    09 · 晶石获取记录
                  </div>
                  <h3 className="text-sm font-semibold text-text-primary mt-0.5 flex items-center gap-1.5">
                    <Gem className="w-4 h-4 text-status-cyan-text" />
                    <span>知识晶石入塔明细与产出统计</span>
                  </h3>
                </div>

                <div className="flex items-center gap-4 pl-4 border-l border-border-button-default text-xs font-mono-tabular">
                  <div>
                    <span className="text-text-tertiary">累计晶石 </span>
                    <span className="font-bold text-status-cyan-text">{totalCrystalsEarned} 颗</span>
                  </div>
                  <div>
                    <span className="text-text-tertiary">入塔记录 </span>
                    <span className="font-semibold text-text-primary">{activeCrystalRecords.length} 笔</span>
                  </div>
                  <div>
                    <span className="text-text-tertiary">高频楼层 </span>
                    <span className="font-semibold text-text-primary">{topCrystalFloor}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateView('knowledge')}
                  className="px-2.5 py-1 text-[11px] font-medium text-text-secondary bg-background-secondary-default hover:bg-background-tertiary-default border border-border-button-default rounded-md cursor-pointer"
                >
                  前往知识塔
                </button>
                <button
                  type="button"
                  data-testid="toggle-crystal-form-btn"
                  onClick={() => setShowCrystalForm((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-text-white bg-status-cyan-text hover:bg-status-cyan-text/85 rounded-md cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showCrystalForm ? '收起录入' : '记录晶石'}</span>
                </button>
              </div>
            </div>

            {showCrystalForm && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newCrystalTitle.trim()) return;
                  const layer = layerMap.get(newCrystalLayerId);
                  onAddCrystalRecord(activeMetric.member.id, {
                    date: '2026-12-06',
                    crystals: Math.max(1, Math.min(10, Number(newCrystalAmount) || 1)),
                    title: newCrystalTitle.trim(),
                    layerId: newCrystalLayerId,
                    layerLabel: layer
                      ? `${layer.floorNumber}F ${layer.name}`
                      : '3F 技术资料',
                    sourceType: newCrystalSource,
                    projectId: newCrystalProjectId || undefined,
                    note: newCrystalNote.trim() || undefined,
                  });
                  setNewCrystalTitle('');
                  setNewCrystalNote('');
                  setNewCrystalAmount(1);
                  setShowCrystalForm(false);
                }}
                className="mt-3 p-3.5 rounded-lg bg-background-secondary-default border border-border-button-default space-y-2.5 text-xs"
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
                  <input
                    type="text"
                    required
                    value={newCrystalTitle}
                    onChange={(e) => setNewCrystalTitle(e.target.value)}
                    placeholder="晶石资产标题（如：企微灰度防抖排障 SOP）..."
                    className="md:col-span-5 px-2.5 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                  />
                  <select
                    value={newCrystalSource}
                    onChange={(e) =>
                      setNewCrystalSource(e.target.value as CrystalSourceType)
                    }
                    className="md:col-span-2 px-2 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                  >
                    {CRYSTAL_SOURCE_TYPES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newCrystalLayerId}
                    onChange={(e) =>
                      setNewCrystalLayerId(e.target.value as KnowledgeLayerId)
                    }
                    className="md:col-span-3 px-2 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                  >
                    {knowledgeLayers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.floorNumber}F {l.name}
                      </option>
                    ))}
                  </select>
                  <div className="md:col-span-2 flex items-center gap-1.5">
                    <span className="text-text-tertiary shrink-0">晶石</span>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={newCrystalAmount}
                      onChange={(e) => setNewCrystalAmount(Number(e.target.value))}
                      className="w-full px-2 py-1.5 bg-background-primary-default border border-border-button-default rounded-md font-mono-tabular"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                  <select
                    value={newCrystalProjectId}
                    onChange={(e) => setNewCrystalProjectId(e.target.value)}
                    className="md:col-span-4 px-2 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                  >
                    <option value="">通用跨区资产</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newCrystalNote}
                    onChange={(e) => setNewCrystalNote(e.target.value)}
                    placeholder="备注 / 收益量化说明（可选）"
                    className="md:col-span-6 px-2.5 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                  />
                  <button
                    type="submit"
                    className="md:col-span-2 px-3 py-1.5 text-text-white bg-accent-600 hover:bg-accent-700 rounded-md cursor-pointer"
                  >
                    确认入档
                  </button>
                </div>
              </form>
            )}

            <div className="mt-3 overflow-x-auto border border-border-button-default rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-background-secondary-default border-b border-border-button-default text-text-tertiary font-medium">
                    <th className="py-2.5 px-3 whitespace-nowrap">获取日期</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">来源</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">晶石数</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">入塔楼层</th>
                    <th className="py-2.5 px-3">资产标题与备注</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">关联矿区</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-separator-border">
                  {activeCrystalRecords.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-text-tertiary">
                        暂无晶石获取记录
                      </td>
                    </tr>
                  ) : (
                    activeCrystalRecords.map((rec) => {
                      const proj = rec.projectId
                        ? projectMap.get(rec.projectId)
                        : undefined;
                      return (
                        <tr key={rec.id} className="hover:bg-background-secondary-default/70">
                          <td className="py-2.5 px-3 font-mono-tabular text-text-tertiary whitespace-nowrap">
                            {rec.date}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-text-secondary whitespace-nowrap">
                            {rec.sourceType}
                          </td>
                          <td className="py-2.5 px-3 font-mono-tabular font-bold text-status-cyan-text whitespace-nowrap">
                            +{rec.crystals}
                          </td>
                          <td className="py-2.5 px-3 font-mono-tabular text-text-secondary whitespace-nowrap">
                            {rec.layerLabel}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-text-primary">{rec.title}</div>
                            {rec.note && (
                              <div className="text-[11px] text-text-tertiary mt-0.5">
                                {rec.note}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-text-secondary whitespace-nowrap">
                            {proj ? proj.name : '跨区通用'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: 调度记录 */}
      {activeTab === 'logs' && (
        <DispatchLogsView logs={dispatchLogs} onRevertDispatch={onRevertDispatch} />
      )}

      {/* Register Member Modal */}
      {registerModalOpen && canManageAccounts && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="register-member-modal-title"
        >
          <div
            data-testid="register-member-modal"
            className="w-full max-w-2xl bg-background-primary-default border border-border-button-default rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-separator-border shrink-0">
              <h2
                id="register-member-modal-title"
                className="text-base font-semibold text-text-primary"
              >
                登记新 FDE 成员
              </h2>
              <button
                type="button"
                onClick={() => {
                  setRegError(null);
                  setRegisterModalOpen(false);
                }}
                aria-label="关闭弹窗"
                className="p-1.5 text-text-tertiary hover:text-text-secondary hover:bg-background-tertiary-default rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleRegisterMemberSubmit}
              className="p-5 space-y-4 overflow-y-auto text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    成员姓名 <span className="text-text-error-primary">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="如：子墨 / 景明"
                    className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    所属分组
                  </label>
                  <select
                    value={regGroup}
                    onChange={(e) => setRegGroup(e.target.value as FdeGroup)}
                    className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
                  >
                    <option value="业务 BP 组">业务 BP 组</option>
                    <option value="AI 项目组">AI 项目组</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    岗位角色 <span className="text-text-error-primary">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={regRole}
                    onChange={(e) => setRegRole(e.target.value)}
                    placeholder="如：法务风控 BP / 端到端交付工程师"
                    className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    专业方向
                  </label>
                  <input
                    type="text"
                    value={regSpecialty}
                    onChange={(e) => setRegSpecialty(e.target.value)}
                    placeholder="如：RAG 评测 · 流程合规治理"
                    className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    工作模式
                  </label>
                  <select
                    value={regMode}
                    onChange={(e) => setRegMode(e.target.value as WorkMode)}
                    className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
                  >
                    <option value="现场驻场">现场驻场</option>
                    <option value="远程联调">远程联调</option>
                    <option value="机动支持">机动支持</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    周标准工时 (h)
                  </label>
                  <input
                    type="number"
                    min={8}
                    max={60}
                    value={regCapacityHours}
                    onChange={(e) => setRegCapacityHours(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    在职状态
                  </label>
                  <select
                    value={regStatus}
                    onChange={(e) => setRegStatus(e.target.value as EmploymentStatus)}
                    className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
                  >
                    <option value="active">在职</option>
                    <option value="resigned">离职</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    入职日期
                  </label>
                  <input
                    type="date"
                    value={regJoinedDate}
                    onChange={(e) => setRegJoinedDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
                  />
                </div>

                {regStatus === 'resigned' && (
                  <div>
                    <label className="block font-semibold text-text-secondary mb-1">
                      离职日期
                    </label>
                    <input
                      type="date"
                      value={regResignedDate}
                      onChange={(e) => setRegResignedDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
                    />
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    初始职级
                  </label>
                  <select
                    value={regRank}
                    onChange={(e) => setRegRank(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
                  >
                    {FDE_RANK_SYSTEM.map((r) => {
                      const label = `${r.code} · ${r.name}`;
                      return (
                        <option key={r.code} value={label}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    直属导师
                  </label>
                  <input
                    type="text"
                    value={regMentor}
                    onChange={(e) => setRegMentor(e.target.value)}
                    placeholder="如：明安 / 楚客"
                    className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    矿区形象
                  </label>
                  <select
                    value={regMoleVariant}
                    onChange={(e) => setRegMoleVariant(e.target.value as MoleVariant)}
                    className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
                  >
                    {MOLE_VARIANT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {regStatus !== 'resigned' ? (
                <div className="rounded-xl border border-border-button-default bg-background-secondary-default p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-text-primary">
                      登录账号 · 预登记手机号
                    </h3>
                    <span className="text-[11px] text-text-tertiary">
                      登记后本人用该手机号注册即可自动激活，无需再次审批
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="register-member-phone"
                        className="block font-semibold text-text-secondary mb-1"
                      >
                        登录手机号 <span className="text-text-error-primary">*</span>
                      </label>
                      <input
                        id="register-member-phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        required
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="13800138000 或 +86 13800138000"
                        data-testid="register-member-phone"
                        className="w-full px-3 py-2 text-sm font-mono-tabular bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
                      />
                      <p className="mt-1 text-[11px] text-text-tertiary">
                        {CHINA_MOBILE_HINT}
                      </p>
                    </div>
                    <div>
                      <label
                        htmlFor="register-member-email"
                        className="block font-semibold text-text-secondary mb-1"
                      >
                        联系邮箱（选填）
                      </label>
                      <input
                        id="register-member-email"
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="name@company.com"
                        data-testid="register-member-email"
                        className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
                      />
                      <p className="mt-1 text-[11px] text-text-tertiary">
                        仅作联系与账号识别，选填
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="rounded-lg border border-separator-border bg-background-secondary-default px-3 py-2 text-[11px] text-text-tertiary">
                  离职档案仅保存成员资料，不创建登录账号。
                </p>
              )}

              {regStatus === 'active' && (
                <label className="flex items-center gap-2 p-3 rounded-lg bg-background-secondary-default border border-border-button-default cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regEnableProbation}
                    onChange={(e) => setRegEnableProbation(e.target.checked)}
                    className="rounded border-border-button-hover text-accent-600 focus:ring-border-focus-ring"
                  />
                  <span className="text-text-secondary font-medium">
                    同步开启试用期考核计划（纳入目标看板试用期追踪）
                  </span>
                </label>
              )}

              {regError && (
                <div
                  role="alert"
                  data-testid="register-member-error"
                  className="rounded-lg border border-border-error-default/50 bg-background-tertiary-error/40 px-3 py-2 text-[11px] text-text-error-primary"
                >
                  {regError}
                </div>
              )}

              <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-separator-border">
                <button
                  type="button"
                  onClick={() => {
                    setRegError(null);
                    setRegisterModalOpen(false);
                  }}
                  disabled={regSubmitting}
                  className="px-4 py-2 text-xs font-medium text-text-secondary bg-background-primary-default border border-border-button-default rounded-lg hover:bg-background-secondary-default cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={regSubmitting}
                  data-testid="submit-register-member-btn"
                  className="px-4 py-2 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {regSubmitting ? '登记中...' : '确认登记'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
