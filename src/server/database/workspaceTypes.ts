import type {
  AiAgentWorker,
  AppNotification,
  AuthUser,
  DailyReportEntry,
  DispatchRecord,
  FdeMember,
  FdeProject,
  FdeTask,
  KnowledgeTowerLayer,
  MemberDossier,
  MemberProbationPlan,
  MonthlyPerformanceRecord,
  OkrCanvasNode,
  ProjectIssue,
  RawRequirement,
  UserSettings,
  VacantBpSlot,
  WorkGoal,
  MeetingRecord,
} from '../../types/fde';

export interface WorkspaceCollections {
  projects: FdeProject[];
  members: FdeMember[];
  aiAgents: AiAgentWorker[];
  tasks: FdeTask[];
  dailyReports: DailyReportEntry[];
  vacantBpSlots: VacantBpSlot[];
  knowledgeLayers: KnowledgeTowerLayer[];
  dispatchLogs: DispatchRecord[];
  workGoals: WorkGoal[];
  okrNodes: OkrCanvasNode[];
  probationPlans: MemberProbationPlan[];
  requirements: RawRequirement[];
  issues: ProjectIssue[];
  performanceRecords: MonthlyPerformanceRecord[];
  memberDossiers: MemberDossier[];
  notifications: AppNotification[];
  meetings: MeetingRecord[];
}

export const WORKSPACE_COLLECTION_KEYS = [
  'projects',
  'members',
  'aiAgents',
  'tasks',
  'dailyReports',
  'vacantBpSlots',
  'knowledgeLayers',
  'dispatchLogs',
  'workGoals',
  'okrNodes',
  'probationPlans',
  'requirements',
  'issues',
  'performanceRecords',
  'memberDossiers',
  'notifications',
  'meetings',
] as const;

export type WorkspaceCollectionKey = (typeof WORKSPACE_COLLECTION_KEYS)[number];

