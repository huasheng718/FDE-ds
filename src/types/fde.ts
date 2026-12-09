export type PerspectiveMode = 'isometric' | 'projects' | 'workload' | 'blueprint';

export type WorkbenchView =
  | 'cockpit'
  | 'requirements'
  | 'tasks'
  | 'goals'
  | 'reports'
  | 'projects'
  | 'knowledge'
  | 'members'
  | 'performance'
  | 'issue'
  | 'help';

export type HealthStatus = 'nominal' | 'warning' | 'critical';

export type WorkMode = '现场驻场' | '远程联调' | '机动支持';

export type ProjectStage = '方案验证' | '架构实施' | '集成联调' | '上线验收';

export type TaskPriority = '高' | '中' | '常规';

export type MoleVariant =
  | 'foreman'
  | 'sapper'
  | 'sonar'
  | 'driller'
  | 'cart'
  | 'scholar'
  | 'laser';

export type FdeGroup = '业务 BP 组' | 'AI 项目组';

export interface ProjectMilestone {
  id: string;
  title: string;
  done: boolean;
  dueLabel: string;
  blocked?: boolean;
}

export interface FdeProject {
  id: string;
  code: string;
  name: string;
  client: string;
  teamGroup: FdeGroup;
  zoneName: string;
  mineralType: string;
  stage: ProjectStage;
  progress: number;
  targetProgress: number;
  monthlyGoalPct: number;
  monthlyGoalTarget: number;
  knowledgeDocsCount: number;
  status: HealthStatus;
  slaDaysLeft: number;
  blockerSummary?: string;
  milestones: ProjectMilestone[];
  gridPos: { x: number; y: number };
  velocityHistory: number[];
}

export interface VacantBpSlot {
  id: string;
  department: string;
  statusLabel: string;
  coveredByMemberId?: string;
  priorityNote: string;
}

export type EmploymentStatus = 'active' | 'resigned';

export interface FdeMember {
  id: string;
  name: string;
  initials: string;
  teamGroup: FdeGroup;
  role: string;
  specialty: string;
  mode: WorkMode;
  employmentStatus?: EmploymentStatus;
  joinedDate?: string;
  resignedDate?: string;
  moleTitle: string;
  moleVariant: MoleVariant;
  homeZone: string;
  knowledgeContributed: number;
  capacityHours: number;
  gridPos: { x: number; y: number };
  zoneBox: { x: number; y: number; width: number; height: number };
  resourceMinePos: { x: number; y: number };
  resourceMineName: string;
  primaryKnowledgeLayerId: KnowledgeLayerId;
  throughputHistory: number[];
}

export type TaskType = '调研' | '产品' | 'coding' | '汇报' | '开会' | '学习';

export type TaskWorkStatus = 'todo' | 'in_progress' | 'blocked' | 'done';

export interface FdeTask {
  id: string;
  title: string;
  taskType?: TaskType;
  status?: TaskWorkStatus;
  projectId: string;
  goalId?: string;
  sourceRequirementId?: string;
  sourceRequirementCode?: string;
  assigneeId: string;
  hours: number;
  priority: TaskPriority;
  progress: number;
  dueDate?: string;
  description?: string;
  category: '现场部署' | '架构联调' | '故障排障';
  isBottleneck?: boolean;
  blockerNote?: string;
}

export interface DailyReportTodo {
  id: string;
  text: string;
  done: boolean;
  priority: TaskPriority;
}

export interface DailyReportRisk {
  id: string;
  text: string;
  severity: 'critical' | 'warning';
  resolved: boolean;
}

export interface DailyReportKnowledge {
  id: string;
  title: string;
  docType: '排障 SOP' | '架构复盘' | '实施清单';
}

export interface DailyReportEntry {
  id: string;
  date: string;
  time: string;
  authorType?: 'member' | 'agent';
  memberId: string;
  projectId: string;
  summary: string;
  monthlyGoalDelta: number;
  risks: DailyReportRisk[];
  todos: DailyReportTodo[];
  knowledgeDocs: DailyReportKnowledge[];
  rawText?: string;
}

