'use client';

import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownWideNarrow,
  ArrowRightLeft,
  Award,
  Command,
  Search,
  Bell,
  BookOpen,
  ChevronDown,
  Compass,
  FilePlus2,
  FileText,
  FolderKanban,
  GitPullRequest,
  HelpCircle,
  Inbox,
  ListTodo,
  LogOut,
  Menu,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Target,
  Users,
  X,
} from 'lucide-react';
// 客户端不再打包 3300 行种子数据：工作区集合在登录后由
// /api/workspace 返回的服务端快照（SQLite 持久化）完整填充，
// 挂载期的本地占位只需空数组。
import { DEFAULT_USER_SETTINGS } from './config/workspaceConfig';
import {
  AiAgentWorker,
  AppNotification,
  AuthUser,
  CrystalAcquisitionRecord,
  CrystalShipment,
  DailyReportEntry,
  DispatchRecord,
  DossierEvaluationItem,
  EmploymentStatus,
  FdeMember,
  FdeProject,
  FdeTask,
  GlobalContextMenuState,
  GoalStatus,
  KnowledgeCategory,
  KnowledgeLayerId,
  KnowledgeTowerLayer,
  MemberDossier,
  MemberProbationPlan,
  MoleVariant,
  MonthlyPerformanceRecord,
  NotificationCategory,
  OkrCanvasNode,
  OpenGlobalContextMenuFn,
  PerspectiveMode,
  ProjectIssue,
  RawRequirement,
  SelectedEntity,
  SpatialEvent,
  TransferBeam,
  UserSettings,
  VacantBpSlot,
  WorkGoal,
  WorkMode,
  WorkbenchView,
} from './types/fde';
import type {
  NewRequirementPayload,
  PlanNewGoalPayload,
} from './components/RequirementsWorkbenchView';
import type { NewIssuePayload } from './components/IssueWorkbenchView';
import type { RegisterMemberPayload } from './components/MembersWorkbenchView';
import type { SaveProfilePatch } from './components/PersonalSettingsModal';
import { apiClient, DirectoryAccountItem } from './utils/apiClient';
import type { WorkspaceCollections } from './server/db';
import {
  NewTaskPayload,
  mapTaskTypeToCategory,
} from './utils/taskHelpers';
import {
  CockpitKpiKey,
  computeBottlenecks,
  computeCockpitUrgencyScores,
  computeMemberMetrics,
  computeWeightedPerformance,
  evaluateKnowledgeLayerMaintenance,
} from './utils/fdeMetrics';
import { IsometricCockpitStage } from './components/IsometricCockpitStage';
import { RealtimeChartsPanel } from './components/RealtimeChartsPanel';
import { InspectorPanel } from './components/InspectorPanel';
import { DailyReportMonitorPanel } from './components/DailyReportMonitorPanel';
import { CockpitCommandMatrix } from './components/CockpitCommandMatrix';

const DispatchModal = lazy(() =>
  import('./components/DispatchModal').then((m) => ({ default: m.DispatchModal })),
);
const DailyReportModal = lazy(() =>
  import('./components/DailyReportModal').then((m) => ({ default: m.DailyReportModal })),
);
const DailyReportsView = lazy(() =>
  import('./components/DailyReportsView').then((m) => ({
    default: m.DailyReportsView,
  })),
);
const ProjectsMatrixView = lazy(() =>
  import('./components/SecondaryWorkbenchViews').then((m) => ({
    default: m.ProjectsMatrixView,
  })),
);
const GoalsWorkbenchView = lazy(() =>
  import('./components/GoalsWorkbenchView').then((m) => ({
    default: m.GoalsWorkbenchView,
  })),
);
const KnowledgeBaseView = lazy(() =>
  import('./components/KnowledgeBaseView').then((m) => ({
    default: m.KnowledgeBaseView,
  })),
);
const MembersWorkbenchView = lazy(() =>
  import('./components/MembersWorkbenchView').then((m) => ({
    default: m.MembersWorkbenchView,
  })),
);
const RequirementsWorkbenchView = lazy(() =>
  import('./components/RequirementsWorkbenchView').then((m) => ({
    default: m.RequirementsWorkbenchView,
  })),
);
const TasksWorkbenchView = lazy(() =>
  import('./components/TasksWorkbenchView').then((m) => ({
    default: m.TasksWorkbenchView,
  })),
);
const AuthScreen = lazy(() =>
  import('./components/AuthScreen').then((m) => ({
    default: m.AuthScreen,
  })),
);
const PersonalSettingsModal = lazy(() =>
  import('./components/PersonalSettingsModal').then((m) => ({
    default: m.PersonalSettingsModal,
  })),
);
const NotificationCenterPanel = lazy(() =>
  import('./components/NotificationCenterPanel').then((m) => ({
    default: m.NotificationCenterPanel,
  })),
);
const HelpManualView = lazy(() =>
  import('./components/HelpManualView').then((m) => ({
    default: m.HelpManualView,
  })),
);
const IssueWorkbenchView = lazy(() =>
  import('./components/IssueWorkbenchView').then((m) => ({
    default: m.IssueWorkbenchView,
  })),
);
const PerformanceWorkbenchView = lazy(() =>
  import('./components/PerformanceWorkbenchView').then((m) => ({
    default: m.PerformanceWorkbenchView,
  })),
);

