import type { PerspectiveMode, SelectedEntity, TaskPriority, WorkbenchView } from './fde';

export type UserRole = 'admin' | 'lead' | 'member' | 'bp_viewer';

export type AccountStatus = 'active' | 'pending' | 'rejected' | 'disabled';

export type AdminAccountStatus = AccountStatus | 'invited';

export interface AdminAccountItem {
  id: string;
  kind: 'user' | 'invite';
  name: string;
  phone?: string;
  email?: string;
  role: UserRole;
  roleLabel: string;
  department: string;
  memberId?: string;
  status: AdminAccountStatus;
  createdAt: string;
}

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
  accountStatus?: AccountStatus;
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