export interface DispatchRecord {
  id: string;
  timestamp: string;
  taskId: string;
  taskTitle: string;
  projectName: string;
  fromMemberId: string;
  fromMemberName: string;
  toMemberId: string;
  toMemberName: string;
  hoursMoved: number;
  reason: string;
  reverted?: boolean;
}

export type KnowledgeLayerId =
  | 'norms'
  | 'templates'
  | 'tech-docs'
  | 'cases'
  | 'blogs'
  | 'training'
  | 'skills'
  | 'tools'
  | 'repos'
  | 'ai-trends';

export interface KnowledgeTowerItem {
  id: string;
  title: string;
  authorMemberId: string;
  updatedAt: string;
  summary: string;
  sourceProjectId?: string;
}

export interface KnowledgeTowerLayer {
  id: KnowledgeLayerId;
  floorNumber: number;
  name: string;
  subtitle: string;
  accentColor: string;
  topColor: string;
  southColor: string;
  eastColor: string;
  accessFrequency: number;
  minTargetItems: number;
  items: KnowledgeTowerItem[];
}

export type AiAgentStatus = 'running' | 'busy' | 'paused';

export type AiAgentDomain = 'reports' | 'knowledge' | 'projects' | 'dispatch';

export type AiAgentVariant = 'collector' | 'curator' | 'tracker' | 'dispatcher';

export interface AiAgentWorker {
  id: string;
  name: string;
  code: string;
  role: string;
  domain: AiAgentDomain;
  variant: AiAgentVariant;
  status: AiAgentStatus;
  efficiencyPct: number;
  tasksCompletedToday: number;
  pendingQueue: number;
  avgLatencySec: number;
  lastSyncTime: string;
  currentJob: string;
  recentOutputs: string[];
  accentHex: string;
  gridPos: { x: number; y: number };
  linkedEntityType: 'member' | 'project' | 'knowledge-tower';
  linkedEntityIds: string[];
}

export type SelectedEntity =
  | { type: 'project'; id: string }
  | { type: 'member'; id: string }
  | { type: 'agent'; id: string }
  | { type: 'vacant-bp'; slotId?: string }
  | { type: 'knowledge-tower'; layerId?: KnowledgeLayerId }
  | null;

export interface SpatialEvent {
  id: string;
  entityType: 'project' | 'member' | 'agent' | 'knowledge-tower';
  entityId: string;
  text: string;
  tone: 'info' | 'success' | 'alert';
  createdAt: number;
}

export interface TransferBeam {
  id: string;
  fromMemberId: string;
  toMemberId: string;
  hours: number;
  taskTitle: string;
}

export interface CrystalShipment {
  id: string;
  fromMemberId: string;
  targetLayerId: KnowledgeLayerId;
  label: string;
  createdAt: number;
}

export type GoalCadence = 'weekly' | 'monthly' | 'probation';

export type GoalStatus = 'planned' | 'in_progress' | 'at_risk' | 'completed';

export type GoalOwnerType = 'member' | 'agent';

export interface WorkGoalKeyResult {
  id: string;
  title: string;
  done: boolean;
}

export interface WorkGoal {
  id: string;
  cadence: GoalCadence;
  periodKey: string;
  periodLabel: string;
  title: string;
  targetLabel: string;
  ownerType: GoalOwnerType;
  ownerId: string;
  projectId?: string;
  parentMonthlyGoalId?: string;
  priority: TaskPriority;
  status: GoalStatus;
  progressPct: number;
  dueDate: string;
  keyResults: WorkGoalKeyResult[];
  sourceRequirementId?: string;
  sourceRequirementCode?: string;
}

export type KnowledgeCategory =
  | '业务'
  | '方法论'
  | 'Agent&skill'
  | '工程资产'
  | '案例库'
  | '学习库';

export interface KnowledgeCategoryMeta {
  id: KnowledgeCategory;
  label: string;
  description: string;
  layerIds: KnowledgeLayerId[];
  defaultLayerId: KnowledgeLayerId;
}