export default function App() {
  const [authLoading, setAuthLoading] = useState(true);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [authDirectory, setAuthDirectory] = useState<DirectoryAccountItem[]>([]);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [userSettings, setUserSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [activeView, setActiveView] = useState<WorkbenchView>(DEFAULT_USER_SETTINGS.defaultView);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [projects, setProjects] = useState<FdeProject[]>([]);
  const [members, setMembers] = useState<FdeMember[]>([]);
  const [aiAgents, setAiAgents] = useState<AiAgentWorker[]>([]);
  const [tasks, setTasks] = useState<FdeTask[]>([]);
  const [dailyReports, setDailyReports] = useState<DailyReportEntry[]>([]);
  const [vacantBpSlots, setVacantBpSlots] = useState<VacantBpSlot[]>([]);
  const [knowledgeLayers, setKnowledgeLayers] = useState<KnowledgeTowerLayer[]>([]);
  const [dispatchLogs, setDispatchLogs] = useState<DispatchRecord[]>([]);
  const [workGoals, setWorkGoals] = useState<WorkGoal[]>([]);
  const [okrNodes, setOkrNodes] = useState<OkrCanvasNode[]>([]);
  const [probationPlans, setProbationPlans] = useState<MemberProbationPlan[]>([]);
  const [requirements, setRequirements] = useState<RawRequirement[]>([]);
  const [issues, setIssues] = useState<ProjectIssue[]>([]);
  const [performanceRecords, setPerformanceRecords] = useState<MonthlyPerformanceRecord[]>([]);
  const [memberDossiers, setMemberDossiers] = useState<MemberDossier[]>([]);

  const [perspective, setPerspective] = useState<PerspectiveMode>(
    DEFAULT_USER_SETTINGS.defaultPerspective,
  );
  const [selected, setSelected] = useState<SelectedEntity>(null);
  const [highlightBottlenecksOnly, setHighlightBottlenecksOnly] = useState(false);
  const [cockpitAutoOrganized, setCockpitAutoOrganized] = useState(false);
  const [isStageFullscreen, setIsStageFullscreen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const [isLiveStreaming, setIsLiveStreaming] = useState<boolean>(
    DEFAULT_USER_SETTINGS.autoLiveStreaming,
  );
  const [throughputSeries, setThroughputSeries] = useState<number[]>([
    72, 75, 74, 79, 82, 80, 84, 86, 85, 88,
  ]);

  const [dispatchModalState, setDispatchModalState] = useState<{
    open: boolean;
    taskId?: string;
    toMemberId?: string;
    reason?: string;
  }>({ open: false });

  const [reportModalOpen, setReportModalOpen] = useState(false);

  const [toastMessage, setToastMessage] = useState<{
    text: string;
    logId?: string;
  } | null>(null);
  const [workspaceSaveState, setWorkspaceSaveState] = useState<
    'idle' | 'pending' | 'saving' | 'saved' | 'error'
  >('idle');

  const [spatialEvents, setSpatialEvents] = useState<SpatialEvent[]>([]);
  const [activeTransferBeam, setActiveTransferBeam] = useState<TransferBeam | null>(null);
  const [activeCrystalShipments, setActiveCrystalShipments] = useState<CrystalShipment[]>([]);
  const [cheerCounts, setCheerCounts] = useState<Record<string, number>>({});

  // Global Right-Click Context Menu State (viewport-fixed, scroll-stable)
  const [globalContextMenu, setGlobalContextMenu] = useState<GlobalContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
    title: '',
    actions: [],
  });
  const globalContextMenuRef = useRef<HTMLDivElement | null>(null);
  const commandInputRef = useRef<HTMLInputElement | null>(null);
  const commandTriggerRef = useRef<HTMLButtonElement | null>(null);
  const commandWasOpenRef = useRef(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [commandActiveIdx, setCommandActiveIdx] = useState(0);

  const closeGlobalContextMenu = useCallback(() => {
    setGlobalContextMenu((prev) =>
      prev.visible
        ? { ...prev, visible: false, quickGroups: undefined, actions: [] }
        : prev,
    );
  }, []);

  const openGlobalContextMenu: OpenGlobalContextMenuFn = useCallback((e, payload) => {
    e.preventDefault();
    e.stopPropagation();
    setAccountMenuOpen(false);
    setGlobalContextMenu({
      visible: true,
      x: e.clientX,
      y: e.clientY,
      ...payload,
    });
  }, []);

  useEffect(() => {
    if (!globalContextMenu.visible) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (e.button === 2) return;
      if (
        globalContextMenuRef.current &&
        !globalContextMenuRef.current.contains(e.target as Node)
      ) {
        closeGlobalContextMenu();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeGlobalContextMenu();
      }
    };
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [globalContextMenu.visible, closeGlobalContextMenu]);

  useLayoutEffect(() => {
    if (!globalContextMenu.visible || !globalContextMenuRef.current) return;
    const el = globalContextMenuRef.current;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    const rect = el.getBoundingClientRect();
    const pad = 10;

    let nextX = globalContextMenu.x;
    if (nextX + rect.width > vw - pad) {
      nextX =
        globalContextMenu.x - rect.width >= pad
          ? globalContextMenu.x - rect.width
          : Math.max(pad, vw - rect.width - pad);
    }
    nextX = Math.max(pad, nextX);

    let nextY = globalContextMenu.y;
    if (nextY + rect.height > vh - pad) {
      nextY =
        globalContextMenu.y - rect.height >= pad
          ? globalContextMenu.y - rect.height
          : Math.max(pad, vh - rect.height - pad);
    }
    nextY = Math.max(pad, nextY);

    el.style.left = `${nextX}px`;
    el.style.top = `${nextY}px`;
  }, [
    globalContextMenu.visible,
    globalContextMenu.x,
    globalContextMenu.y,
    globalContextMenu.title,
    globalContextMenu.actions.length,
    globalContextMenu.quickGroups?.length,
  ]);

  useEffect(() => {
    closeGlobalContextMenu();
  }, [activeView, closeGlobalContextMenu]);

  const pushSpatialEvent = useCallback(
    (
      entityType: 'project' | 'member' | 'agent' | 'knowledge-tower',
      entityId: string,
      text: string,
      tone: 'info' | 'success' | 'alert' = 'info',
    ) => {
      const id = `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setSpatialEvents((prev) => [
        ...prev.slice(-4),
        { id, entityType, entityId, text, tone, createdAt: Date.now() },
      ]);
      window.setTimeout(() => {
        setSpatialEvents((prev) => prev.filter((e) => e.id !== id));
      }, 3400);
    },
    [],
  );

  const launchCrystalShipment = useCallback(
    (fromMemberId: string, targetLayerId: KnowledgeLayerId, label: string) => {
      const id = `ship-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setActiveCrystalShipments((prev) => [
        ...prev.slice(-4),
        { id, fromMemberId, targetLayerId, label, createdAt: Date.now() },
      ]);
      window.setTimeout(() => {
        setActiveCrystalShipments((prev) => prev.filter((s) => s.id !== id));
      }, 1850);
    },
    [],
  );

  const memberMetrics = useMemo(
    () => computeMemberMetrics(members, tasks),
    [members, tasks],
  );

  const activeMembers = useMemo(
    () => members.filter((m) => m.employmentStatus !== 'resigned'),
    [members],
  );

  const activeMemberMetrics = useMemo(
    () => memberMetrics.filter((m) => m.member.employmentStatus !== 'resigned'),
    [memberMetrics],
  );

  const bottlenecks = useMemo(
    () => computeBottlenecks(projects, activeMemberMetrics, tasks),
    [projects, activeMemberMetrics, tasks],
  );

  const criticalPenaltyRef = useRef(0);
  criticalPenaltyRef.current = bottlenecks.filter((b) => b.severity === 'critical').length;
  const membersRef = useRef(members);
  membersRef.current = members;
  const projectsRef = useRef(projects);
  projectsRef.current = projects;
  const dailyReportsRef = useRef(dailyReports);
  dailyReportsRef.current = dailyReports;
  const knowledgeLayersRef = useRef(knowledgeLayers);
  knowledgeLayersRef.current = knowledgeLayers;
  const aiAgentsRef = useRef(aiAgents);
  aiAgentsRef.current = aiAgents;
  const memberMetricsRef = useRef(memberMetrics);
  memberMetricsRef.current = memberMetrics;
  const requirementsRef = useRef(requirements);
  requirementsRef.current = requirements;
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const userSettingsRef = useRef(userSettings);
  userSettingsRef.current = userSettings;

  const workspaceHydratedRef = useRef(false);
  const lastSyncedRefs = useRef<Partial<WorkspaceCollections>>({});
  const pendingSaveRef = useRef<Partial<WorkspaceCollections>>({});
  const demoSnapshotsRef = useRef<Partial<WorkspaceCollections>>({});
  const saveTimerRef = useRef<number | null>(null);
  const saveRetryTimerRef = useRef<number | null>(null);
  const saveAttemptRef = useRef(0);
  const [saveRetryNonce, setSaveRetryNonce] = useState(0);

  const applyWorkspaceSnapshot = useCallback((ws: WorkspaceCollections) => {
    lastSyncedRefs.current = { ...ws };
    workspaceHydratedRef.current = true;
    setProjects(ws.projects);
    setMembers(ws.members);
    setAiAgents(ws.aiAgents);
    setTasks(ws.tasks);
    setDailyReports(ws.dailyReports);
    setVacantBpSlots(ws.vacantBpSlots);
    setKnowledgeLayers(ws.knowledgeLayers);
    setDispatchLogs(ws.dispatchLogs);
    setWorkGoals(ws.workGoals);
    setOkrNodes(ws.okrNodes);
    setProbationPlans(ws.probationPlans);
    setRequirements(ws.requirements);
    setIssues(ws.issues);
    setPerformanceRecords(ws.performanceRecords);
    setMemberDossiers(ws.memberDossiers);
    setNotifications(ws.notifications);
  }, []);

  const hydrateAuthenticatedSession = useCallback(async () => {
    const res = await apiClient.getWorkspace();
    setCurrentUser(res.user);
    setUserSettings(res.settings);
    setActiveView(res.settings.defaultView);
    setPerspective(res.settings.defaultPerspective);
    setIsLiveStreaming(res.settings.autoLiveStreaming);
    applyWorkspaceSnapshot(res.workspace);
  }, [applyWorkspaceSnapshot]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const sess = await apiClient.getSession();
        if (!active) return;
        setNeedsBootstrap(sess.needsBootstrap);
        setAuthDirectory(sess.directory ?? []);
        if (sess.authenticated) {
          await hydrateAuthenticatedSession();
        }
      } catch {
        // Fallback to auth screen cleanly on transient startup error
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [hydrateAuthenticatedSession]);

  // Atomically commit changed domain collections to SQLite in batched transactions.
  // 失败时保留 dirty 数据并指数退避重试，避免静默丢失用户修改。
  useEffect(() => {
    if (!workspaceHydratedRef.current || !currentUser) return;

    const currentSnapshot: WorkspaceCollections = {
      projects,
      members,
      aiAgents,
      tasks,
      dailyReports,
      vacantBpSlots,
      knowledgeLayers,
      dispatchLogs,
      workGoals,
      okrNodes,
      probationPlans,
      requirements,
      issues,
      performanceRecords,
      memberDossiers,
      notifications,
    };

    const delta = { ...pendingSaveRef.current } as Partial<WorkspaceCollections>;
    (Object.keys(currentSnapshot) as Array<keyof WorkspaceCollections>).forEach((key) => {
      if (currentUser.role === 'bp_viewer' && key !== 'notifications') return;
      if (currentSnapshot[key] !== lastSyncedRefs.current[key]) {
        (delta as Record<string, unknown>)[key] = currentSnapshot[key];
      }
    });

    const demoSnapshots = demoSnapshotsRef.current;
    (Object.keys(demoSnapshots) as Array<keyof WorkspaceCollections>).forEach((key) => {
      const demoSnapshot = demoSnapshots[key];
      if (currentSnapshot[key] === demoSnapshot) {
        (lastSyncedRefs.current as Record<string, unknown>)[key] = demoSnapshot;
        delete (delta as Partial<Record<keyof WorkspaceCollections, unknown>>)[key];
        delete demoSnapshots[key];
      }
    });
    if (Object.keys(delta).length === 0) return;
    pendingSaveRef.current = delta;
    setWorkspaceSaveState('pending');

    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      const payload = pendingSaveRef.current;
      if (Object.keys(payload).length === 0) return;
      // 把本次请求从 dirty 队列中取出；请求期间的新修改会进入新的队列，
      // 防止旧请求成功后覆盖或丢掉用户刚刚产生的变更。
      pendingSaveRef.current = {};
      setWorkspaceSaveState('saving');
      const payloadBytes = new Blob([JSON.stringify(payload)]).size;
      const startedAt = performance.now();
      void apiClient.commitWorkspace(payload)
        .then(() => {
          const durationMs = Math.round(performance.now() - startedAt);
          console.info('[workspace-save]', {
            durationMs,
            payloadBytes,
            collections: Object.keys(payload),
          });
          Object.keys(payload).forEach((key) => {
            (lastSyncedRefs.current as Record<string, unknown>)[key] = payload[key];
          });
          saveAttemptRef.current = 0;
          if (Object.keys(pendingSaveRef.current).length === 0) {
            setWorkspaceSaveState('saved');
          }
        })
        .catch(() => {
          saveAttemptRef.current += 1;
          // 失败：把 payload 放回 dirty 队列等待退避重试，不更新同步基线
          pendingSaveRef.current = { ...payload, ...pendingSaveRef.current };
          setWorkspaceSaveState('error');
          const retryDelay = Math.min(30_000, 1_000 * 2 ** Math.min(saveAttemptRef.current - 1, 4));
          if (saveRetryTimerRef.current !== null) window.clearTimeout(saveRetryTimerRef.current);
          saveRetryTimerRef.current = window.setTimeout(() => {
            setSaveRetryNonce((value) => value + 1);
          }, retryDelay);
        });
    }, 500);

    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, [
    currentUser,
    projects,
    members,
    aiAgents,
    tasks,
    dailyReports,
    vacantBpSlots,
    knowledgeLayers,
    dispatchLogs,
    workGoals,
    okrNodes,
    probationPlans,
    requirements,
    issues,
    performanceRecords,
    memberDossiers,
    notifications,
  ]);

  // 指数退避后的重试：重新提交仍处于 dirty 的集合。
  useEffect(() => {
    if (saveRetryNonce === 0) return;
    if (!workspaceHydratedRef.current || !currentUser) return;
    const snapshot = pendingSaveRef.current;
    if (Object.keys(snapshot).length === 0) return;
    setWorkspaceSaveState('saving');
    pendingSaveRef.current = {};
    void apiClient.commitWorkspace(snapshot)
      .then(() => {
        Object.keys(snapshot).forEach((key) => {
          (lastSyncedRefs.current as Record<string, unknown>)[key] = snapshot[key];
        });
        saveAttemptRef.current = 0;
        if (Object.keys(pendingSaveRef.current).length === 0) {
          setWorkspaceSaveState('saved');
        }
      })
      .catch(() => {
        saveAttemptRef.current += 1;
        pendingSaveRef.current = { ...snapshot, ...pendingSaveRef.current };
        setWorkspaceSaveState('error');
        const retryDelay = Math.min(30_000, 1_000 * 2 ** Math.min(saveAttemptRef.current - 1, 4));
        if (saveRetryTimerRef.current !== null) window.clearTimeout(saveRetryTimerRef.current);
        saveRetryTimerRef.current = window.setTimeout(() => {
          setSaveRetryNonce((value) => value + 1);
        }, retryDelay);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saveRetryNonce, currentUser]);

  const pushNotification = useCallback(
    (payload: {
      title: string;
      description: string;
      category: NotificationCategory;
      targetView: WorkbenchView;
      targetEntity?: SelectedEntity;
    }) => {
      if (!userSettingsRef.current.notifyInApp) return;
      const nowTime = new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: nowTime,
          read: false,
          ...payload,
        },
        ...prev,
      ]);
    },
    [],
  );

  const emitLivePulse = useCallback(() => {
    setThroughputSeries((prev) => {
      const last = prev[prev.length - 1] ?? 84;
      const drift =
        Math.round((Math.random() - 0.4) * 5) - (criticalPenaltyRef.current > 2 ? 1 : 0);
      const nextVal = Math.max(62, Math.min(98, last + drift));
      if (nextVal === last) return prev;
      return [...prev.slice(1), nextVal];
    });

    // 本次 pulse 产生的业务状态变化（项目进度 / Agent 计数）均为演示数据，
    // 通过同步演示基线的方式跳过自动保存，避免污染 SQLite。

    const activeIdSet = new Set(
      membersRef.current
        .filter((m) => m.employmentStatus !== 'resigned')
        .map((m) => m.id),
    );
    const candidatePool = [
      { type: 'project' as const, id: 'proj-ai-fengge', text: '“峰哥”知识召回 +1% · 晶石入库', tone: 'success' as const },
      { type: 'project' as const, id: 'proj-bp-rnd', text: '产研数三端联调口径排队告警', tone: 'alert' as const },
      { type: 'project' as const, id: 'proj-ai-delivery', text: '端到端交付卡点待企微联动', tone: 'alert' as const },
      { type: 'member' as const, id: 'fde-chuke', text: '一人跨三部掘进超载 115%', tone: 'alert' as const },
      { type: 'member' as const, id: 'fde-mingan', text: '挖出知识晶石 · 正运往巨塔', tone: 'info' as const },
      { type: 'member' as const, id: 'fde-lifu', text: '机动矿车运送工具晶石入塔', tone: 'success' as const },
      { type: 'member' as const, id: 'fde-tianheng', text: '报修矿坑沉淀 SOP 晶石 +1', tone: 'success' as const },
    ].filter((c) => c.type !== 'member' || activeIdSet.has(c.id));
    const picked = candidatePool[Math.floor(Math.random() * candidatePool.length)];
    if (picked) {
      pushSpatialEvent(picked.type, picked.id, picked.text, picked.tone);
    }

    const activeAgents = aiAgentsRef.current.filter((a) => a.status !== 'paused');
    if (activeAgents.length > 0 && Math.random() > 0.45) {
      const pickedAgent = activeAgents[Math.floor(Math.random() * activeAgents.length)];
      const nowTime = new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      const pulseNote =
        pickedAgent.domain === 'reports'
          ? '归集日报状态 +1'
          : pickedAgent.domain === 'knowledge'
          ? '巡检知识塔 10 层'
          : pickedAgent.domain === 'projects'
          ? '核验矿区里程碑 SLA'
          : '测算跨区余量完成';
      const nextAiAgents = aiAgentsRef.current.map((a) =>
        a.id === pickedAgent.id
          ? { ...a, tasksCompletedToday: a.tasksCompletedToday + 1, lastSyncTime: nowTime }
          : a,
      );
      setAiAgents(nextAiAgents);
      // 演示数据：记录演示快照，自动保存时跳过该集合
      demoSnapshotsRef.current.aiAgents = nextAiAgents;
      lastSyncedRefs.current.aiAgents = nextAiAgents;
      pushSpatialEvent('agent', pickedAgent.id, pulseNote, 'info');
    }

    const curMembers = membersRef.current.filter(
      (m) => m.employmentStatus !== 'resigned',
    );
    const curLayers = knowledgeLayersRef.current;
    const randomMember = curMembers[Math.floor(Math.random() * curMembers.length)];
    const randomLayer = curLayers[Math.floor(Math.random() * curLayers.length)];
    if (randomMember && randomLayer) {
      launchCrystalShipment(
        randomMember.id,
        randomLayer.id,
        `${randomMember.name} → ${randomLayer.floorNumber}F ${randomLayer.name}`,
      );
    }

    setProjects((prev) => {
      let changed = false;
      const next = prev.map((p) => {
        if (p.status === 'nominal' && p.progress < 97 && Math.random() > 0.55) {
          changed = true;
          return {
            ...p,
            progress: p.progress + 1,
            monthlyGoalPct: Math.min(100, p.monthlyGoalPct + 1),
          };
        }
        return p;
      });
      if (changed) {
        // 演示数据：记录演示快照，自动保存时跳过该集合
        demoSnapshotsRef.current.projects = next;
        lastSyncedRefs.current.projects = next;
      }
      return changed ? next : prev;
    });
  }, [pushSpatialEvent, launchCrystalShipment]);

  const handleDispatchCrystalDemo = useCallback(() => {
    const samplePairs: Array<{ memberId: string; layerId: KnowledgeLayerId; text: string }> = [
      { memberId: 'fde-mingan', layerId: 'ai-trends', text: '明安运送 10F AI 行业动态晶石' },
      { memberId: 'fde-chuke', layerId: 'tech-docs', text: '楚客运送 3F 技术资料晶石' },
      { memberId: 'fde-cunzhong', layerId: 'norms', text: '存中运送 1F 制度规范晶石' },
      { memberId: 'fde-jiding', layerId: 'skills', text: '基定运送 7F 技能晶石' },
      { memberId: 'fde-moke', layerId: 'cases', text: '墨轲运送 4F 项目案例晶石' },
      { memberId: 'fde-tianheng', layerId: 'training', text: '田横运送 6F 培训材料晶石' },
      { memberId: 'fde-lifu', layerId: 'repos', text: '立夫运送 9F 代码仓晶石' },
    ];
    const picked = samplePairs[Math.floor(Math.random() * samplePairs.length)];
    const layer = knowledgeLayersRef.current.find((l) => l.id === picked.layerId);
    launchCrystalShipment(picked.memberId, picked.layerId, picked.text);
    pushSpatialEvent('member', picked.memberId, '驾驶矿车装满晶石 · 发往知识塔', 'info');
    window.setTimeout(() => {
      pushSpatialEvent(
        'knowledge-tower',
        picked.layerId,
        `矿车卸货入塔：${layer?.floorNumber ?? ''}F ${layer?.name ?? ''}`,
        'success',
      );
    }, 950);
  }, [launchCrystalShipment, pushSpatialEvent]);

  const handleCheerMember = useCallback(
    (memberId: string) => {
      const targetMember = membersRef.current.find((m) => m.id === memberId);
      setCheerCounts((prev) => ({
        ...prev,
        [memberId]: (prev[memberId] ?? 0) + 1,
      }));
      pushSpatialEvent('member', memberId, `收到「加油」鼓励！干劲 +1`, 'success');
      if (targetMember) {
        setToastMessage({
          text: `已向 ${targetMember.name} 发送「加油」`,
        });
      }
    },
    [pushSpatialEvent],
  );

  const handleRunAiAgentCycle = useCallback(
    (agentId: string) => {
      const target = aiAgentsRef.current.find((a) => a.id === agentId);
      if (!target) return;
      const nowTime = new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });

      let outputLine = `${nowTime} 完成一次自动巡检`;
      if (target.domain === 'reports') {
        const curReports = dailyReportsRef.current;
        const openRisks = curReports.flatMap((r) => r.risks).filter((rk) => !rk.resolved).length;
        outputLine = `${nowTime} 复核 ${curReports.length} 份日报 · 待解风险 ${openRisks} 条`;
      } else if (target.domain === 'knowledge') {
        const layers = knowledgeLayersRef.current;
        const total = layers.reduce((s, l) => s + l.items.length, 0);
        const maint = layers.filter((l) => evaluateKnowledgeLayerMaintenance(l).needsMaintenance).length;
        outputLine = `${nowTime} 盘点知识塔 ${total} 篇 · 重点维护 ${maint} 层`;
      } else if (target.domain === 'projects') {
        const projs = projectsRef.current;
        const alerts = projs.filter((p) => p.status !== 'nominal').length;
        outputLine = `${nowTime} 跟进 ${projs.length} 个矿区 · 预警阻塞 ${alerts} 处`;
      } else {
        const mmList = memberMetricsRef.current.filter(
          (m) => m.member.employmentStatus !== 'resigned',
        );
        const over = mmList.filter((m) => m.loadPct > 100).length;
        const freeSum = mmList.reduce((s, m) => s + m.freeHours, 0);
        outputLine = `${nowTime} 测算负荷：超载 ${over} 人 · 可调度余量 ${freeSum}h`;
      }

      setAiAgents((prev) =>
        prev.map((a) =>
          a.id === agentId
            ? {
                ...a,
                status: a.status === 'paused' ? 'running' : a.status,
                tasksCompletedToday: a.tasksCompletedToday + 1,
                pendingQueue: Math.max(0, a.pendingQueue - 1),
                lastSyncTime: nowTime,
                recentOutputs: [outputLine, ...a.recentOutputs].slice(0, 6),
              }
            : a,
        ),
      );
      pushSpatialEvent('agent', agentId, '巡检完成 +1', 'success');
      setToastMessage({ text: `${target.name}（${target.role}）${outputLine}` });
    },
    [pushSpatialEvent],
  );

  const handleToggleAiAgentStatus = useCallback(
    (agentId: string) => {
      const target = aiAgentsRef.current.find((a) => a.id === agentId);
      if (!target) return;
      const nextStatus: AiAgentWorker['status'] =
        target.status === 'paused'
          ? target.pendingQueue > 1
            ? 'busy'
            : 'running'
          : 'paused';
      setAiAgents((prev) =>
        prev.map((a) => (a.id === agentId ? { ...a, status: nextStatus } : a)),
      );
      pushSpatialEvent(
        'agent',
        agentId,
        nextStatus === 'paused' ? '已暂停调度' : '已恢复运行',
        nextStatus === 'paused' ? 'info' : 'success',
      );
    },
    [pushSpatialEvent],
  );

  useEffect(() => {
    const t = window.setTimeout(() => {
      pushSpatialEvent('project', 'proj-bp-rnd', '一人跨三部负荷告警', 'alert');
      pushSpatialEvent('member', 'fde-lifu', '机动矿车待命 18h', 'success');
      pushSpatialEvent('agent', 'agent-fengyi', '已归集 7 份企微日报', 'info');
    }, 650);
    return () => window.clearTimeout(t);
  }, [pushSpatialEvent]);

  useEffect(() => {
    if (!isLiveStreaming) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        emitLivePulse();
      }
    }, 2800);
    return () => window.clearInterval(timer);
  }, [isLiveStreaming, emitLivePulse]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 5500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    if (!isStageFullscreen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsStageFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isStageFullscreen]);

  const handleSelectEntity = useCallback((entity: SelectedEntity) => {
    setSelected(entity);
    if (entity) {
      setInspectorOpen(true);
    }
  }, []);

  // Summary KPIs
  const avgLoadPct = useMemo(() => {
    const total = activeMemberMetrics.reduce((s, m) => s + m.loadPct, 0);
    return Math.round(total / Math.max(1, activeMemberMetrics.length));
  }, [activeMemberMetrics]);

  const overloadedCount = activeMemberMetrics.filter(
    (m) => m.loadPct > userSettings.overloadThresholdPct,
  ).length;
  const avgMonthlyGoal = Math.round(
    projects.reduce((s, p) => s + p.monthlyGoalPct, 0) / Math.max(1, projects.length),
  );
  const avgMonthlyTarget = Math.round(
    projects.reduce((s, p) => s + p.monthlyGoalTarget, 0) / Math.max(1, projects.length),
  );
  const openRisksCount = dailyReports
    .flatMap((r) => r.risks)
    .filter((rk) => !rk.resolved).length;
  const openTodosCount = dailyReports
    .flatMap((r) => r.todos)
    .filter((td) => !td.done).length;
  const totalKnowledgeDocs = useMemo(
    () => knowledgeLayers.reduce((s, layer) => s + layer.items.length, 0),
    [knowledgeLayers],
  );
  const pendingReqCount = useMemo(
    () => requirements.filter((r) => r.status === 'new' || r.status === 'triaging').length,
    [requirements],
  );
  const plannedReqCount = useMemo(
    () => requirements.filter((r) => r.status === 'planned').length,
    [requirements],
  );
  const okrAvgPct = useMemo(
    () =>
      okrNodes.length > 0
        ? Math.round(okrNodes.reduce((s, n) => s + n.progressPct, 0) / okrNodes.length)
        : avgMonthlyGoal,
    [okrNodes, avgMonthlyGoal],
  );
  const activeProbationCount = useMemo(
    () => probationPlans.filter((p) => p.enabled).length,
    [probationPlans],
  );
  const totalMemberCrystals = useMemo(
    () =>
      memberDossiers.reduce(
        (sum, d) =>
          sum + (d.crystalRecords ?? []).reduce((s, cr) => s + cr.crystals, 0),
        0,
      ),
    [memberDossiers],
  );
  const latestPerfSummary = useMemo(() => {
    const decRecords = performanceRecords.filter((r) => r.month === '2026-12');
    const avg =
      decRecords.length > 0
        ? Number(
            (
              decRecords.reduce(
                (s, r) => s + computeWeightedPerformance(r).weightedTotal,
                0,
              ) / decRecords.length
            ).toFixed(1),
          )
        : 0;
    const finalized = decRecords.filter((r) => r.status === 'finalized').length;
    return { avg, finalized, total: decRecords.length };
  }, [performanceRecords]);

  const handleOpenDispatch = useCallback(
    (opts?: { taskId?: string; toMemberId?: string; reason?: string }) => {
      if (currentUserRef.current?.role === 'bp_viewer') {
        setToastMessage({
          text: '当前账号为「业务方」只读视角，暂不支持跨区调度（可在右上角切换负责人或管理员账号）',
        });
        return;
      }
      setDispatchModalState({
        open: true,
        taskId: opts?.taskId,
        toMemberId: opts?.toMemberId,
        reason: opts?.reason,
      });
    },
    [],
  );

  const cockpitUrgency = useMemo(
    () =>
      computeCockpitUrgencyScores({
        projects,
        tasks,
        memberMetrics: activeMemberMetrics,
        dailyReports,
        requirements,
        okrNodes,
        knowledgeLayers,
        aiAgents,
        issues,
        performanceRecords,
        overloadThresholdPct: userSettings.overloadThresholdPct,
      }),
    [
      projects,
      tasks,
      memberMetrics,
      dailyReports,
      requirements,
      okrNodes,
      knowledgeLayers,
      aiAgents,
      issues,
      performanceRecords,
      userSettings.overloadThresholdPct,
    ],
  );

  const handleToggleCockpitAutoOrganize = useCallback(() => {
    setCockpitAutoOrganized((prev) => {
      const next = !prev;
      setToastMessage({
        text: next
          ? '已按任务阻塞优先级自动整理驾驶舱：最紧急指标与任务已置顶展示'
          : '已恢复驾驶舱默认布局排序',
      });
      return next;
    });
  }, []);

  const handleToggleBottleneckHighlight = useCallback(
    () => setHighlightBottlenecksOnly((v) => !v),
    [],
  );

  const handleToggleFullscreen = useCallback(
    () => setIsStageFullscreen((v) => !v),
    [],
  );

  const handleToggleInspector = useCallback(
    () => setInspectorOpen((v) => !v),
    [],
  );

  const handleQuickDispatchFromEntity = useCallback(
    (entity: { type: 'project' | 'member'; id: string }) => {
      if (entity.type === 'project') {
        const t = tasks.find((tk) => tk.projectId === entity.id);
        handleOpenDispatch({ taskId: t?.id });
      } else {
        const t = tasks.find((tk) => tk.assigneeId === entity.id);
        handleOpenDispatch({ taskId: t?.id });
      }
    },
    [tasks, handleOpenDispatch],
  );

  const handleConfirmDispatch = ({
    taskId,
    toMemberId,
    reason,
  }: {
    taskId: string;
    toMemberId: string;
    reason: string;
  }) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    const fromMember = members.find((m) => m.id === task.assigneeId);
    const toMember = members.find((m) => m.id === toMemberId);
    const proj = projects.find((p) => p.id === task.projectId);
    if (!fromMember || !toMember || fromMember.id === toMember.id) return;

    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              assigneeId: toMemberId,
              isBottleneck: false,
            }
          : t,
      ),
    );

    if (proj && proj.status === 'critical') {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === proj.id
            ? {
                ...p,
                progress: Math.min(p.targetProgress, p.progress + 6),
                monthlyGoalPct: Math.min(100, p.monthlyGoalPct + 4),
                status: 'warning',
                blockerSummary: `已跨区调派 ${toMember.name} 增援`,
              }
            : p,
        ),
      );
    }

    const logId = `log-${Date.now()}`;
    const newRecord: DispatchRecord = {
      id: logId,
      timestamp: new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
      taskId,
      taskTitle: task.title,
      projectName: proj?.name ?? '未命名矿区',
      fromMemberId: fromMember.id,
      fromMemberName: fromMember.name,
      toMemberId: toMember.id,
      toMemberName: toMember.name,
      hoursMoved: task.hours,
      reason,
    };

    setDispatchLogs((prev) => [newRecord, ...prev]);
    setSelected({ type: 'member', id: toMember.id });

    const beamId = `beam-${Date.now()}`;
    setActiveTransferBeam({
      id: beamId,
      fromMemberId: fromMember.id,
      toMemberId: toMember.id,
      hours: task.hours,
      taskTitle: task.title,
    });
    window.setTimeout(() => {
      setActiveTransferBeam((cur) => (cur?.id === beamId ? null : cur));
    }, 2200);

    pushSpatialEvent('member', fromMember.id, `卸下矿箱 -${task.hours}h`, 'info');
    pushSpatialEvent('member', toMember.id, `跨区接管 +${task.hours}h`, 'success');

    const dispatchTime = new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    setAiAgents((prev) =>
      prev.map((a) =>
        a.id === 'agent-fengsi'
          ? {
              ...a,
              tasksCompletedToday: a.tasksCompletedToday + 1,
              lastSyncTime: dispatchTime,
              recentOutputs: [
                `${dispatchTime} 协同调度：${fromMember.name} → ${toMember.name} (${task.hours}h)`,
                ...a.recentOutputs,
              ].slice(0, 6),
            }
          : a,
      ),
    );

    setToastMessage({
      text: `已将「${task.title}」(${task.hours}h) 从 ${fromMember.name} 跨区调度给 ${toMember.name}`,
      logId,
    });
    pushNotification({
      title: `跨区调度：${fromMember.name} → ${toMember.name}`,
      description: `已将「${task.title}」(${task.hours}h) 调派给 ${toMember.name} 协同支援。`,
      category: 'dispatch',
      targetView: 'members',
    });
  };

  const handleRevertDispatch = (recordId: string) => {
    const rec = dispatchLogs.find((l) => l.id === recordId);
    if (!rec || rec.reverted) return;

    setTasks((prev) =>
      prev.map((t) =>
        t.id === rec.taskId ? { ...t, assigneeId: rec.fromMemberId } : t,
      ),
    );
    setDispatchLogs((prev) =>
      prev.map((l) => (l.id === recordId ? { ...l, reverted: true } : l)),
    );
    setToastMessage({
      text: `已撤销跨区调度，矿箱归还给 ${rec.fromMemberName}`,
    });
  };

  const handleToggleMilestone = useCallback((projectId: string, milestoneId: string) => {
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== projectId) return p;
        const nextMilestones = p.milestones.map((m) =>
          m.id === milestoneId ? { ...m, done: !m.done, blocked: false } : m,
        );
        const doneCount = nextMilestones.filter((m) => m.done).length;
        const ratioProgress = Math.round((doneCount / nextMilestones.length) * 100);
        return {
          ...p,
          milestones: nextMilestones,
          progress: Math.max(p.progress, Math.min(100, ratioProgress)),
          status: doneCount === nextMilestones.length ? 'nominal' : p.status,
        };
      }),
    );
  }, []);

  const handleResolveProjectBlocker = useCallback(
    (projectId: string) => {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? {
                ...p,
                status: p.progress + 5 >= p.targetProgress ? 'nominal' : 'warning',
                blockerSummary: undefined,
                milestones: p.milestones.map((m) => ({ ...m, blocked: false })),
              }
            : p,
        ),
      );
      setTasks((prev) =>
        prev.map((t) => (t.projectId === projectId ? { ...t, isBottleneck: false } : t)),
      );
      setDailyReports((prev) =>
        prev.map((rep) =>
          rep.projectId === projectId
            ? { ...rep, risks: rep.risks.map((rk) => ({ ...rk, resolved: true })) }
            : rep,
        ),
      );
      const resolvedProj = projectsRef.current.find((p) => p.id === projectId);
      const nowTime = new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      setAiAgents((prev) =>
        prev.map((a) =>
          a.id === 'agent-fengsan'
            ? {
                ...a,
                tasksCompletedToday: a.tasksCompletedToday + 1,
                lastSyncTime: nowTime,
                recentOutputs: [
                  `${nowTime} 督办消警：${resolvedProj?.name ?? projectId} 阻塞已化解`,
                  ...a.recentOutputs,
                ].slice(0, 6),
              }
            : a,
        ),
      );
      pushSpatialEvent('project', projectId, '矿区风险已化解', 'success');
      setToastMessage({ text: '已标记矿区风险化解，2.5D 态势已更新' });
    },
    [pushSpatialEvent],
  );

  const handleToggleTodo = useCallback((reportId: string, todoId: string) => {
    setDailyReports((prev) =>
      prev.map((rep) =>
        rep.id === reportId
          ? {
              ...rep,
              todos: rep.todos.map((td) =>
                td.id === todoId ? { ...td, done: !td.done } : td,
              ),
            }
          : rep,
      ),
    );
  }, []);

  const handleToggleRiskResolved = useCallback((reportId: string, riskId: string) => {
    setDailyReports((prev) =>
      prev.map((rep) =>
        rep.id === reportId
          ? {
              ...rep,
              risks: rep.risks.map((rk) =>
                rk.id === riskId ? { ...rk, resolved: !rk.resolved } : rk,
              ),
            }
          : rep,
      ),
    );
  }, []);

  const handleSubmitDailyReport = (parsed: {
    authorType?: 'member' | 'agent';
    memberId: string;
    projectId: string;
    date?: string;
    summary: string;
    riskText: string;
    todoText: string;
    monthlyGoalDelta: number;
    knowledgeTitle: string;
    knowledgeType: '排障 SOP' | '架构复盘' | '实施清单';
    rawText: string;
  }) => {
    const nowTime = new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const authorType = parsed.authorType ?? 'member';
    const reportDate = parsed.date || '2026-12-06';
    const newId = `dr-${Date.now()}`;
    const newEntry: DailyReportEntry = {
      id: newId,
      date: reportDate,
      time: nowTime,
      authorType,
      memberId: parsed.memberId,
      projectId: parsed.projectId,
      summary: parsed.summary,
      monthlyGoalDelta: parsed.monthlyGoalDelta,
      risks: parsed.riskText
        ? [
            {
              id: `rk-${Date.now()}`,
              text: parsed.riskText,
              severity: 'warning',
              resolved: false,
            },
          ]
        : [],
      todos: parsed.todoText
        ? [
            {
              id: `td-${Date.now()}`,
              text: parsed.todoText,
              done: false,
              priority: '高',
            },
          ]
        : [],
      knowledgeDocs: parsed.knowledgeTitle
        ? [
            {
              id: `kn-${Date.now()}`,
              title: parsed.knowledgeTitle,
              docType: parsed.knowledgeType,
            },
          ]
        : [],
      rawText: parsed.rawText,
    };

    setDailyReports((prev) => [newEntry, ...prev]);

    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== parsed.projectId) return p;
        return {
          ...p,
          monthlyGoalPct: Math.min(100, p.monthlyGoalPct + parsed.monthlyGoalDelta),
          knowledgeDocsCount: p.knowledgeDocsCount + (parsed.knowledgeTitle ? 1 : 0),
          blockerSummary: parsed.riskText || p.blockerSummary,
        };
      }),
    );

    if (parsed.knowledgeTitle) {
      if (authorType === 'member') {
        setMembers((prev) =>
          prev.map((m) =>
            m.id === parsed.memberId
              ? { ...m, knowledgeContributed: m.knowledgeContributed + 1 }
              : m,
          ),
        );
      }
      const targetLayerId: KnowledgeLayerId =
        parsed.knowledgeType === '架构复盘'
          ? 'cases'
          : parsed.knowledgeType === '实施清单'
          ? 'templates'
          : 'tech-docs';
      setKnowledgeLayers((prev) =>
        prev.map((layer) =>
          layer.id === targetLayerId
            ? {
                ...layer,
                items: [
                  {
                    id: `kt-${Date.now()}`,
                    title: parsed.knowledgeTitle,
                    authorMemberId:
                      authorType === 'member' ? parsed.memberId : 'fde-mingan',
                    updatedAt: reportDate.slice(5),
                    summary: parsed.summary,
                    sourceProjectId: parsed.projectId,
                  },
                  ...layer.items,
                ],
              }
            : layer,
        ),
      );
      if (authorType === 'member') {
        launchCrystalShipment(parsed.memberId, targetLayerId, parsed.knowledgeTitle);
        const targetLayer = knowledgeLayersRef.current.find((l) => l.id === targetLayerId);
        setMemberDossiers((prev) =>
          prev.map((d) =>
            d.memberId === parsed.memberId
              ? {
                  ...d,
                  crystalRecords: [
                    {
                      id: `cry-dr-${Date.now()}`,
                      date: reportDate,
                      crystals: 1,
                      title: parsed.knowledgeTitle,
                      layerId: targetLayerId,
                      layerLabel: targetLayer
                        ? `${targetLayer.floorNumber}F ${targetLayer.name}`
                        : '3F 技术资料',
                      sourceType: '日报沉淀',
                      projectId: parsed.projectId,
                    },
                    ...(d.crystalRecords ?? []),
                  ],
                }
              : d,
          ),
        );
      }
      pushSpatialEvent(
        'knowledge-tower',
        targetLayerId,
        `知识巨塔入库：${parsed.knowledgeTitle}`,
        'info',
      );
    }

    const reporterName =
      authorType === 'agent'
        ? `${aiAgents.find((a) => a.id === parsed.memberId)?.name ?? 'AI 员工'}(AI)`
        : membersRef.current.find((m) => m.id === parsed.memberId)?.name ?? '成员';

    setAiAgents((prev) =>
      prev.map((a) => {
        if (authorType === 'agent' && a.id === parsed.memberId) {
          return {
            ...a,
            tasksCompletedToday: a.tasksCompletedToday + 1,
            lastSyncTime: nowTime,
            recentOutputs: [
              `${nowTime} 提交个人工作日报 · ${parsed.summary.slice(0, 22)}`,
              ...a.recentOutputs,
            ].slice(0, 6),
          };
        }
        if (a.id === 'agent-fengyi') {
          return {
            ...a,
            tasksCompletedToday: a.tasksCompletedToday + 1,
            lastSyncTime: nowTime,
            recentOutputs: [
              `${nowTime} 归集 ${reporterName} 日报 · ${parsed.summary.slice(0, 20)}`,
              ...a.recentOutputs,
            ].slice(0, 6),
          };
        }
        if (a.id === 'agent-fenger' && parsed.knowledgeTitle) {
          return {
            ...a,
            tasksCompletedToday: a.tasksCompletedToday + 1,
            lastSyncTime: nowTime,
            recentOutputs: [
              `${nowTime} 索引日报新晶石：${parsed.knowledgeTitle}`,
              ...a.recentOutputs,
            ].slice(0, 6),
          };
        }
        return a;
      }),
    );

    if (parsed.riskText) {
      pushSpatialEvent('project', parsed.projectId, '日报新增风险预警', 'alert');
    } else {
      pushSpatialEvent(
        'project',
        parsed.projectId,
        `本月目标 +${parsed.monthlyGoalDelta}%`,
        'success',
      );
    }

    if (activeView === 'cockpit') {
      handleSelectEntity(
        authorType === 'agent'
          ? { type: 'agent', id: parsed.memberId }
          : { type: 'project', id: parsed.projectId },
      );
    }
    setToastMessage({
      text: `已提交 ${reporterName} 的 ${reportDate} 日报，并同步至年度日历热力图与 2.5D 驾驶舱`,
    });
    pushNotification({
      title: `${reporterName} 提交了 ${reportDate} 日报`,
      description: parsed.summary,
      category: 'system',
      targetView: 'reports',
    });
  };

  const handleGenerateAiAgentReports = useCallback(() => {
    const nowTime = new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const today = '2026-12-06';
    const curReports = dailyReportsRef.current;
    const openRisks = curReports.flatMap((r) => r.risks).filter((rk) => !rk.resolved).length;
    const openTodos = curReports.flatMap((r) => r.todos).filter((td) => !td.done).length;
    const totalTower = knowledgeLayersRef.current.reduce((s, l) => s + l.items.length, 0);
    const maintCount = knowledgeLayersRef.current.filter(
      (l) => evaluateKnowledgeLayerMaintenance(l).needsMaintenance,
    ).length;
    const alertProjs = projectsRef.current.filter(
      (p) => p.status === 'critical' || p.status === 'warning',
    ).length;
    const overloaded = memberMetrics.filter((m) => m.loadPct > 100).length;

    const projectByDomain: Record<AiAgentWorker['domain'], string> = {
      reports: 'proj-ai-wecom',
      knowledge: 'proj-ai-fengge',
      projects: 'proj-ai-delivery',
      dispatch: 'proj-bp-rnd',
    };

    const summaryByDomain: Record<AiAgentWorker['domain'], string> = {
      reports: `【蜂一自动述职】已累计归集全年度 ${curReports.length} 份团队与 AI 员工日报，当前待化解风险 ${openRisks} 条、未完待办 ${openTodos} 项。`,
      knowledge: `【蜂二自动述职】今日完成中央知识巨塔 10 层全量盘点，当前库内共 ${totalTower} 篇资产，标记 ${maintCount} 个重点维护/高热层。`,
      projects: `【蜂三自动述职】全天盯防 ${projectsRef.current.length} 座业务矿区与 SLA 节点，当前关注 ${alertProjs} 座预警/高危矿区并已同步督办。`,
      dispatch: `【蜂四自动述职】今日完成全员负荷健康度测算，识别 ${overloaded} 名超载成员，持续生成跨区机动支援推荐方案。`,
    };

    const generated: DailyReportEntry[] = aiAgents.map((agent, idx) => ({
      id: `dr-ai-gen-${Date.now()}-${idx}`,
      date: today,
      time: nowTime,
      authorType: 'agent',
      memberId: agent.id,
      projectId: projectByDomain[agent.domain],
      summary: summaryByDomain[agent.domain],
      monthlyGoalDelta: 1,
      risks: [],
      todos: [],
      knowledgeDocs: [],
    }));

    setDailyReports((prev) => [...generated, ...prev]);
    setAiAgents((prev) =>
      prev.map((a) => ({
        ...a,
        tasksCompletedToday: a.tasksCompletedToday + 1,
        lastSyncTime: nowTime,
        recentOutputs: [
          `${nowTime} 生成并提交 ${today} 工作日报`,
          ...a.recentOutputs,
        ].slice(0, 6),
      })),
    );
    setToastMessage({
      text: `已由蜂一至蜂四自动生成并提交 ${generated.length} 份 AI 员工今日日报`,
    });
  }, [aiAgents, memberMetrics]);

  const handleAddKnowledgeTowerItem = useCallback(
    ({
      layerId,
      title,
      authorMemberId,
      summary,
      sourceProjectId,
    }: {
      layerId: KnowledgeLayerId;
      title: string;
      authorMemberId: string;
      summary: string;
      sourceProjectId?: string;
    }) => {
      const targetLayer = knowledgeLayersRef.current.find((l) => l.id === layerId);
      setKnowledgeLayers((prev) =>
        prev.map((layer) =>
          layer.id === layerId
            ? {
                ...layer,
                accessFrequency: layer.accessFrequency + 6,
                items: [
                  {
                    id: `kt-${Date.now()}`,
                    title,
                    authorMemberId,
                    updatedAt: '12-02',
                    summary,
                    sourceProjectId,
                  },
                  ...layer.items,
                ],
              }
            : layer,
        ),
      );
      setMembers((prev) =>
        prev.map((m) =>
          m.id === authorMemberId
            ? { ...m, knowledgeContributed: m.knowledgeContributed + 1 }
            : m,
        ),
      );
      setMemberDossiers((prev) =>
        prev.map((d) =>
          d.memberId === authorMemberId
            ? {
                ...d,
                crystalRecords: [
                  {
                    id: `cry-kt-${Date.now()}`,
                    date: '2026-12-06',
                    crystals: 1,
                    title,
                    layerId,
                    layerLabel: targetLayer
                      ? `${targetLayer.floorNumber}F ${targetLayer.name}`
                      : '3F 技术资料',
                    sourceType: '知识入库',
                    projectId: sourceProjectId,
                  },
                  ...(d.crystalRecords ?? []),
                ],
              }
            : d,
        ),
      );
      const nowTime = new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      setAiAgents((prev) =>
        prev.map((a) =>
          a.id === 'agent-fenger'
            ? {
                ...a,
                tasksCompletedToday: a.tasksCompletedToday + 1,
                lastSyncTime: nowTime,
                recentOutputs: [
                  `${nowTime} 统计入塔：${targetLayer?.floorNumber ?? ''}F ${title}`,
                  ...a.recentOutputs,
                ].slice(0, 6),
              }
            : a,
        ),
      );
      launchCrystalShipment(authorMemberId, layerId, title);
      pushSpatialEvent(
        'knowledge-tower',
        layerId,
        `${targetLayer?.floorNumber ?? ''}F ${targetLayer?.name ?? ''} +1`,
        'info',
      );
      setToastMessage({
        text: `已将「${title}」沉淀至中央知识巨塔 ${targetLayer?.floorNumber}F（${targetLayer?.name}）`,
      });
      pushNotification({
        title: `知识库新增归档：${title}`,
        description: `已同步写入「${targetLayer?.floorNumber}F · ${targetLayer?.name}」目录。`,
        category: 'knowledge',
        targetView: 'knowledge',
      });
    },
    [launchCrystalShipment, pushSpatialEvent, pushNotification],
  );

  const handleAssignVacantBp = useCallback(
    (slotId: string, memberId?: string) => {
      setVacantBpSlots((prev) =>
        prev.map((s) => (s.id === slotId ? { ...s, coveredByMemberId: memberId } : s)),
      );
      const slot = vacantBpSlots.find((s) => s.id === slotId);
      const member = membersRef.current.find((m) => m.id === memberId);
      if (member && slot) {
        pushSpatialEvent('member', member.id, `临时兼管 ${slot.department}`, 'info');
        setToastMessage({
          text: `已指派 ${member.name} 临时协同补位「${slot.department}」`,
        });
      } else if (slot) {
        setToastMessage({ text: `已将「${slot.department}」恢复为待定状态` });
      }
    },
    [vacantBpSlots, pushSpatialEvent],
  );

  const handleAddGoalsBatch = useCallback((newGoals: Array<Omit<WorkGoal, 'id'>>) => {
    if (newGoals.length === 0) return;
    const baseTs = Date.now();
    const created: WorkGoal[] = newGoals.map((goal, idx) => ({
      ...goal,
      id: `goal-${baseTs}-${idx}`,
    }));
    setWorkGoals((prev) => [...prev, ...created]);
    setToastMessage({
      text:
        created.length === 1
          ? `已新增目标：「${created[0].title}」`
          : `已批量新增 ${created.length} 条工作目标`,
    });
  }, []);

  const handleUpdateGoal = useCallback((goalId: string, patch: Partial<WorkGoal>) => {
    setWorkGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g;
        const next: WorkGoal = { ...g, ...patch };
        if (patch.status === 'completed' && g.status !== 'completed') {
          next.progressPct = 100;
          if (next.keyResults.length > 0) {
            next.keyResults = next.keyResults.map((kr) => ({ ...kr, done: true }));
          }
        } else if (patch.status && patch.status !== 'completed' && g.status === 'completed') {
          if (next.keyResults.length > 0) {
            const doneCount = next.keyResults.filter((kr) => kr.done).length;
            next.progressPct = Math.round((doneCount / next.keyResults.length) * 100);
          } else if (patch.status === 'planned') {
            next.progressPct = 0;
          }
        }
        if (patch.progressPct !== undefined) {
          const clamped = Math.max(0, Math.min(100, Math.round(patch.progressPct)));
          next.progressPct = clamped;
          if (clamped === 100 && patch.status === undefined) {
            next.status = 'completed';
          } else if (clamped > 0 && clamped < 100 && next.status === 'completed') {
            next.status = 'in_progress';
          }
        }
        return next;
      }),
    );
  }, []);

  const handleBulkUpdateGoals = useCallback(
    (goalIds: string[], patch: Partial<WorkGoal>) => {
      if (goalIds.length === 0) return;
      const idSet = new Set(goalIds);
      setWorkGoals((prev) =>
        prev.map((g) => {
          if (!idSet.has(g.id)) return g;
          const next: WorkGoal = { ...g, ...patch };
          if (patch.status === 'completed') {
            next.progressPct = 100;
            if (next.keyResults.length > 0) {
              next.keyResults = next.keyResults.map((kr) => ({ ...kr, done: true }));
            }
          }
          return next;
        }),
      );
      setToastMessage({ text: `已批量更新 ${goalIds.length} 条目标` });
    },
    [],
  );

  const handleDuplicateGoals = useCallback((goalIds: string[]) => {
    if (goalIds.length === 0) return;
    const idSet = new Set(goalIds);
    const baseTs = Date.now();
    setWorkGoals((prev) => {
      const copies: WorkGoal[] = [];
      prev.forEach((g, idx) => {
        if (!idSet.has(g.id)) return;
        copies.push({
          ...g,
          id: `goal-copy-${baseTs}-${idx}`,
          title: `${g.title}（副本）`,
          status: 'planned',
          progressPct: 0,
          keyResults: g.keyResults.map((kr, kIdx) => ({
            ...kr,
            id: `kr-copy-${baseTs}-${idx}-${kIdx}`,
            done: false,
          })),
        });
      });
      return [...prev, ...copies];
    });
    setToastMessage({ text: `已复制 ${goalIds.length} 条目标行` });
  }, []);

  const handleBulkDeleteGoals = useCallback((goalIds: string[]) => {
    if (goalIds.length === 0) return;
    const idSet = new Set(goalIds);
    setWorkGoals((prev) => prev.filter((g) => !idSet.has(g.id)));
    setToastMessage({ text: `已删除 ${goalIds.length} 条目标` });
  }, []);

  const handleToggleKeyResult = useCallback((goalId: string, krId: string) => {
    setWorkGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g;
        const nextKrs = g.keyResults.map((kr) =>
          kr.id === krId ? { ...kr, done: !kr.done } : kr,
        );
        const doneCount = nextKrs.filter((kr) => kr.done).length;
        const nextPct =
          nextKrs.length > 0 ? Math.round((doneCount / nextKrs.length) * 100) : g.progressPct;
        const nextStatus: GoalStatus =
          nextKrs.length > 0 && doneCount === nextKrs.length
            ? 'completed'
            : g.status === 'completed' || g.status === 'planned'
            ? 'in_progress'
            : g.status;
        return {
          ...g,
          keyResults: nextKrs,
          progressPct: nextPct,
          status: nextStatus,
        };
      }),
    );
  }, []);

  const handleAddKeyResult = useCallback((goalId: string, title: string) => {
    setWorkGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g;
        const nextKrs = [
          ...g.keyResults,
          { id: `kr-${Date.now()}`, title, done: false },
        ];
        const doneCount = nextKrs.filter((kr) => kr.done).length;
        const nextPct = Math.round((doneCount / nextKrs.length) * 100);
        return {
          ...g,
          keyResults: nextKrs,
          progressPct: nextPct,
          status: g.status === 'completed' ? 'in_progress' : g.status,
        };
      }),
    );
  }, []);

  const handleDeleteKeyResult = useCallback((goalId: string, krId: string) => {
    setWorkGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g;
        const nextKrs = g.keyResults.filter((kr) => kr.id !== krId);
        const doneCount = nextKrs.filter((kr) => kr.done).length;
        const nextPct =
          nextKrs.length > 0 ? Math.round((doneCount / nextKrs.length) * 100) : g.progressPct;
        return {
          ...g,
          keyResults: nextKrs,
          progressPct: nextPct,
        };
      }),
    );
  }, []);

  const handleAddRequirement = useCallback(
    (payload: NewRequirementPayload): RawRequirement => {
      const seq = requirementsRef.current.length + 1;
      const code = `REQ-2026-${String(seq).padStart(2, '0')}`;
      const newReq: RawRequirement = {
        id: `req-${Date.now()}`,
        code,
        ...payload,
        status: 'new',
        plannedGoalIds: [],
      };
      setRequirements((prev) => [newReq, ...prev]);
      setToastMessage({ text: `已登记原始需求 ${code}：「${payload.title}」` });
      pushNotification({
        title: `新原始需求登记：${code}`,
        description: `${payload.requesterDept} · ${payload.requesterName} 提出「${payload.title}」。`,
        category: 'requirement',
        targetView: 'requirements',
      });
      return newReq;
    },
    [pushNotification],
  );

  const handleUpdateRequirement = useCallback(
    (reqId: string, patch: Partial<RawRequirement>) => {
      setRequirements((prev) =>
        prev.map((r) => (r.id === reqId ? { ...r, ...patch } : r)),
      );
    },
    [],
  );

  const handleDeleteRequirement = useCallback((reqId: string) => {
    setRequirements((prev) => prev.filter((r) => r.id !== reqId));
    setToastMessage({ text: '已移除该条原始需求记录' });
  }, []);

  const handlePlanRequirementToNewGoal = useCallback(
    (reqId: string, goalPayload: PlanNewGoalPayload) => {
      const sourceReq = requirementsRef.current.find((r) => r.id === reqId);
      const baseTs = Date.now();
      const newGoalId = `goal-req-${baseTs}`;
      const newGoal: WorkGoal = {
        id: newGoalId,
        cadence: goalPayload.cadence,
        periodKey: goalPayload.periodKey,
        periodLabel: goalPayload.periodLabel,
        title: goalPayload.title,
        targetLabel: goalPayload.targetLabel,
        ownerType: goalPayload.ownerType,
        ownerId: goalPayload.ownerId,
        projectId: goalPayload.projectId,
        parentMonthlyGoalId: goalPayload.parentMonthlyGoalId,
        priority: goalPayload.priority,
        status: 'planned',
        progressPct: 0,
        dueDate: goalPayload.dueDate,
        keyResults: goalPayload.keyResults.map((kr, idx) => ({
          id: `kr-req-${baseTs}-${idx}`,
          title: kr.title,
          done: false,
        })),
        sourceRequirementId: reqId,
        sourceRequirementCode: sourceReq?.code,
      };
      setWorkGoals((prev) => [newGoal, ...prev]);
      setRequirements((prev) =>
        prev.map((r) =>
          r.id === reqId
            ? {
                ...r,
                status: 'planned',
                plannedGoalIds: r.plannedGoalIds.includes(newGoalId)
                  ? r.plannedGoalIds
                  : [...r.plannedGoalIds, newGoalId],
              }
            : r,
        ),
      );
      setToastMessage({
        text: `已将需求 ${sourceReq?.code ?? ''} 规划为新目标：「${goalPayload.title}」`,
      });
      pushNotification({
        title: `需求已规划入目标：${sourceReq?.code ?? ''}`,
        description: `已生成新目标「${goalPayload.title}」并排入 ${goalPayload.periodLabel}。`,
        category: 'goal',
        targetView: 'goals',
      });
    },
    [pushNotification],
  );

  const handleLinkRequirementToExistingGoal = useCallback(
    (reqId: string, goalId: string, appendKrTitle?: string) => {
      const sourceReq = requirementsRef.current.find((r) => r.id === reqId);
      if (appendKrTitle) {
        handleAddKeyResult(goalId, appendKrTitle);
      }
      setRequirements((prev) =>
        prev.map((r) =>
          r.id === reqId
            ? {
                ...r,
                status: 'planned',
                plannedGoalIds: r.plannedGoalIds.includes(goalId)
                  ? r.plannedGoalIds
                  : [...r.plannedGoalIds, goalId],
              }
            : r,
        ),
      );
      setToastMessage({
        text: `已将需求 ${sourceReq?.code ?? ''} 关联规划至已有目标`,
      });
      pushNotification({
        title: `需求已并入已有目标：${sourceReq?.code ?? ''}`,
        description: appendKrTitle
          ? `已追加拆解子任务「${appendKrTitle}」。`
          : '已完成需求与目标的双向关联。',
        category: 'goal',
        targetView: 'goals',
      });
    },
    [handleAddKeyResult, pushNotification],
  );

  const handleAddTask = useCallback(
    (payload: NewTaskPayload) => {
      const sourceReq = payload.sourceRequirementId
        ? requirementsRef.current.find((r) => r.id === payload.sourceRequirementId)
        : undefined;
      const newTaskId = `task-${Date.now()}`;
      const isBlocked = payload.status === 'blocked' || Boolean(payload.isBottleneck);
      const newTask: FdeTask = {
        id: newTaskId,
        title: payload.title,
        projectId: payload.projectId ?? '',
        goalId: payload.goalId || undefined,
        sourceRequirementId: payload.sourceRequirementId || undefined,
        sourceRequirementCode:
          payload.sourceRequirementCode || sourceReq?.code || undefined,
        assigneeId: payload.assigneeId,
        hours: payload.hours,
        priority: payload.priority,
        category: mapTaskTypeToCategory(payload.taskType, isBlocked),
        taskType: payload.taskType,
        status: payload.status,
        progress: payload.status === 'done' ? 100 : payload.progress,
        dueDate: payload.dueDate || undefined,
        description: payload.description || undefined,
        isBottleneck: isBlocked,
        blockerNote: isBlocked ? payload.blockerNote || '待定位阻塞原因' : undefined,
      };
      setTasks((prev) => [newTask, ...prev]);
      if (sourceReq) {
        setRequirements((prev) =>
          prev.map((r) =>
            r.id === sourceReq.id
              ? {
                  ...r,
                  plannedTaskIds: r.plannedTaskIds?.includes(newTaskId)
                    ? r.plannedTaskIds
                    : [...(r.plannedTaskIds ?? []), newTaskId],
                }
              : r,
          ),
        );
      }
      setToastMessage({
        text: `已新增「${payload.taskType}」任务：${payload.title}`,
      });
      pushNotification({
        title: `新增${payload.taskType}任务：${payload.title}`,
        description: `已指派工时 ${payload.hours}h${
          sourceReq ? `，关联需求 ${sourceReq.code}` : ''
        }。`,
        category: 'task',
        targetView: 'tasks',
      });
    },
    [pushNotification],
  );

  const handleUpdateTask = useCallback(
    (taskId: string, patch: Partial<FdeTask>) => {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId) return t;
          const merged: FdeTask = { ...t, ...patch };
          const nextType = merged.taskType ?? t.taskType;
          const nextBlocked =
            merged.status === 'blocked' || Boolean(merged.isBottleneck);
          if (nextType) {
            merged.category = mapTaskTypeToCategory(nextType, nextBlocked);
          }
          return merged;
        }),
      );
    },
    [],
  );

  const handleDeleteTask = useCallback((taskId: string) => {
    const target = tasksRef.current.find((t) => t.id === taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    setRequirements((prev) =>
      prev.map((r) =>
        r.plannedTaskIds?.includes(taskId)
          ? {
              ...r,
              plannedTaskIds: r.plannedTaskIds.filter((id) => id !== taskId),
            }
          : r,
      ),
    );
    setToastMessage({
      text: target ? `已删除任务「${target.title}」` : '已删除任务',
    });
  }, []);

  const handleConvertRequirementToTasks = useCallback(
    (
      reqId: string,
      taskPayloads: NewTaskPayload[],
      markRequirementPlanned: boolean,
    ) => {
      if (taskPayloads.length === 0) return;
      const sourceReq = requirementsRef.current.find((r) => r.id === reqId);
      const baseTs = Date.now();
      const created: FdeTask[] = taskPayloads.map((payload, idx) => {
        const isBlocked = payload.status === 'blocked' || Boolean(payload.isBottleneck);
        return {
          id: `task-${baseTs}-${idx}`,
          title: payload.title,
          projectId: payload.projectId ?? sourceReq?.projectId ?? '',
          goalId: payload.goalId || undefined,
          sourceRequirementId: reqId,
          sourceRequirementCode: sourceReq?.code || payload.sourceRequirementCode,
          assigneeId: payload.assigneeId,
          hours: payload.hours,
          priority: payload.priority,
          category: mapTaskTypeToCategory(payload.taskType, isBlocked),
          taskType: payload.taskType,
          status: payload.status,
          progress: payload.status === 'done' ? 100 : payload.progress,
          dueDate: payload.dueDate || undefined,
          description: payload.description || undefined,
          isBottleneck: isBlocked,
          blockerNote: isBlocked ? payload.blockerNote : undefined,
        };
      });

      const createdIds = created.map((c) => c.id);
      setTasks((prev) => [...created, ...prev]);
      setRequirements((prev) =>
        prev.map((r) => {
          if (r.id !== reqId) return r;
          const existingIds = r.plannedTaskIds ?? [];
          const nextIds = Array.from(new Set([...existingIds, ...createdIds]));
          return {
            ...r,
            status: markRequirementPlanned ? 'planned' : r.status,
            plannedTaskIds: nextIds,
          };
        }),
      );
      setToastMessage({
        text: `已将 ${sourceReq?.code ?? '需求'} 拆解转化为 ${created.length} 项任务`,
      });
      pushNotification({
        title: `需求已拆解为 ${created.length} 项任务：${sourceReq?.code ?? ''}`,
        description: created
          .map((c) => `${c.taskType ?? '任务'}·${c.title}`)
          .slice(0, 3)
          .join('；'),
        category: 'task',
        targetView: 'tasks',
      });
    },
    [pushNotification],
  );

  const handleToggleStudyItem = useCallback((memberId: string, itemId: string) => {
    setMemberDossiers((prev) =>
      prev.map((d) =>
        d.memberId === memberId
          ? {
              ...d,
              studyPlan: d.studyPlan.map((s) =>
                s.id === itemId ? { ...s, done: !s.done } : s,
              ),
            }
          : d,
      ),
    );
  }, []);

  const handleAddStudyItem = useCallback(
    (
      memberId: string,
      payload: { title: string; sourceCategory: KnowledgeCategory; dueLabel: string },
    ) => {
      setMemberDossiers((prev) =>
        prev.map((d) =>
          d.memberId === memberId
            ? {
                ...d,
                studyPlan: [
                  ...d.studyPlan,
                  { id: `st-${Date.now()}`, ...payload, done: false },
                ],
              }
            : d,
        ),
      );
      setToastMessage({ text: `已为成员学习计划新增「${payload.title}」` });
    },
    [],
  );

  const handleTogglePracticalItem = useCallback((memberId: string, itemId: string) => {
    setMemberDossiers((prev) =>
      prev.map((d) =>
        d.memberId === memberId
          ? {
              ...d,
              practicalPlan: d.practicalPlan.map((p) =>
                p.id === itemId ? { ...p, done: !p.done } : p,
              ),
            }
          : d,
      ),
    );
  }, []);

  const handleAddPracticalItem = useCallback(
    (
      memberId: string,
      payload: {
        title: string;
        projectId?: string;
        acceptanceCriteria: string;
        dueLabel: string;
      },
    ) => {
      setMemberDossiers((prev) =>
        prev.map((d) =>
          d.memberId === memberId
            ? {
                ...d,
                practicalPlan: [
                  ...d.practicalPlan,
                  { id: `pr-${Date.now()}`, ...payload, done: false },
                ],
              }
            : d,
        ),
      );
      setToastMessage({ text: `已新增实战里程碑「${payload.title}」` });
    },
    [],
  );

  const handleAddEvaluation = useCallback(
    (memberId: string, payload: Omit<DossierEvaluationItem, 'id'>) => {
      setMemberDossiers((prev) =>
        prev.map((d) =>
          d.memberId === memberId
            ? {
                ...d,
                evaluations: [{ id: `ev-${Date.now()}`, ...payload }, ...d.evaluations],
              }
            : d,
        ),
      );
      setToastMessage({ text: `已记录「${payload.stageLabel}」成长评价` });
    },
    [],
  );

  const handleUpdateDossierRank = useCallback(
    (
      memberId: string,
      patch: Partial<
        Pick<
          MemberDossier,
          'currentRank' | 'targetRank' | 'targetPromotionWindow' | 'specialtyDirection'
        >
      >,
    ) => {
      setMemberDossiers((prev) =>
        prev.map((d) => (d.memberId === memberId ? { ...d, ...patch } : d)),
      );
      setToastMessage({ text: '已更新成员职级档案信息' });
    },
    [],
  );

  const handleRegisterMember = useCallback(
    (payload: RegisterMemberPayload) => {
      const id = `fde-${Date.now().toString(36)}`;
      const MOLE_TITLES: Record<MoleVariant, string> = {
        sapper: '护目工兵鼹',
        foreman: '探灯工头鼹',
        scholar: '蓝图学者鼹',
        driller: '重装钻机鼹',
        sonar: '声呐勘探鼹',
        laser: '激光精炼鼹',
        cart: '机动矿车鼹',
      };
      const extraIndex = Math.max(0, membersRef.current.length - 7);
      const col = extraIndex % 3;
      const row = Math.floor(extraIndex / 3);
      const gx = 1020 + col * 240;
      const gy = 630 - row * 180;
      const rmx = gx + 80;
      const rmy = gy + 70;
      const defaultLayerId: KnowledgeLayerId =
        payload.teamGroup === '业务 BP 组' ? 'norms' : 'tech-docs';

      const newMember: FdeMember = {
        id,
        name: payload.name,
        initials: payload.name.slice(0, 1),
        teamGroup: payload.teamGroup,
        role: payload.role,
        specialty: payload.specialty,
        mode: payload.mode,
        employmentStatus: payload.employmentStatus,
        joinedDate: payload.joinedDate,
        resignedDate: payload.resignedDate,
        moleTitle: MOLE_TITLES[payload.moleVariant] ?? '护目工兵鼹',
        moleVariant: payload.moleVariant,
        homeZone: `${payload.name}街区 · ${payload.role}`,
        knowledgeContributed: 0,
        capacityHours: payload.capacityHours,
        gridPos: { x: gx, y: gy },
        zoneBox: { x: gx - 90, y: gy - 60, width: 220, height: 170 },
        resourceMinePos: { x: rmx, y: rmy },
        resourceMineName: `${payload.name}资料站`,
        primaryKnowledgeLayerId: defaultLayerId,
        throughputHistory: [0, 0, 0, 0, 0, 0],
      };

      const newDossier: MemberDossier = {
        memberId: id,
        initialProfile: {
          joinedDate: payload.joinedDate,
          background: `${payload.role}，专注${payload.specialty}。`,
          entryStrengths: [payload.specialty.split('·')[0]?.trim() || payload.role, payload.mode],
          initialModeSummary: `新登记加入 ${payload.teamGroup}，当前工作模式为${payload.mode}。`,
        },
        currentRank: payload.currentRank,
        targetRank: 'FDE-L2 · 独立交付工程师',
        targetPromotionWindow: '2027 Q2',
        specialtyDirection: payload.specialty,
        capabilityGaps: [
          {
            dimension: '业务流程抽象',
            currentScore: 70,
            targetScore: 85,
            note: '入组后通过真实项目跟跑完善跨部门诊断模板',
          },
          {
            dimension: 'AI 工具与工程落地',
            currentScore: 68,
            targetScore: 85,
            note: '结合知识库与企微协同工具链完成标准化交付',
          },
          {
            dimension: '知识晶石沉淀',
            currentScore: 65,
            targetScore: 85,
            note: '定期将客户实战复盘与 SOP 沉淀入知识塔',
          },
        ],
        mentorName: payload.mentorName,
        mentorRole: '直属导师 / 组内带教协同',
        mentoringCadence: '每周双周例会 + 月度阶段复盘',
        studyPlan: [
          {
            id: `st-${Date.now()}`,
            title: '《FDE 现场驻场与跨部门需求诊断标准手册》',
            sourceCategory: '方法论',
            dueLabel: '12-28',
            done: false,
          },
        ],
        practicalPlan: [
          {
            id: `pr-${Date.now()}`,
            title: `完成 ${payload.role} 首个交付节点跟跑与复盘`,
            acceptanceCriteria: '经导师验收通过并沉淀 1 篇知识文档',
            dueLabel: '12-30',
            done: false,
          },
        ],
        achievements: [],
        evaluations: [],
        crystalRecords: [],
      };

      setMembers((prev) => [...prev, newMember]);
      setMemberDossiers((prev) => [...prev, newDossier]);

      if (payload.enableProbation && payload.employmentStatus !== 'resigned') {
        setProbationPlans((prev) => [
          ...prev,
          {
            memberId: id,
            enabled: true,
            startDate: payload.joinedDate,
            endDate: '2027-03-31',
            stageLabel: '试用期 M1',
            targetRank: 'FDE-L2 · 独立交付工程师',
            mentorMemberId: 'fde-mingan',
            assessmentGate: '按期完成入职 90 天交付与知识沉淀基线',
          },
        ]);
      }

      pushNotification({
        title: `新成员已登记：${payload.name}`,
        description: `${payload.teamGroup} · ${payload.role}（${
          payload.employmentStatus === 'resigned' ? '已离职档案' : '在职'
        }）`,
        category: 'dispatch',
        targetView: 'members',
      });
      setToastMessage({
        text: `已登记成员「${payload.name}」并生成个人成长档案`,
      });
    },
    [pushNotification],
  );

  const handleUpdateMemberEmploymentStatus = useCallback(
    (memberId: string, status: EmploymentStatus, resignedDate?: string) => {
      const target = membersRef.current.find((m) => m.id === memberId);
      if (!target) return;
      const effectiveDate =
        status === 'resigned'
          ? resignedDate || new Date().toISOString().slice(0, 10)
          : undefined;

      setMembers((prev) =>
        prev.map((m) =>
          m.id === memberId
            ? {
                ...m,
                employmentStatus: status,
                resignedDate: effectiveDate,
              }
            : m,
        ),
      );

      if (status === 'resigned') {
        setProbationPlans((prev) =>
          prev.map((p) =>
            p.memberId === memberId ? { ...p, enabled: false } : p,
          ),
        );
        setSelected((prev) =>
          prev?.type === 'member' && prev.id === memberId ? null : prev,
        );
      }

      pushNotification({
        title: `${target.name} 状态变更：${status === 'resigned' ? '已离职' : '已恢复在职'}`,
        description:
          status === 'resigned'
            ? `离职日期 ${effectiveDate} · 已从在岗负荷统计与调度池移除`
            : `${target.teamGroup} · 已重新纳入在岗负荷统计与调度池`,
        category: 'dispatch',
        targetView: 'members',
      });
      setToastMessage({
        text:
          status === 'resigned'
            ? `已将「${target.name}」标记为离职（${effectiveDate}）`
            : `已恢复「${target.name}」为在职状态`,
      });
    },
    [pushNotification],
  );

  const handleAddCrystalRecord = useCallback(
    (memberId: string, payload: Omit<CrystalAcquisitionRecord, 'id'>) => {
      setMemberDossiers((prev) =>
        prev.map((d) =>
          d.memberId === memberId
            ? {
                ...d,
                crystalRecords: [
                  { id: `cry-${Date.now()}`, ...payload },
                  ...(d.crystalRecords ?? []),
                ],
              }
            : d,
        ),
      );
      setMembers((prev) =>
        prev.map((m) =>
          m.id === memberId
            ? { ...m, knowledgeContributed: m.knowledgeContributed + payload.crystals }
            : m,
        ),
      );
      setToastMessage({
        text: `已记录 +${payload.crystals} 颗晶石：「${payload.title}」`,
      });
    },
    [],
  );

  const handleAddOkrNode = useCallback(
    (node: Omit<OkrCanvasNode, 'id'>): OkrCanvasNode => {
      const created: OkrCanvasNode = {
        ...node,
        id: `okr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      };
      setOkrNodes((prev) => [...prev, created]);
      setToastMessage({ text: `已创建 OKR 节点：「${created.title}」` });
      return created;
    },
    [],
  );

  const handleUpdateOkrNode = useCallback(
    (nodeId: string, patch: Partial<OkrCanvasNode>) => {
      setOkrNodes((prev) =>
        prev.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
      );
    },
    [],
  );

  const handleUpdateOkrNodesPositions = useCallback(
    (updates: Array<{ id: string; position: { x: number; y: number } }>) => {
      const posMap = new Map(updates.map((u) => [u.id, u.position]));
      setOkrNodes((prev) =>
        prev.map((n) => {
          const nextPos = posMap.get(n.id);
          return nextPos ? { ...n, position: nextPos } : n;
        }),
      );
    },
    [],
  );

  const handleDeleteOkrNode = useCallback((nodeId: string) => {
    setOkrNodes((prev) =>
      prev
        .filter((n) => n.id !== nodeId)
        .map((n) => (n.parentId === nodeId ? { ...n, parentId: undefined } : n)),
    );
    setToastMessage({ text: '已从画布移除该 OKR 节点' });
  }, []);

  const handleUpdateProbationPlan = useCallback(
    (memberId: string, patch: Partial<MemberProbationPlan>) => {
      setProbationPlans((prev) => {
        const exists = prev.some((p) => p.memberId === memberId);
        if (!exists) {
          return [
            ...prev,
            {
              memberId,
              enabled: true,
              startDate: '2026-10-01',
              endDate: '2026-12-28',
              stageLabel: '试用期 M1',
              targetRank: 'FDE-L2 · 独立交付工程师',
              mentorMemberId: 'fde-mingan',
              assessmentGate: '按期完成 M1/M2/M3 目标',
              ...patch,
            },
          ];
        }
        return prev.map((p) =>
          p.memberId === memberId ? { ...p, ...patch } : p,
        );
      });
    },
    [],
  );

  const handleAddIssue = useCallback(
    (payload: NewIssuePayload): ProjectIssue => {
      const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const nextIndex = issues.length + 1;
      const code = `ISS-2026-${String(nextIndex).padStart(2, '0')}`;
      const sha = payload.pushImmediately
        ? Math.random().toString(16).slice(2, 9)
        : undefined;
      const prNum = payload.pushImmediately ? 140 + nextIndex : undefined;
      const created: ProjectIssue = {
        id: `issue-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        code,
        kind: payload.kind,
        title: payload.title,
        description: payload.description,
        targetModule: payload.targetModule,
        targetFilePath: payload.targetFilePath,
        repoUrl:
          payload.repoUrl?.trim() ||
          userSettings.defaultRepoUrl?.trim() ||
          'https://github.com/huasheng718/FDE-ds.git',
        targetBranch: payload.targetBranch,
        featureBranch: payload.featureBranch,
        proposedChange: payload.proposedChange,
        mockCommitSha: sha,
        mockPrNumber: prNum,
        repoSyncStatus: payload.pushImmediately ? 'pr_opened' : 'local_draft',
        status: payload.pushImmediately ? 'pr_submitted' : 'open',
        priority: payload.priority,
        authorName: currentUserRef.current?.name ?? '楚客',
        authorMemberId: currentUserRef.current?.memberId,
        createdAt: now,
        updatedAt: now,
        comments: payload.pushImmediately
          ? [
              {
                id: `ic-${Date.now()}`,
                authorName: currentUserRef.current?.name ?? '楚客',
                createdAt: now,
                body: `已推送分支 ${payload.featureBranch} (${sha}) 并创建 PR #${prNum} 至 ${payload.targetBranch}。`,
              },
            ]
          : [],
      };
      setIssues((prev) => [created, ...prev]);
      setToastMessage({
        text: payload.pushImmediately
          ? `已提交 ${code} 并推送 PR #${prNum} 至 ${payload.targetBranch}`
          : `已创建 Issue 草稿 ${code}`,
      });
      pushNotification({
        title: `${payload.pushImmediately ? '代码仓 PR 已提交' : '新增项目 Issue'}：${code}`,
        description: created.title,
        category: 'issue',
        targetView: 'issue',
      });
      return created;
    },
    [issues.length, pushNotification],
  );

  const handleUpdateIssue = useCallback(
    (issueId: string, patch: Partial<ProjectIssue>) => {
      setIssues((prev) =>
        prev.map((item) => (item.id === issueId ? { ...item, ...patch } : item)),
      );
    },
    [],
  );

  const handleDeleteIssue = useCallback((issueId: string) => {
    setIssues((prev) => prev.filter((item) => item.id !== issueId));
    setToastMessage({ text: '已移除该 Issue 记录' });
  }, []);

  const handleMockPushIssue = useCallback(
    (issueId: string, targetStage: 'pushed_branch' | 'pr_opened' | 'merged') => {
      const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
      let summaryText = '';
      setIssues((prev) =>
        prev.map((item) => {
          if (item.id !== issueId) return item;
          const sha = item.mockCommitSha ?? Math.random().toString(16).slice(2, 9);
          const prNum =
            targetStage === 'pr_opened' || targetStage === 'merged'
              ? item.mockPrNumber ?? Math.floor(143 + Math.random() * 40)
              : item.mockPrNumber;
          const nextStatus =
            targetStage === 'merged'
              ? 'merged'
              : targetStage === 'pr_opened'
              ? 'pr_submitted'
              : item.status === 'open'
              ? 'reviewing'
              : item.status;
          const logMsg =
            targetStage === 'pushed_branch'
              ? `已推送分支 ${item.featureBranch} (Commit ${sha}) 到代码仓。`
              : targetStage === 'pr_opened'
              ? `已基于 ${item.featureBranch} 提交 Pull Request #${prNum} 至 ${item.targetBranch}。`
              : `PR #${prNum} 评审通过，已合入 ${item.targetBranch} 分支。`;
          summaryText = `${item.code} ${logMsg}`;
          return {
            ...item,
            mockCommitSha: sha,
            mockPrNumber: prNum,
            repoSyncStatus: targetStage,
            status: nextStatus,
            updatedAt: now,
            comments: [
              ...item.comments,
              {
                id: `ic-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                authorName: currentUserRef.current?.name ?? '系统同步',
                createdAt: now,
                body: logMsg,
              },
            ],
          };
        }),
      );
      if (summaryText) {
        setToastMessage({ text: summaryText });
      }
    },
    [],
  );

  const handleAddIssueComment = useCallback((issueId: string, body: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setIssues((prev) =>
      prev.map((item) =>
        item.id === issueId
          ? {
              ...item,
              updatedAt: now,
              comments: [
                ...item.comments,
                {
                  id: `ic-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  authorName: currentUserRef.current?.name ?? '楚客',
                  createdAt: now,
                  body,
                },
              ],
            }
          : item,
      ),
    );
  }, []);

  const handleUpsertPerformanceRecord = useCallback(
    (nextRecord: MonthlyPerformanceRecord) => {
      setPerformanceRecords((prev) => {
        const idx = prev.findIndex((r) => r.id === nextRecord.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = nextRecord;
          return copy;
        }
        return [...prev, nextRecord];
      });
    },
    [],
  );

  const handleResetSimulation = async () => {
    if (currentUser?.role !== 'admin' && currentUser?.role !== 'lead') {
      setToastMessage({ text: '仅管理员或团队负责人可重置工作区数据库' });
      return;
    }
    try {
      const res = await apiClient.resetWorkspace();
      applyWorkspaceSnapshot(res.workspace);
      setSelected(null);
      setHighlightBottlenecksOnly(false);
      setPerspective('isometric');
      setCheerCounts({});
      setToastMessage({ text: '已重置 SQLite 数据库并恢复初始工作区数据' });
    } catch (err) {
      setToastMessage({
        text: err instanceof Error ? err.message : '重置数据库失败',
      });
    }
  };

  const handleAuthenticated = async (payload: {
    user: AuthUser;
    settings: UserSettings;
  }) => {
    setNeedsBootstrap(false);
    setCurrentUser(payload.user);
    setUserSettings(payload.settings);
    setActiveView(payload.settings.defaultView);
    setPerspective(payload.settings.defaultPerspective);
    setIsLiveStreaming(payload.settings.autoLiveStreaming);
    setAccountMenuOpen(false);
    try {
      const res = await apiClient.getWorkspace();
      applyWorkspaceSnapshot(res.workspace);
    } catch (err) {
      setToastMessage({
        text: err instanceof Error ? err.message : '加载工作区数据失败',
      });
    }
    setToastMessage({ text: `欢迎回来，${payload.user.name}（${payload.user.roleLabel}）` });
  };

  const handleLogout = async () => {
    closeGlobalContextMenu();
    setAccountMenuOpen(false);
    setSettingsModalOpen(false);
    setNotificationsOpen(false);
    workspaceHydratedRef.current = false;
    await apiClient.logout();
    setCurrentUser(null);
    try {
      const sess = await apiClient.getSession();
      setNeedsBootstrap(sess.needsBootstrap);
      setAuthDirectory(sess.directory ?? []);
    } catch {
      // Ignore refresh failure on logout
    }
  };

  const handleSaveProfile = async (patch: SaveProfilePatch) => {
    try {
      const res = await apiClient.updateProfile(
        patch as unknown as Record<string, unknown>,
      );
      setCurrentUser(res.user);
      if (res.user.memberId && (patch.memberMode || patch.memberCapacityHours)) {
        setMembers((prev) =>
          prev.map((m) =>
            m.id === res.user.memberId
              ? {
                  ...m,
                  mode: patch.memberMode ?? m.mode,
                  capacityHours: patch.memberCapacityHours ?? m.capacityHours,
                }
              : m,
          ),
        );
      }
      setToastMessage({ text: '个人档案与工作区设置已保存至数据库' });
    } catch (err) {
      setToastMessage({
        text: err instanceof Error ? err.message : '保存个人档案失败',
      });
    }
  };

  const handleMarkNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  };

  const handleMarkAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleSelectNotification = (notif: AppNotification) => {
    handleMarkNotificationRead(notif.id);
    setNotificationsOpen(false);
    setActiveView(notif.targetView);
    if (notif.targetView === 'cockpit' && notif.targetEntity) {
      handleSelectEntity(notif.targetEntity);
    }
  };

  const handleLocateInCockpit = useCallback(
    (entity: SelectedEntity, targetPerspective: PerspectiveMode) => {
      setActiveView('cockpit');
      setPerspective(targetPerspective);
      handleSelectEntity(entity);
      setHighlightBottlenecksOnly(false);
    },
    [handleSelectEntity],
  );

  const handleOpenReportModal = useCallback(() => setReportModalOpen(true), []);

  const navItems: Array<{
    id: WorkbenchView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'cockpit', label: '驾驶舱', icon: Compass },
    { id: 'requirements', label: '需求', icon: Inbox, count: requirements.length },
    { id: 'tasks', label: '任务', icon: ListTodo, count: tasks.length },
    { id: 'goals', label: '目标', icon: Target, count: workGoals.length },
    { id: 'reports', label: '日报', icon: FileText, count: dailyReports.length },
    { id: 'projects', label: '项目', icon: FolderKanban, count: projects.length },
    { id: 'knowledge', label: '知识', icon: BookOpen, count: totalKnowledgeDocs },
    {
      id: 'members',
      label: '成员',
      icon: Users,
      count: activeMembers.length + aiAgents.length,
    },
    {
      id: 'performance',
      label: '绩效',
      icon: Award,
      count: activeMembers.length,
    },
    {
      id: 'issue',
      label: 'Issue',
      icon: GitPullRequest,
      count: issues.filter((i) => i.status !== 'merged' && i.status !== 'closed').length,
    },
    { id: 'help', label: '帮助', icon: HelpCircle },
  ];

  const viewTitleMap: Record<WorkbenchView, string> = {
    cockpit: '驾驶舱',
    requirements: '需求',
    tasks: '任务',
    goals: '目标',
    reports: '日报',
    projects: '项目',
    knowledge: '知识',
    members: '成员',
    performance: '绩效',
    issue: 'Issue',
    help: '帮助',
  };

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const commandItems = useMemo(
    () =>
      [
        ...navItems.map((item) => ({
          kind: 'view' as const,
          label: item.label,
          keywords: `${item.label} ${viewTitleMap[item.id]}`,
          onSelect: () => {
            setActiveView(item.id);
            setMobileNavOpen(false);
          },
        })),
        {
          kind: 'action' as const,
          label: '录入日报',
          keywords: '日报 提交 report',
          onSelect: () => setReportModalOpen(true),
        },
        {
          kind: 'action' as const,
          label: '跨区调度',
          keywords: '调度 跨区 dispatch',
          onSelect: () => handleOpenDispatch(),
        },
        {
          kind: 'action' as const,
          label: '实时模拟',
          keywords: '模拟 实时 直播 streaming',
          onSelect: () => setIsLiveStreaming((v) => !v),
        },
        {
          kind: 'action' as const,
          label: '打开通知中心',
          keywords: '通知 消息 notification',
          onSelect: () => setNotificationsOpen(true),
        },
        {
          kind: 'action' as const,
          label: '打开个人设置',
          keywords: '设置 个人 settings',
          onSelect: () => setSettingsModalOpen(true),
        },
      ].filter((item) =>
        item.keywords.toLocaleLowerCase().includes(commandQuery.trim().toLocaleLowerCase()),
      ),
    [
      navItems,
      viewTitleMap,
      commandQuery,
      handleOpenDispatch,
      setReportModalOpen,
      setNotificationsOpen,
      setSettingsModalOpen,
      setIsLiveStreaming,
    ],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
        return;
      }
      if (!commandPaletteOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        setCommandPaletteOpen(false);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setCommandActiveIdx((idx) =>
          commandItems.length > 0 ? (idx + 1) % commandItems.length : 0,
        );
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setCommandActiveIdx((idx) =>
          commandItems.length > 0 ? (idx - 1 + commandItems.length) % commandItems.length : 0,
        );
        return;
      }
      if (e.key === 'Enter' && commandItems.length > 0) {
        e.preventDefault();
        const item = commandItems[Math.min(commandActiveIdx, commandItems.length - 1)];
        item.onSelect();
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandPaletteOpen, commandItems, commandActiveIdx]);

  useEffect(() => {
    if (!commandPaletteOpen) {
      setCommandQuery('');
      setCommandActiveIdx(0);
      if (commandWasOpenRef.current) {
        commandTriggerRef.current?.focus();
      }
      commandWasOpenRef.current = false;
      return;
    }
    commandWasOpenRef.current = true;
    commandInputRef.current?.focus();
  }, [commandPaletteOpen]);

  useEffect(() => {
    setCommandActiveIdx(0);
  }, [commandQuery]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-8 text-xs text-slate-500">
        正在连接服务与工作区数据库...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#F4F6F9] p-8 text-xs text-slate-500">正在加载登录页...</div>}>
        <AuthScreen
          needsBootstrap={needsBootstrap}
          directory={authDirectory}
          onAuthenticated={handleAuthenticated}
        />
      </Suspense>
    );
  }

  const linkedAuthMember = currentUser.memberId
    ? members.find((m) => m.id === currentUser.memberId)
    : undefined;

  return (
    <div
      className="min-h-screen flex bg-[#F4F6F9] text-slate-900"
      data-active-view={activeView}
      data-user-role={currentUser.role}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[90] focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-white focus:bg-slate-900 focus:rounded-lg"
      >
        跳到主内容
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-56 xl:w-58 lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto bg-white border-r border-slate-200 justify-between">
        <div>
          <div className="h-14 px-5 flex items-center border-b border-slate-200">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shadow-[0_0_0_4px_rgba(37,99,235,0.12)]" aria-hidden="true" />
              <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
                FDE 工作台
              </span>
            </div>
          </div>

          <nav className="p-3 space-y-1" aria-label="主导航">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-nav-view={item.id}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setActiveView(item.id)}
                  className={`group relative w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-all duration-200 cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white shadow-[0_8px_20px_rgba(15,23,42,0.12)]'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 hover:translate-x-0.5'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`font-mono-tabular text-[11px] tabular-nums ${
                        active ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Team Snapshot */}
        <div className="p-4 border-t border-slate-200 space-y-3 text-xs">
          <div className="space-y-1.5">
            {(() => {
              const activeBpCount = activeMembers.filter(
                (m) => m.teamGroup === '业务 BP 组',
              ).length;
              const activeAiCount = activeMembers.filter(
                (m) => m.teamGroup === 'AI 项目组',
              ).length;
              const resignedCount = members.length - activeMembers.length;
              return (
                <>
                  <div className="flex items-center justify-between text-slate-500">
                    <span>业务 BP 组</span>
                    <span className="font-mono-tabular font-semibold text-amber-700">
                      {activeBpCount} / {activeBpCount + vacantBpSlots.length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-500">
                    <span>AI 项目组</span>
                    <span className="font-mono-tabular font-semibold text-slate-900">
                      {activeAiCount} / {activeAiCount}
                    </span>
                  </div>
                  {resignedCount > 0 && (
                    <div className="flex items-center justify-between text-slate-400">
                      <span>已离职归档</span>
                      <span className="font-mono-tabular font-medium">
                        {resignedCount} 人
                      </span>
                    </div>
                  )}
                </>
              );
            })()}
            <div className="flex items-center justify-between text-slate-500">
              <span>AI Agent</span>
              <span className="font-mono-tabular font-semibold text-indigo-700">
                {aiAgents.filter((a) => a.status !== 'paused').length} / {aiAgents.length}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-500">
              <span>超载人数</span>
              <span
                className={`font-mono-tabular font-semibold ${
                  overloadedCount > 0 ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {overloadedCount}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-500">
              <span>知识沉淀</span>
              <span className="font-mono-tabular font-semibold text-cyan-700">
                {totalKnowledgeDocs} 篇
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetSimulation}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>重置数据</span>
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 flex flex-col justify-between z-10 shadow-2xl">
            <div>
              <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600" aria-hidden="true" />
                  <span className="text-base font-bold text-slate-900">FDE 工作台</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="p-1.5 text-slate-500"
                  aria-label="关闭菜单"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="p-3 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveView(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium ${
                        active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  handleResetSimulation();
                  setMobileNavOpen(false);
                }}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重置数据</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="h-14 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80 border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="打开导航菜单"
              className="lg:hidden p-1.5 text-slate-600 hover:bg-slate-100 rounded-md"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-semibold text-slate-900 truncate">
                  {viewTitleMap[activeView]}
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] text-slate-400 font-mono-tabular border border-slate-200 rounded px-1.5 py-0.5">
                  <Command className="w-2.5 h-2.5" />K
                </span>
              </div>
              <div className="hidden sm:block text-[10px] text-slate-400 truncate mt-0.5">
                FDE 交付态势 · {currentUser.roleLabel}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              ref={commandTriggerRef}
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="打开快捷导航"
              className="hidden md:flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-500 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>快速跳转</span>
              <kbd className="font-mono-tabular text-[10px] text-slate-400">⌘K</kbd>
            </button>

            <button
              type="button"
              aria-pressed={isLiveStreaming}
              onClick={() => setIsLiveStreaming((v) => !v)}
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isLiveStreaming ? (
                <Pause className="w-3.5 h-3.5 text-blue-600" />
              ) : (
                <Play className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>{isLiveStreaming ? '实时模拟' : '已暂停'}</span>
            </button>

            <span
              data-testid="workspace-save-status"
              aria-live="polite"
              className={`hidden md:inline-flex items-center text-[11px] font-medium rounded-md px-2 py-1 border whitespace-nowrap ${
                workspaceSaveState === 'saving'
                  ? 'text-amber-700 bg-amber-50 border-amber-200'
                  : workspaceSaveState === 'error'
                  ? 'text-red-700 bg-red-50 border-red-200'
                  : 'text-slate-500 bg-slate-50 border-slate-200'
              }`}
            >
              {workspaceSaveState === 'saving'
                ? '正在同步工作区…'
                : workspaceSaveState === 'error'
                ? '工作区保存失败 · 自动重试中'
                : workspaceSaveState === 'saved'
                ? '已自动同步'
                : '自动同步已就绪'}
            </span>

            <button
              type="button"
              onClick={() => setReportModalOpen(true)}
              data-testid="open-report-modal-btn"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-blue-600" />
              <span>录入日报</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenDispatch()}
              data-testid="open-dispatch-modal-btn"
              className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentUser.role === 'bp_viewer'
                  ? 'text-slate-400 bg-slate-100 border border-slate-200'
                  : 'text-white bg-blue-600 hover:bg-blue-700'
              }`}
              title={
                currentUser.role === 'bp_viewer'
                  ? '业务方只读权限不支持跨区调度'
                  : '跨区任务调度'
              }
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>跨区调度</span>
            </button>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              data-testid="open-notifications-btn"
              aria-label="打开消息通知中心"
              className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 flex items-center justify-center text-[10px] font-mono-tabular font-bold text-white bg-red-600 rounded-full">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            {/* Account & Role Switcher Menu */}
            <div className="relative">
              <button
                type="button"
                data-testid="account-menu-btn"
                aria-expanded={accountMenuOpen}
                onClick={() => setAccountMenuOpen((v) => !v)}
                className="flex items-center gap-2 px-2.5 py-1.5 text-xs bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <span
                  className="w-5 h-5 rounded-md text-white text-[11px] font-semibold flex items-center justify-center shrink-0"
                  style={{ backgroundColor: currentUser.avatarColor ?? '#0f172a' }}
                >
                  {currentUser.name.slice(0, 1)}
                </span>
                <span className="hidden sm:inline font-medium text-slate-900">
                  {currentUser.name}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {accountMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setAccountMenuOpen(false)}
                  />
                  <div
                    className="absolute right-0 mt-1.5 w-68 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden text-xs"
                    data-testid="account-menu-dropdown"
                  >
                    <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                      <div className="font-semibold text-slate-900">{currentUser.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {currentUser.roleLabel} · {currentUser.email}
                      </div>
                    </div>

                    <div className="p-2 space-y-0.5">
                      <button
                        type="button"
                        data-testid="open-personal-settings-btn"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setSettingsModalOpen(true);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 text-slate-700 hover:bg-slate-50 rounded-lg cursor-pointer"
                      >
                        <Settings className="w-3.5 h-3.5 text-slate-500" />
                        <span>个人设置</span>
                      </button>

                      <button
                        type="button"
                        data-testid="logout-btn"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-2.5 py-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>退出登录</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main
          id="main-content"
          tabIndex={-1}
          data-density={userSettings.compactDensity ? 'compact' : 'comfortable'}
          className={`flex-1 w-full min-w-0 flex flex-col focus:outline-none ${
            userSettings.compactDensity ? 'p-3 sm:p-4 gap-3' : 'p-4 sm:p-5 lg:px-6 gap-4'
          }`}
        >
          {activeView === 'cockpit' && (() => {
            const defaultKpiOrder: CockpitKpiKey[] = [
              'requirements-funnel',
              'monthly-goal',
              'open-risks',
              'avg-load',
              'knowledge-docs',
              'monthly-performance',
            ];

            const orderedKpiKeys = cockpitAutoOrganized
              ? [...defaultKpiOrder].sort(
                  (a, b) =>
                    cockpitUrgency.kpiScores[b] - cockpitUrgency.kpiScores[a],
                )
              : defaultKpiOrder;

            const kpiTileMeta: Record<
              CockpitKpiKey,
              {
                label: string;
                dataValue: number | string;
                valueText: string;
                valueClassName: string;
                subText: string;
                subClassName: string;
                onClick: () => void;
                onContextMenu: (e: React.MouseEvent<HTMLButtonElement>) => void;
              }
            > = {
              'requirements-funnel': {
                label: '需求转化',
                dataValue: plannedReqCount,
                valueText: `${plannedReqCount}/${requirements.length}`,
                valueClassName: 'text-slate-900',
                subText: `待排 ${pendingReqCount}`,
                subClassName: 'text-amber-700',
                onClick: () => setActiveView('requirements'),
                onContextMenu: (e) =>
                  openGlobalContextMenu(e, {
                    title: `需求转化 ${plannedReqCount} / ${requirements.length}`,
                    subtitle: `待评估与拆解 ${pendingReqCount} 项`,
                    actions: [
                      {
                        id: 'open-reqs',
                        label: '进入需求池管理',
                        tone: 'primary',
                        onSelect: () => setActiveView('requirements'),
                      },
                      {
                        id: 'open-okr',
                        label: '打开 OKR 战略画布',
                        onSelect: () => setActiveView('goals'),
                      },
                    ],
                  }),
              },
              'monthly-goal': {
                label: 'OKR 与目标',
                dataValue: avgMonthlyGoal,
                valueText: `${okrAvgPct}%`,
                valueClassName: 'text-blue-600',
                subText: `试用期 ${activeProbationCount}`,
                subClassName: 'text-slate-500',
                onClick: () => setActiveView('goals'),
                onContextMenu: (e) =>
                  openGlobalContextMenu(e, {
                    title: `OKR 与月度目标 ${okrAvgPct}%`,
                    subtitle: `月度均标 ${avgMonthlyGoal}% · 试用期 ${activeProbationCount} 人`,
                    actions: [
                      {
                        id: 'open-goals',
                        label: '进入 OKR 无限画布',
                        tone: 'primary',
                        onSelect: () => setActiveView('goals'),
                      },
                      {
                        id: 'switch-projects-mode',
                        label: '驾驶舱切至项目视角',
                        onSelect: () => setPerspective('projects'),
                      },
                    ],
                  }),
              },
              'open-risks': {
                label: '风险阻塞',
                dataValue: openRisksCount,
                valueText: `${openRisksCount}`,
                valueClassName:
                  openRisksCount > 0 ? 'text-red-600' : 'text-emerald-700',
                subText: `超载 ${overloadedCount}`,
                subClassName: 'text-slate-500',
                onClick: () => {
                  const topAlert = bottlenecks[0];
                  if (topAlert) {
                    handleSelectEntity({
                      type: topAlert.entityType,
                      id: topAlert.entityId,
                    });
                    setHighlightBottlenecksOnly((v) => !v);
                  }
                },
                onContextMenu: (e) =>
                  openGlobalContextMenu(e, {
                    title: `风险阻塞 ${openRisksCount} 项`,
                    subtitle: `超载成员 ${overloadedCount} 人`,
                    actions: [
                      {
                        id: 'toggle-bottlenecks',
                        label: highlightBottlenecksOnly
                          ? '取消高亮瓶颈'
                          : '在 2.5D 舞台高亮瓶颈',
                        tone: 'primary',
                        onSelect: () => setHighlightBottlenecksOnly((v) => !v),
                      },
                      {
                        id: 'open-reports',
                        label: '进入日报总览排查',
                        onSelect: () => setActiveView('reports'),
                      },
                    ],
                  }),
              },
              'avg-load': {
                label: '负荷与待办',
                dataValue: avgLoadPct,
                valueText: `${avgLoadPct}%`,
                valueClassName: 'text-slate-900',
                subText: `待办 ${openTodosCount}`,
                subClassName: 'text-amber-700 font-medium',
                onClick: () => setActiveView('members'),
                onContextMenu: (e) =>
                  openGlobalContextMenu(e, {
                    title: `团队平均负荷 ${avgLoadPct}%`,
                    subtitle: `待办事项 ${openTodosCount} 项`,
                    actions: [
                      {
                        id: 'open-dispatch',
                        label: '发起跨区资源调度',
                        tone: 'primary',
                        onSelect: () => handleOpenDispatch(),
                      },
                      {
                        id: 'open-members',
                        label: '进入成员与一人一档',
                        onSelect: () => setActiveView('members'),
                      },
                    ],
                  }),
              },
              'knowledge-docs': {
                label: '知识晶石',
                dataValue: totalKnowledgeDocs,
                valueText: `${totalKnowledgeDocs} 篇`,
                valueClassName: 'text-cyan-700',
                subText: `${totalMemberCrystals} 晶石`,
                subClassName: 'text-slate-500',
                onClick: () => setActiveView('knowledge'),
                onContextMenu: (e) =>
                  openGlobalContextMenu(e, {
                    title: `知识沉淀 ${totalKnowledgeDocs} 篇`,
                    subtitle: `成员累计晶石 ${totalMemberCrystals} 颗`,
                    actions: [
                      {
                        id: 'open-knowledge',
                        label: '进入知识库目录',
                        tone: 'primary',
                        onSelect: () => setActiveView('knowledge'),
                      },
                      {
                        id: 'focus-knowledge-tower',
                        label: '在驾驶舱定位知识高塔',
                        onSelect: () =>
                          handleLocateInCockpit(
                            {
                              type: 'knowledge-tower',
                              layerId: knowledgeLayers[0]?.id,
                            },
                            'isometric',
                          ),
                      },
                    ],
                  }),
              },
              'monthly-performance': {
                label: '12月绩效',
                dataValue: latestPerfSummary.avg,
                valueText: `${latestPerfSummary.avg}`,
                valueClassName: 'text-emerald-700',
                subText: `定档 ${latestPerfSummary.finalized}/${latestPerfSummary.total}`,
                subClassName: 'text-slate-500',
                onClick: () => setActiveView('performance'),
                onContextMenu: (e) =>
                  openGlobalContextMenu(e, {
                    title: `12月绩效均分 ${latestPerfSummary.avg}`,
                    subtitle: `已定档 ${latestPerfSummary.finalized} / ${latestPerfSummary.total} · 3方加权`,
                    actions: [
                      {
                        id: 'open-performance',
                        label: '进入绩效工作台',
                        tone: 'primary',
                        onSelect: () => setActiveView('performance'),
                      },
                      {
                        id: 'open-issue',
                        label: '查看 Issue 代码仓',
                        onSelect: () => setActiveView('issue'),
                      },
                    ],
                  }),
              },
            };

            const urgentIssueCount =
              cockpitUrgency.summary.bottleneckTaskCount +
              cockpitUrgency.summary.unresolvedRiskCount +
              cockpitUrgency.summary.atRiskOkrCount +
              cockpitUrgency.summary.highOpenIssueCount;

            const commandMatrixSection = (
              <CockpitCommandMatrix
                requirements={requirements}
                okrNodes={okrNodes}
                probationPlans={probationPlans}
                performanceRecords={performanceRecords}
                members={members}
                dossiers={memberDossiers}
                knowledgeLayers={knowledgeLayers}
                aiAgents={aiAgents}
                issues={issues}
                dispatchLogs={dispatchLogs}
                tasks={tasks}
                autoOrganized={cockpitAutoOrganized}
                matrixScores={cockpitUrgency.matrixScores}
                onToggleAutoOrganize={handleToggleCockpitAutoOrganize}
                onOpenDispatch={handleOpenDispatch}
                onNavigateView={(view) => setActiveView(view)}
                onLocateInCockpit={handleLocateInCockpit}
                onRunAiAgentCycle={handleRunAiAgentCycle}
                onOpenContextMenu={openGlobalContextMenu}
              />
            );

            const dailyReportMonitorSection = (
              <DailyReportMonitorPanel
                reports={dailyReports}
                projects={projects}
                members={members}
                aiAgents={aiAgents}
                collectorAgent={aiAgents.find((a) => a.domain === 'reports')}
                onToggleTodo={handleToggleTodo}
                onToggleRiskResolved={handleToggleRiskResolved}
                onLocateInCockpit={handleLocateInCockpit}
                onOpenReportModal={handleOpenReportModal}
                onOpenContextMenu={openGlobalContextMenu}
              />
            );

            const stageSection = (
              <div className="w-full min-w-0">
                <IsometricCockpitStage
                  projects={projects}
                  memberMetrics={activeMemberMetrics}
                  aiAgents={aiAgents}
                  tasks={tasks}
                  dailyReports={dailyReports}
                  vacantBpSlots={vacantBpSlots}
                  knowledgeLayers={knowledgeLayers}
                  perspective={perspective}
                  onChangePerspective={setPerspective}
                  selected={selected}
                  onSelect={handleSelectEntity}
                  highlightBottlenecksOnly={highlightBottlenecksOnly}
                  onToggleBottleneckHighlight={handleToggleBottleneckHighlight}
                  onQuickDispatchFromEntity={handleQuickDispatchFromEntity}
                  onRunAiAgentCycle={handleRunAiAgentCycle}
                  onToggleAiAgentStatus={handleToggleAiAgentStatus}
                  spatialEvents={spatialEvents}
                  activeTransferBeam={activeTransferBeam}
                  activeCrystalShipments={activeCrystalShipments}
                  onTriggerPulse={emitLivePulse}
                  onDispatchCrystalDemo={handleDispatchCrystalDemo}
                  cheerCounts={cheerCounts}
                  onCheerMember={handleCheerMember}
                  isFullscreen={isStageFullscreen}
                  onToggleFullscreen={handleToggleFullscreen}
                  inspectorOpen={inspectorOpen}
                  onToggleInspector={handleToggleInspector}
                  bottleneckCount={bottlenecks.length}
                  inspectorSlot={
                    inspectorOpen ? (
                      <InspectorPanel
                        selected={selected}
                        onSelect={setSelected}
                        projects={projects}
                        memberMetrics={activeMemberMetrics}
                        aiAgents={aiAgents}
                        onRunAiAgentCycle={handleRunAiAgentCycle}
                        onToggleAiAgentStatus={handleToggleAiAgentStatus}
                        tasks={tasks}
                        dailyReports={dailyReports}
                        vacantBpSlots={vacantBpSlots}
                        onAssignVacantBp={handleAssignVacantBp}
                        knowledgeLayers={knowledgeLayers}
                        onAddKnowledgeTowerItem={handleAddKnowledgeTowerItem}
                        bottlenecks={bottlenecks}
                        onOpenDispatch={handleOpenDispatch}
                        onToggleMilestone={handleToggleMilestone}
                        onResolveProjectBlocker={handleResolveProjectBlocker}
                        requirements={requirements}
                        okrNodes={okrNodes}
                        probationPlans={probationPlans}
                        dossiers={memberDossiers}
                        performanceRecords={performanceRecords}
                        issues={issues}
                        onNavigateView={(view) => setActiveView(view)}
                      />
                    ) : null
                  }
                />
              </div>
            );

            return (
              <>
                {/* Compact Cockpit Auto-Organize Toolbar + 6-Column KPI Strip */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3 px-0.5">
                    <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                      全局态势
                    </span>
                    <button
                      type="button"
                      onClick={handleToggleCockpitAutoOrganize}
                      data-testid="cockpit-auto-organize-btn"
                      aria-pressed={cockpitAutoOrganized}
                      aria-label="按紧急度自动整理指标卡"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        cockpitAutoOrganized
                          ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <ArrowDownWideNarrow className="w-3.5 h-3.5" />
                      <span>{cockpitAutoOrganized ? '还原排序' : '自动整理'}</span>
                      {urgentIssueCount > 0 && !cockpitAutoOrganized && (
                        <span className="font-mono-tabular text-red-600 font-semibold">
                          {urgentIssueCount}
                        </span>
                      )}
                    </button>
                  </div>

                  <div
                    className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden"
                    data-testid="cockpit-kpi-strip"
                  >
                    {orderedKpiKeys.map((kpiKey, idx) => {
                      const tile = kpiTileMeta[kpiKey];
                      const urgencyScore = cockpitUrgency.kpiScores[kpiKey];
                      const showUrgentRank = cockpitAutoOrganized && urgencyScore > 0;
                      return (
                        <button
                          key={kpiKey}
                          type="button"
                          onClick={tile.onClick}
                          onContextMenu={tile.onContextMenu}
                          className={`p-3.5 text-left hover:bg-slate-50/80 transition-colors cursor-pointer ${
                            showUrgentRank && idx === 0
                              ? 'bg-red-50/40 border-t-2 border-t-red-500 xl:border-t-2'
                              : ''
                          }`}
                          data-kpi={kpiKey}
                          data-value={tile.dataValue}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs text-slate-500 truncate">
                              {tile.label}
                            </span>
                            {showUrgentRank && (
                              <span
                                className={`text-[10px] font-mono-tabular font-semibold whitespace-nowrap ${
                                  idx === 0 ? 'text-red-600' : 'text-amber-700'
                                }`}
                              >
                                {idx === 0 ? '#1 紧急' : `#${idx + 1}`}
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 flex items-baseline justify-between gap-2">
                            <span
                              className={`text-xl font-bold font-mono-tabular ${tile.valueClassName}`}
                            >
                              {tile.valueText}
                            </span>
                            <span
                              className={`text-xs font-mono-tabular ${tile.subClassName}`}
                            >
                              {tile.subText}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* When auto-organized, elevate Command Matrix & Daily Report Monitor directly beneath KPI Strip */}
                {cockpitAutoOrganized ? (
                  <>
                    {commandMatrixSection}
                    {dailyReportMonitorSection}
                    {stageSection}
                  </>
                ) : (
                  <>
                    {stageSection}
                    {commandMatrixSection}
                    {dailyReportMonitorSection}
                  </>
                )}

                {/* Real-Time Data Visualizations */}
                <RealtimeChartsPanel
                  projects={projects}
                  memberMetrics={activeMemberMetrics}
                  tasks={tasks}
                  throughputSeries={throughputSeries}
                  selected={selected}
                  onSelect={handleSelectEntity}
                  onNavigateView={(view) => setActiveView(view)}
                  onOpenContextMenu={openGlobalContextMenu}
                  onOpenDispatch={handleOpenDispatch}
                />
              </>
            );
          })()}

          {activeView !== 'cockpit' && (
            <Suspense fallback={<div className="p-6 text-xs text-slate-500">加载中...</div>}>
              {activeView === 'requirements' && (
                <RequirementsWorkbenchView
                  requirements={requirements}
                  goals={workGoals}
                  tasks={tasks}
                  members={members}
                  aiAgents={aiAgents}
                  projects={projects}
                  onAddRequirement={handleAddRequirement}
                  onUpdateRequirement={handleUpdateRequirement}
                  onDeleteRequirement={handleDeleteRequirement}
                  onPlanToNewGoal={handlePlanRequirementToNewGoal}
                  onLinkToExistingGoal={handleLinkRequirementToExistingGoal}
                  onConvertRequirementToTasks={handleConvertRequirementToTasks}
                  onGoToGoals={() => setActiveView('goals')}
                  onGoToTasks={() => setActiveView('tasks')}
                  onOpenContextMenu={openGlobalContextMenu}
                />
              )}

              {activeView === 'tasks' && (
                <TasksWorkbenchView
                  tasks={tasks}
                  members={members}
                  projects={projects}
                  goals={workGoals}
                  requirements={requirements}
                  onAddTask={handleAddTask}
                  onUpdateTask={handleUpdateTask}
                  onDeleteTask={handleDeleteTask}
                  onConvertRequirementToTasks={handleConvertRequirementToTasks}
                  onOpenDispatch={handleOpenDispatch}
                  onGoToRequirements={() => setActiveView('requirements')}
                  onGoToGoals={() => setActiveView('goals')}
                  onGoToProjects={() => setActiveView('projects')}
                  onOpenContextMenu={openGlobalContextMenu}
                />
              )}

              {activeView === 'goals' && (
                <GoalsWorkbenchView
                  goals={workGoals}
                  okrNodes={okrNodes}
                  probationPlans={probationPlans}
                  members={members}
                  aiAgents={aiAgents}
                  projects={projects}
                  requirements={requirements}
                  onAddOkrNode={handleAddOkrNode}
                  onUpdateOkrNode={handleUpdateOkrNode}
                  onUpdateOkrNodesPositions={handleUpdateOkrNodesPositions}
                  onDeleteOkrNode={handleDeleteOkrNode}
                  onUpdateProbationPlan={handleUpdateProbationPlan}
                  onAddGoalsBatch={handleAddGoalsBatch}
                  onUpdateGoal={handleUpdateGoal}
                  onBulkUpdateGoals={handleBulkUpdateGoals}
                  onDuplicateGoals={handleDuplicateGoals}
                  onBulkDeleteGoals={handleBulkDeleteGoals}
                  onToggleKeyResult={handleToggleKeyResult}
                  onAddKeyResult={handleAddKeyResult}
                  onDeleteKeyResult={handleDeleteKeyResult}
                  onLocateInCockpit={handleLocateInCockpit}
                  onNavigateToRequirements={() => setActiveView('requirements')}
                  onNotify={(text) => setToastMessage({ text })}
                  onOpenContextMenu={openGlobalContextMenu}
                  onCloseContextMenu={closeGlobalContextMenu}
                />
              )}

              {activeView === 'reports' && (
                <DailyReportsView
                  reports={dailyReports}
                  members={members}
                  aiAgents={aiAgents}
                  projects={projects}
                  onOpenReportModal={handleOpenReportModal}
                  onGenerateAiAgentReports={handleGenerateAiAgentReports}
                  onLocateInCockpit={handleLocateInCockpit}
                  onOpenContextMenu={openGlobalContextMenu}
                  onNotify={(text) => setToastMessage({ text })}
                />
              )}

              {activeView === 'projects' && (
                <ProjectsMatrixView
                  projects={projects}
                  tasks={tasks}
                  memberMetrics={memberMetrics}
                  vacantBpSlots={vacantBpSlots}
                  onLocateInCockpit={handleLocateInCockpit}
                  onOpenContextMenu={openGlobalContextMenu}
                />
              )}

              {activeView === 'knowledge' && (
                <KnowledgeBaseView
                  knowledgeLayers={knowledgeLayers}
                  members={members}
                  projects={projects}
                  curatorAgent={aiAgents.find((a) => a.domain === 'knowledge')}
                  onAddKnowledgeItem={handleAddKnowledgeTowerItem}
                  onRunCuratorAgent={handleRunAiAgentCycle}
                  onLocateInCockpit={handleLocateInCockpit}
                  onOpenContextMenu={openGlobalContextMenu}
                  onNotify={(text) => setToastMessage({ text })}
                />
              )}

              {activeView === 'members' && (
                <MembersWorkbenchView
                  memberMetrics={memberMetrics}
                  aiAgents={aiAgents}
                  projects={projects}
                  goals={workGoals}
                  dossiers={memberDossiers}
                  knowledgeLayers={knowledgeLayers}
                  dispatchLogs={dispatchLogs}
                  onRegisterMember={handleRegisterMember}
                  onUpdateMemberStatus={handleUpdateMemberEmploymentStatus}
                  onToggleStudyItem={handleToggleStudyItem}
                  onAddStudyItem={handleAddStudyItem}
                  onTogglePracticalItem={handleTogglePracticalItem}
                  onAddPracticalItem={handleAddPracticalItem}
                  onAddEvaluation={handleAddEvaluation}
                  onAddCrystalRecord={handleAddCrystalRecord}
                  onUpdateDossierRank={handleUpdateDossierRank}
                  onLocateInCockpit={handleLocateInCockpit}
                  onOpenDispatch={handleOpenDispatch}
                  onRunAiAgentCycle={handleRunAiAgentCycle}
                  onToggleAiAgentStatus={handleToggleAiAgentStatus}
                  onRevertDispatch={handleRevertDispatch}
                  onNavigateView={(view) => setActiveView(view)}
                  onOpenContextMenu={openGlobalContextMenu}
                />
              )}

              {activeView === 'performance' && (
                <PerformanceWorkbenchView
                  records={performanceRecords}
                  members={members}
                  goals={workGoals}
                  dossiers={memberDossiers}
                  dailyReports={dailyReports}
                  currentUser={currentUser}
                  onUpsertRecord={handleUpsertPerformanceRecord}
                  onLocateInCockpit={handleLocateInCockpit}
                  onOpenContextMenu={openGlobalContextMenu}
                  onNotify={(text) => setToastMessage({ text })}
                />
              )}

              {activeView === 'issue' && (
                <IssueWorkbenchView
                  issues={issues}
                  currentUser={currentUser}
                  members={members}
                  defaultRepoUrl={userSettings.defaultRepoUrl}
                  onAddIssue={handleAddIssue}
                  onUpdateIssue={handleUpdateIssue}
                  onDeleteIssue={handleDeleteIssue}
                  onMockPushIssue={handleMockPushIssue}
                  onAddComment={handleAddIssueComment}
                  onOpenContextMenu={openGlobalContextMenu}
                  onNotify={(text) => setToastMessage({ text })}
                />
              )}

              {activeView === 'help' && (
                <HelpManualView
                  currentUser={currentUser}
                  projects={projects}
                  memberMetrics={memberMetrics}
                  aiAgents={aiAgents}
                  requirements={requirements}
                  workGoals={workGoals}
                  dailyReports={dailyReports}
                  knowledgeLayers={knowledgeLayers}
                  apiBaseUrl={userSettings.apiBaseUrl}
                  onNavigateView={(view) => setActiveView(view)}
                  onNotify={(text) => setToastMessage({ text })}
                />
              )}
            </Suspense>
          )}
        </main>
      </div>

      {/* Resource Reallocation Modal (lazy-loaded on demand) */}
      {dispatchModalState.open && (
        <Suspense fallback={null}>
          <DispatchModal
            isOpen={dispatchModalState.open}
            onClose={() => setDispatchModalState({ open: false })}
            tasks={tasks}
            projects={projects}
            memberMetrics={memberMetrics}
            initialTaskId={dispatchModalState.taskId}
            initialToMemberId={dispatchModalState.toMemberId}
            initialReason={dispatchModalState.reason}
            onConfirmDispatch={handleConfirmDispatch}
          />
        </Suspense>
      )}

      {/* Daily Report Parsing Modal (lazy-loaded on demand) */}
      {reportModalOpen && (
        <Suspense fallback={null}>
          <DailyReportModal
            isOpen={reportModalOpen}
            onClose={() => setReportModalOpen(false)}
            members={members}
            aiAgents={aiAgents}
            projects={projects}
            onSubmitReport={handleSubmitDailyReport}
          />
        </Suspense>
      )}

      {/* Personal Settings Modal */}
      {settingsModalOpen && (
        <Suspense fallback={null}>
          <PersonalSettingsModal
            isOpen={settingsModalOpen}
            onClose={() => setSettingsModalOpen(false)}
            currentUser={currentUser}
            linkedMember={linkedAuthMember}
            settings={userSettings}
            onSaveProfile={handleSaveProfile}
            onSaveSettings={(next) => {
              setUserSettings(next);
              setPerspective(next.defaultPerspective);
              setIsLiveStreaming(next.autoLiveStreaming);
              void apiClient
                .saveSettings(next)
                .then((res) => setUserSettings(res.settings))
                .catch(() => {});
            }}
            onTriggerTestNotification={() => {
              pushNotification({
                title: `个人设置测试提醒（${currentUser.name}）`,
                description: `日报提醒时间 ${userSettings.dailyReportReminderTime} · 过载阈值 ${userSettings.overloadThresholdPct}%`,
                category: 'system',
                targetView: 'cockpit',
              });
              setToastMessage({ text: '已向通知中心发送一条测试提醒' });
            }}
            onLocateSelfInCockpit={
              linkedAuthMember
                ? () =>
                    handleLocateInCockpit(
                      { type: 'member', id: linkedAuthMember.id },
                      'isometric',
                    )
                : undefined
            }
            onNotify={(text) => setToastMessage({ text })}
          />
        </Suspense>
      )}

      {/* In-App Notification Center Drawer */}
      {notificationsOpen && (
        <Suspense fallback={null}>
          <NotificationCenterPanel
            isOpen={notificationsOpen}
            onClose={() => setNotificationsOpen(false)}
            notifications={notifications}
            onMarkRead={handleMarkNotificationRead}
            onMarkAllRead={handleMarkAllNotificationsRead}
            onSelectNotification={handleSelectNotification}
          />
        </Suspense>
      )}

      {/* Global Right-Click Context Menu Portal (Fixed Viewport Coordinates, Scroll-Stable) */}
      {globalContextMenu.visible &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={globalContextMenuRef}
            role="menu"
            data-testid="global-context-menu"
            style={{
              left: Math.min(
                Math.max(10, globalContextMenu.x),
                (typeof window !== 'undefined' ? window.innerWidth : 1200) - 256,
              ),
              top: Math.min(
                Math.max(10, globalContextMenu.y),
                (typeof window !== 'undefined' ? window.innerHeight : 800) - 340,
              ),
            }}
            onContextMenu={(e) => e.preventDefault()}
            className="fixed z-[70] w-60 bg-white border border-slate-200 rounded-xl shadow-2xl py-1.5 text-xs text-slate-700 select-none"
          >
            <div className="px-3 py-1.5 border-b border-slate-100">
              {globalContextMenu.subtitle && (
                <div className="text-[10px] font-semibold text-slate-400 truncate">
                  {globalContextMenu.subtitle}
                </div>
              )}
              <div className="font-semibold text-slate-900 truncate mt-0.5">
                {globalContextMenu.title}
              </div>
            </div>

            {globalContextMenu.quickGroups?.map((group, gIdx) => (
              <div
                key={gIdx}
                className="px-2.5 py-2 border-b border-slate-100 space-y-1"
              >
                {group.label && (
                  <div className="text-[10px] font-semibold text-slate-400 px-0.5">
                    {group.label}
                  </div>
                )}
                <div
                  className={`grid gap-1 ${
                    group.columns === 3 ? 'grid-cols-3' : 'grid-cols-4'
                  }`}
                >
                  {group.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        opt.onSelect();
                        closeGlobalContextMenu();
                      }}
                      className={`px-1 py-1 rounded text-[10px] font-medium border cursor-pointer transition-colors ${
                        opt.active
                          ? opt.tone === 'amber'
                            ? 'bg-amber-600 text-white border-amber-600'
                            : opt.tone === 'blue'
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {globalContextMenu.actions.map((action) => (
              <React.Fragment key={action.id}>
                {action.dividerBefore && (
                  <div className="my-1 border-t border-slate-100" />
                )}
                <button
                  type="button"
                  role="menuitem"
                  data-context-action={action.id}
                  onClick={() => {
                    action.onSelect();
                    closeGlobalContextMenu();
                  }}
                  className={`w-full px-3 py-2 text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    action.tone === 'danger'
                      ? 'text-red-600 hover:bg-red-50'
                      : action.tone === 'primary'
                      ? 'text-blue-700 font-medium hover:bg-slate-50'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{action.label}</span>
                </button>
              </React.Fragment>
            ))}
          </div>,
          document.body,
        )}

      {/* Command Palette (⌘K / Ctrl+K) */}
      {commandPaletteOpen && (
        <div className="fixed inset-0 z-[80] flex items-start justify-center pt-[18vh]">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={() => setCommandPaletteOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="快捷导航"
            className="relative w-[min(560px,92vw)] bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-2 px-4 border-b border-slate-100">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                ref={commandInputRef}
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                placeholder="搜索视图与操作…"
                className="flex-1 h-12 text-sm bg-transparent outline-none placeholder:text-slate-400"
                aria-label="搜索视图与操作"
              />
              <kbd className="text-[10px] font-mono-tabular text-slate-400 border border-slate-200 rounded px-1.5 py-0.5">
                Esc
              </kbd>
            </div>
            <div className="max-h-[min(420px,42vh)] overflow-y-auto p-1.5" role="listbox">
              {commandItems.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-400">
                  没有匹配「{commandQuery}」的视图或操作
                </div>
              ) : (
                commandItems.map((item, idx) => (
                  <button
                    key={`${item.kind}-${item.label}`}
                    type="button"
                    role="option"
                    aria-selected={idx === commandActiveIdx}
                    onMouseEnter={() => setCommandActiveIdx(idx)}
                    onClick={() => {
                      item.onSelect();
                      setCommandPaletteOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                      idx === commandActiveIdx
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      className={`text-[10px] ${
                        idx === commandActiveIdx ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {item.kind === 'view' ? '视图' : '操作'}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Non-blocking Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-2.5 bg-slate-900/95 backdrop-blur text-white text-xs rounded-xl shadow-2xl border border-slate-700/80 motion-safe:animate-[toast-in_220ms_ease-out]"
        >
          <span>{toastMessage.text}</span>
          {toastMessage.logId && (
            <button
              type="button"
              onClick={() => handleRevertDispatch(toastMessage.logId!)}
              className="font-semibold text-blue-300 hover:text-blue-200 underline cursor-pointer whitespace-nowrap"
            >
              撤销
            </button>
          )}
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="关闭提示"
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