export interface FdeRankTier {
  code: string;
  name: string;
  focus: string;
  minMonths: number;
  requirements: string[];
  deliverableBenchmark: string;
}

export interface TrainingTrack {
  id: string;
  stageLabel: string;
  title: string;
  targetAudience: string;
  durationLabel: string;
  courses: string[];
  assessmentGate: string;
}

export interface CapabilityGapItem {
  dimension: string;
  currentScore: number;
  targetScore: number;
  note: string;
}

export interface DossierStudyItem {
  id: string;
  title: string;
  sourceCategory: KnowledgeCategory;
  dueLabel: string;
  done: boolean;
}

export interface DossierPracticalItem {
  id: string;
  title: string;
  projectId?: string;
  acceptanceCriteria: string;
  dueLabel: string;
  done: boolean;
}

export interface DossierAchievementItem {
  id: string;
  title: string;
  type: '项目交付' | '知识沉淀' | '工程资产';
  impactMetric: string;
  dateLabel: string;
  projectId?: string;
}

export interface DossierEvaluationItem {
  id: string;
  dateLabel: string;
  evaluator: string;
  stageLabel: string;
  rating: '超出预期' | '符合预期' | '待加强';
  comment: string;
  selfReflection: string;
}

export type CrystalSourceType = '日报沉淀' | '知识入库' | '项目复盘' | '跨区协防';

export interface CrystalAcquisitionRecord {
  id: string;
  date: string;
  crystals: number;
  title: string;
  layerId: KnowledgeLayerId;
  layerLabel: string;
  sourceType: CrystalSourceType;
  projectId?: string;
  note?: string;
}

export interface MemberDossier {
  memberId: string;
  initialProfile: {
    joinedDate: string;
    background: string;
    entryStrengths: string[];
    initialModeSummary: string;
  };
  currentRank: string;
  targetRank: string;
  targetPromotionWindow: string;
  specialtyDirection: string;
  capabilityGaps: CapabilityGapItem[];
  mentorName: string;
  mentorRole: string;
  mentoringCadence: string;
  studyPlan: DossierStudyItem[];
  practicalPlan: DossierPracticalItem[];
  achievements: DossierAchievementItem[];
  evaluations: DossierEvaluationItem[];
  crystalRecords: CrystalAcquisitionRecord[];
}

export type OkrLevel = 'center' | 'department' | 'personal';

export interface OkrKeyResult {
  id: string;
  title: string;
  done: boolean;
}

export interface OkrKpiMetric {
  id: string;
  name: string;
  unit: string;
  annualTarget: number;
  annualActual: number;
  monthlyTargets: number[];
  monthlyActuals: number[];
}

export interface OkrCanvasNode {
  id: string;
  level: OkrLevel;
  parentId?: string;
  periodYear: number;
  department?: FdeGroup | 'FDE 中心';
  ownerMemberId?: string;
  title: string;
  status: GoalStatus;
  progressPct: number;
  keyResults: OkrKeyResult[];
  kpis: OkrKpiMetric[];
  linkedRequirementIds: string[];
  position: { x: number; y: number };
}

export interface MemberProbationPlan {
  memberId: string;
  enabled: boolean;
  startDate: string;
  endDate: string;
  stageLabel: string;
  targetRank: string;
  mentorMemberId: string;
  assessmentGate: string;
}

export type RequirementStatus = 'new' | 'triaging' | 'planned' | 'deferred';

export type RequirementSourceChannel =
  | '业务 BP 访谈'
  | '企微群聊'
  | '项目现场'
  | '管理层交办'
  | '线上反馈';

export interface RawRequirement {
  id: string;
  code: string;
  title: string;
  rawDescription: string;
  requesterName: string;
  requesterDept: string;
  sourceChannel: RequirementSourceChannel;
  ownerMemberId: string;
  projectId?: string;
  priority: TaskPriority;
  status: RequirementStatus;
  receivedDate: string;
  expectedDueDate?: string;
  plannedGoalIds: string[];
  plannedTaskIds?: string[];
  notes?: string;
}

export type UserRole = 'admin' | 'lead' | 'member' | 'bp_viewer';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  memberId?: string;
  department: string;
  workspaceName: string;
  wecomBound?: boolean;
  phone?: string;
  title?: string;
  bio?: string;
  avatarColor?: string;
}

export type AiReportStyle = 'concise' | 'detailed' | 'executive';

export interface UserSettings {
  defaultView: WorkbenchView;
  defaultPerspective: PerspectiveMode;
  autoLiveStreaming: boolean;
  compactDensity: boolean;
  dailyReportReminderTime: string;
  overloadThresholdPct: number;
  aiReportStyle: AiReportStyle;
  notifyWecom: boolean;
  notifyInApp: boolean;
  notifyEmailDigest: boolean;
  soundAlertOnSla: boolean;
  wecomWebhookAlias: string;
  mcpPersonalToken: string;
  mcpAutoApproveRead: boolean;
  apiBaseUrl?: string;
  defaultRepoUrl?: string;
}

export type NotificationCategory =
  | 'requirement'
  | 'task'
  | 'goal'
  | 'dispatch'
  | 'sla'
  | 'knowledge'
  | 'performance'
  | 'issue'
  | 'system';

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  category: NotificationCategory;
  timestamp: string;
  read: boolean;
  targetView: WorkbenchView;
  targetEntity?: SelectedEntity;
}

export type IssueKind = 'optimization' | 'repo_change';

export type IssueStatus = 'open' | 'reviewing' | 'pr_submitted' | 'merged' | 'closed';

export type IssueRepoSyncStatus = 'local_draft' | 'pushed_branch' | 'pr_opened' | 'merged';

export interface IssueComment {
  id: string;
  authorName: string;
  createdAt: string;
  body: string;
}

export interface ProjectIssue {
  id: string;
  code: string;
  kind: IssueKind;
  title: string;
  description: string;
  targetModule: string;
  targetFilePath?: string;
  repoUrl: string;
  targetBranch: string;
  featureBranch: string;
  proposedChange?: string;
  mockCommitSha?: string;
  mockPrNumber?: number;
  commitSha?: string;
  prNumber?: number;
  repoSyncStatus: IssueRepoSyncStatus;
  status: IssueStatus;
  priority: TaskPriority;
  authorName: string;
  authorMemberId?: string;
  createdAt: string;
  updatedAt: string;
  comments: IssueComment[];
}

export type PerformanceEvaluatorRole = 'self' | 'manager' | 'business';

export type PerformanceReviewStatus =
  | 'draft'
  | 'in_review'
  | 'calibrated'
  | 'finalized';

export interface PerformanceDimensionScores {
  values: number;
  goalAttainment: number;
  contribution: number;
  bonus: number;
}

export interface PerformancePartyReview {
  submitted: boolean;
  evaluatorName: string;
  updatedAt?: string;
  scores: PerformanceDimensionScores;
  comment: string;
}

export interface MonthlyPerformanceRecord {
  id: string;
  month: string;
  memberId: string;
  status: PerformanceReviewStatus;
  self: PerformancePartyReview;
  manager: PerformancePartyReview;
  business: PerformancePartyReview;
  calibrationNote?: string;
}

export interface GlobalContextMenuQuickOption {
  id: string;
  label: string;
  active?: boolean;
  tone?: 'default' | 'amber' | 'blue';
  onSelect: () => void;
}

export interface GlobalContextMenuQuickGroup {
  label?: string;
  columns?: 3 | 4;
  options: GlobalContextMenuQuickOption[];
}

export interface GlobalContextMenuAction {
  id: string;
  label: string;
  tone?: 'default' | 'primary' | 'danger';
  dividerBefore?: boolean;
  onSelect: () => void;
}

export interface GlobalContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  subtitle?: string;
  title: string;
  quickGroups?: GlobalContextMenuQuickGroup[];
  actions: GlobalContextMenuAction[];
}

export type OpenGlobalContextMenuFn = (
  e: React.MouseEvent,
  payload: Omit<GlobalContextMenuState, 'visible' | 'x' | 'y'>,
) => void;

