import React, { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  Compass,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Terminal,
  User,
  X,
} from 'lucide-react';
import {
  AiReportStyle,
  AuthUser,
  FdeMember,
  PerspectiveMode,
  UserSettings,
  WorkMode,
  WorkbenchView,
} from '../types/fde';
import { DEFAULT_USER_SETTINGS } from '../config/workspaceConfig';
import { maskChinaMobile } from '../utils/phone';
import { ActiveSessionRecord, apiClient } from '../utils/apiClient';

export interface SaveProfilePatch {
  name: string;
  email: string;
  department: string;
  workspaceName: string;
  wecomBound: boolean;
  phone?: string;
  title?: string;
  bio?: string;
  avatarColor?: string;
  memberMode?: WorkMode;
  memberCapacityHours?: number;
}

interface PersonalSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AuthUser;
  linkedMember?: FdeMember;
  settings: UserSettings;
  onSaveProfile: (patch: SaveProfilePatch) => void;
  onSaveSettings: (next: UserSettings) => void;
  onTriggerTestNotification?: () => void;
  onLocateSelfInCockpit?: () => void;
  onNotify: (text: string) => void;
}

type SettingsTab = 'profile' | 'workspace' | 'notifications' | 'mcp' | 'security';

const AVATAR_SWATCHES = [
  { hex: '#0f172a', label: '深岩黑' },
  { hex: '#1d4ed8', label: '钴蓝' },
  { hex: '#4338ca', label: '靛紫' },
  { hex: '#047857', label: '翡翠绿' },
  { hex: '#b45309', label: '琥珀金' },
  { hex: '#0e7490', label: '青瓷蓝' },
];

export function PersonalSettingsModal({
  isOpen,
  onClose,
  currentUser,
  linkedMember,
  settings,
  onSaveProfile,
  onSaveSettings,
  onTriggerTestNotification,
  onLocateSelfInCockpit,
  onNotify,
}: PersonalSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');

  // Profile fields
  const [name, setName] = useState(currentUser.name);
  const [email, setEmail] = useState(currentUser.email);
  const [phone, setPhone] = useState('');
  const [title, setTitle] = useState(currentUser.title ?? currentUser.roleLabel);
  const [department, setDepartment] = useState(currentUser.department);
  const [workspaceName, setWorkspaceName] = useState(currentUser.workspaceName);
  const [bio, setBio] = useState(currentUser.bio ?? '');
  const [avatarColor, setAvatarColor] = useState(currentUser.avatarColor ?? '#0f172a');
  const [wecomBound, setWecomBound] = useState(Boolean(currentUser.wecomBound));
  const [memberMode, setMemberMode] = useState<WorkMode>(
    linkedMember?.mode ?? '现场驻场',
  );
  const [capacityHours, setCapacityHours] = useState<number>(
    linkedMember?.capacityHours ?? 40,
  );

  // Preferences fields
  const [prefState, setPrefState] = useState<UserSettings>({
    ...DEFAULT_USER_SETTINGS,
    ...settings,
  });

  // MCP & Security local state
  const [showToken, setShowToken] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'token' | 'mcp' | null>(null);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sessions, setSessions] = useState<ActiveSessionRecord[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setName(currentUser.name);
    setEmail(currentUser.email);
    setPhone('');
    setTitle(currentUser.title ?? currentUser.roleLabel);
    setDepartment(currentUser.department);
    setWorkspaceName(currentUser.workspaceName);
    setBio(currentUser.bio ?? '');
    setAvatarColor(currentUser.avatarColor ?? '#0f172a');
    setWecomBound(Boolean(currentUser.wecomBound));
    setMemberMode(linkedMember?.mode ?? '现场驻场');
    setCapacityHours(linkedMember?.capacityHours ?? 40);
    setPrefState({ ...DEFAULT_USER_SETTINGS, ...settings });
    void apiClient
      .listSessions()
      .then((res) => setSessions(res.sessions))
      .catch(() => {});
  }, [isOpen, currentUser, linkedMember, settings]);

  if (!isOpen) return null;

  const handleSaveAll = () => {
    onSaveProfile({
      name: name.trim() || currentUser.name,
      email: email.trim() || currentUser.email,
      department: department.trim() || currentUser.department,
      workspaceName: workspaceName.trim() || currentUser.workspaceName,
      wecomBound,
      phone: phone.trim() || undefined,
      title: title.trim(),
      bio: bio.trim(),
      avatarColor,
      memberMode: linkedMember ? memberMode : undefined,
      memberCapacityHours: linkedMember ? capacityHours : undefined,
    });
    onSaveSettings(prefState);
    onClose();
  };

  const handleRotateMcpToken = async () => {
    try {
      const res = await apiClient.rotateMcpToken();
      setPrefState(res.settings);
      onSaveSettings(res.settings);
      onNotify('已重新签发并保存个人 MCP Token');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Token 重置失败');
    }
  };

  const handleCopyText = (text: string, key: 'token' | 'mcp', message: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1800);
    onNotify(message);
  };

  const runtimeOrigin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const resolvedApiBaseUrl = (prefState.apiBaseUrl?.trim() || runtimeOrigin).replace(/\/+$/, '');
  const resolvedDefaultRepoUrl =
    prefState.defaultRepoUrl?.trim() || 'https://github.com/huasheng718/FDE-ds.git';

  const mcpSnippetJson = JSON.stringify(
    {
      mcpServers: {
        'fde-ops-workbench': {
          command: 'npx',
          args: ['-y', '@fde-ops/mcp-server@latest'],
          env: {
            FDE_API_ENDPOINT: resolvedApiBaseUrl,
            FDE_API_TOKEN: prefState.mcpPersonalToken,
            FDE_USER_EMAIL: email || currentUser.email,
            FDE_AUTO_APPROVE_READ: String(prefState.mcpAutoApproveRead),
          },
        },
      },
    },
    null,
    2,
  );

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword.trim() || newPassword.trim().length < 6) {
      onNotify('请输入当前密码，且新密码长度不少于 6 位');
      return;
    }
    if (newPassword !== confirmPassword) {
      onNotify('两次输入的新密码不一致');
      return;
    }
    try {
      await apiClient.changePassword({
        oldPassword,
        newPassword,
      });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onNotify('登录密码已更新');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '密码更新失败');
    }
  };

  const handleExportSettingsJson = () => {
    const bundle = {
      profile: {
        name,
        email,
        phone: maskChinaMobile(currentUser.phone ?? ''),
        title,
        department,
        workspaceName,
        avatarColor,
        wecomBound,
      },
      settings: prefState,
    };
    const json = JSON.stringify(bundle, null, 2);
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(json);
    }
    onNotify('已复制个人配置 JSON 快照到剪贴板');
  };

  const maskedToken = prefState.mcpPersonalToken
    ? `${prefState.mcpPersonalToken.slice(0, 12)}••••••••${prefState.mcpPersonalToken.slice(-4)}`
    : '未签发';

  const navTabs: Array<{
    id: SettingsTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'profile', label: '个人档案', icon: User },
    { id: 'workspace', label: '工作台', icon: Sliders },
    { id: 'notifications', label: '通知', icon: Bell },
    { id: 'mcp', label: 'MCP 协同', icon: Terminal },
    { id: 'security', label: '安全与数据', icon: Lock },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="personal-settings-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-background-primary-default border border-border-button-default rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
        data-testid="personal-settings-modal"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-border-button-default flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-8 h-8 rounded-lg text-text-white text-sm font-bold flex items-center justify-center shrink-0"
              style={{ backgroundColor: avatarColor }}
            >
              {(name || currentUser.name).slice(0, 1)}
            </span>
            <h3 id="personal-settings-title" className="text-base font-semibold text-text-primary">
              个人设置
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭个人设置"
            className="p-1.5 text-text-tertiary hover:text-text-secondary rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Left Rail + Content */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row">
          {/* Side Navigation */}
          <nav
            aria-label="个人设置分类"
            className="sm:w-48 shrink-0 border-b sm:border-b-0 sm:border-r border-border-button-default bg-background-secondary-default/70 p-2.5 flex sm:flex-col gap-1 overflow-x-auto"
          >
            {navTabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-settings-tab={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer text-left ${
                    active
                      ? 'bg-accent-600 text-text-white'
                      : 'text-text-secondary hover:text-text-primary hover:bg-background-tertiary-default'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Content Panel */}
          <div className="flex-1 p-5 overflow-y-auto text-xs space-y-4">
            {activeTab === 'profile' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-separator-border">
                  <div className="font-semibold text-text-primary">头像配色</div>
                  <div className="flex items-center gap-2">
                    {AVATAR_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        aria-label={`选择头像色 ${sw.label}`}
                        onClick={() => setAvatarColor(sw.hex)}
                        className={`w-6 h-6 rounded-md cursor-pointer transition-transform ${
                          avatarColor === sw.hex
                            ? 'ring-2 ring-offset-2 ring-border-focus-ring scale-110'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-medium text-text-secondary">姓名 *</span>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-2 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-medium text-text-secondary">邮箱 *</span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3 py-2 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-medium text-text-secondary">头衔</span>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-3 py-2 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-medium text-text-secondary">
                      手机
                      <span className="ml-2 font-normal text-text-tertiary">
                        当前 {currentUser.phone ? maskChinaMobile(currentUser.phone) : '未登记'}
                      </span>
                    </span>
                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={
                        currentUser.phone
                          ? '输入新手机号，留空则不变'
                          : '输入 11 位手机号'
                      }
                      className="w-full px-3 py-2 font-mono-tabular bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                    />
                    <span className="block text-[11px] text-text-tertiary">
                      手机号已脱敏展示，修改时请输入完整手机号
                    </span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-medium text-text-secondary">部门</span>
                    <input
                      type="text"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full px-3 py-2 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-medium text-text-secondary">工作空间</span>
                    <input
                      type="text"
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      className="w-full px-3 py-2 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="font-medium text-text-secondary">专注方向</span>
                  <textarea
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full px-3 py-2 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                  />
                </label>

                {linkedMember && (
                  <div className="p-3.5 bg-background-secondary-default border border-border-button-default rounded-lg space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-text-primary">驾驶舱工位</div>
                      {onLocateSelfInCockpit && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onLocateSelfInCockpit();
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-600 hover:underline cursor-pointer"
                        >
                          <Compass className="w-3 h-3" />
                          <span>定位工位</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block space-y-1">
                        <span className="font-medium text-text-secondary">工作模式</span>
                        <select
                          value={memberMode}
                          onChange={(e) => setMemberMode(e.target.value as WorkMode)}
                          className="w-full px-2.5 py-2 bg-background-primary-default border border-border-button-hover rounded-lg cursor-pointer"
                        >
                          <option value="现场驻场">现场驻场</option>
                          <option value="远程联调">远程联调</option>
                          <option value="机动支持">机动支持</option>
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="font-medium text-text-secondary">周工时上限 (h)</span>
                        <input
                          type="number"
                          min={20}
                          max={60}
                          value={capacityHours}
                          onChange={(e) =>
                            setCapacityHours(
                              Math.max(20, Math.min(60, Number(e.target.value) || 40)),
                            )
                          }
                          className="w-full px-2.5 py-2 font-mono-tabular bg-background-primary-default border border-border-button-hover rounded-lg"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'workspace' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-medium text-text-secondary">默认首页</span>
                    <select
                      value={prefState.defaultView}
                      onChange={(e) =>
                        setPrefState((p) => ({
                          ...p,
                          defaultView: e.target.value as WorkbenchView,
                        }))
                      }
                      className="w-full px-2.5 py-2 bg-background-secondary-default border border-border-button-default rounded-lg cursor-pointer"
                    >
                      <option value="cockpit">驾驶舱</option>
                      <option value="requirements">需求</option>
                      <option value="tasks">任务</option>
                      <option value="goals">目标</option>
                      <option value="reports">日报</option>
                      <option value="meetings">会议</option>
                      <option value="projects">项目</option>
                      <option value="knowledge">知识</option>
                      <option value="members">成员</option>
                      <option value="performance">绩效</option>
                      <option value="issue">Issue</option>
                      <option value="help">帮助</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium text-text-secondary">默认视角</span>
                    <select
                      value={prefState.defaultPerspective}
                      onChange={(e) =>
                        setPrefState((p) => ({
                          ...p,
                          defaultPerspective: e.target.value as PerspectiveMode,
                        }))
                      }
                      className="w-full px-2.5 py-2 bg-background-secondary-default border border-border-button-default rounded-lg cursor-pointer"
                    >
                      <option value="isometric">2.5D 等距全景</option>
                      <option value="projects">项目视角</option>
                      <option value="workload">负荷视角</option>
                      <option value="blueprint">风险与知识</option>
                    </select>
                  </label>
                </div>

                <div className="p-3.5 border border-border-button-default rounded-lg space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-text-primary">过载阈值</span>
                    <span className="font-mono-tabular font-bold text-accent-700">
                      {prefState.overloadThresholdPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={80}
                    max={130}
                    step={5}
                    value={prefState.overloadThresholdPct}
                    onChange={(e) =>
                      setPrefState((p) => ({
                        ...p,
                        overloadThresholdPct: Number(e.target.value) || 100,
                      }))
                    }
                    className="w-full accent-accent-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono-tabular text-text-tertiary">
                    <span>80%</span>
                    <span>100%</span>
                    <span>130%</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="block font-medium text-text-secondary">日报摘要</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'concise', label: '精简要点' },
                        { id: 'detailed', label: '结构化' },
                        { id: 'executive', label: '管理层汇报' },
                      ] as Array<{ id: AiReportStyle; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setPrefState((p) => ({ ...p, aiReportStyle: opt.id }))
                        }
                        className={`px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                          prefState.aiReportStyle === opt.id
                            ? 'bg-accent-600 text-text-white border-accent-600'
                            : 'bg-background-primary-default text-text-secondary border-border-button-default hover:bg-background-secondary-default'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 border border-border-button-default rounded-lg space-y-2.5">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-text-secondary">紧凑布局</span>
                    <input
                      type="checkbox"
                      checked={prefState.compactDensity}
                      onChange={(e) =>
                        setPrefState((p) => ({ ...p, compactDensity: e.target.checked }))
                      }
                      className="rounded border-border-button-hover text-accent-600"
                    />
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-medium text-text-secondary">日报提醒</span>
                    <input
                      type="time"
                      value={prefState.dailyReportReminderTime}
                      onChange={(e) =>
                        setPrefState((p) => ({
                          ...p,
                          dailyReportReminderTime: e.target.value,
                        }))
                      }
                      className="w-full px-2.5 py-2 font-mono-tabular bg-background-secondary-default border border-border-button-default rounded-lg"
                    />
                  </label>
                  <div className="flex items-end">
                    <button
                      type="button"
                      data-testid="send-test-notification-btn"
                      onClick={() => {
                        onTriggerTestNotification?.();
                      }}
                      className="w-full px-3 py-2 text-xs font-medium text-text-primary bg-background-secondary-default hover:bg-background-tertiary-default border border-border-button-hover rounded-lg cursor-pointer"
                    >
                      发送测试提醒
                    </button>
                  </div>
                </div>

                <div className="p-3.5 border border-border-button-default rounded-lg space-y-3">
                  <div className="font-semibold text-text-primary">通知渠道</div>
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-text-secondary">站内通知</span>
                    <input
                      type="checkbox"
                      checked={prefState.notifyInApp}
                      onChange={(e) =>
                        setPrefState((p) => ({ ...p, notifyInApp: e.target.checked }))
                      }
                      className="rounded border-border-button-hover text-accent-600"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-text-secondary">企业微信推送</span>
                    <input
                      type="checkbox"
                      checked={prefState.notifyWecom}
                      onChange={(e) =>
                        setPrefState((p) => ({ ...p, notifyWecom: e.target.checked }))
                      }
                      className="rounded border-border-button-hover text-accent-600"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-text-secondary">每日汇总邮件 (19:30)</span>
                    <input
                      type="checkbox"
                      checked={prefState.notifyEmailDigest}
                      onChange={(e) =>
                        setPrefState((p) => ({
                          ...p,
                          notifyEmailDigest: e.target.checked,
                        }))
                      }
                      className="rounded border-border-button-hover text-accent-600"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-text-secondary">SLA 风险提醒</span>
                    <input
                      type="checkbox"
                      checked={prefState.soundAlertOnSla}
                      onChange={(e) =>
                        setPrefState((p) => ({
                          ...p,
                          soundAlertOnSla: e.target.checked,
                        }))
                      }
                      className="rounded border-border-button-hover text-accent-600"
                    />
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'mcp' && (
              <div className="space-y-4">
                <div className="p-3.5 bg-background-secondary-default border border-border-button-default rounded-lg space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-text-primary inline-flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-accent-600" />
                      <span>MCP Token</span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-text-tertiary">
                      {currentUser.roleLabel}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <code className="flex-1 min-w-[200px] px-2.5 py-1.5 bg-background-primary-default border border-border-button-default rounded-md font-mono text-[11px] text-text-primary truncate">
                      {showToken ? prefState.mcpPersonalToken : maskedToken}
                    </code>
                    <button
                      type="button"
                      onClick={() => setShowToken((v) => !v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-background-primary-default border border-border-button-hover hover:bg-background-tertiary-default rounded-md text-[11px] cursor-pointer"
                    >
                      {showToken ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      <span>{showToken ? '隐藏' : '明文'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          prefState.mcpPersonalToken,
                          'token',
                          '已复制 MCP Token',
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-background-primary-default border border-border-button-hover hover:bg-background-tertiary-default rounded-md text-[11px] cursor-pointer"
                    >
                      {copiedKey === 'token' ? (
                        <Check className="w-3 h-3 text-state-success-text" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>复制</span>
                    </button>
                    <button
                      type="button"
                      data-testid="rotate-mcp-token-btn"
                      onClick={handleRotateMcpToken}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-accent-600 text-text-white hover:bg-accent-700 rounded-md text-[11px] cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>重置</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 pt-1">
                    <label className="block space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-text-secondary">服务访问地址</span>
                        {runtimeOrigin && (
                          <button
                            type="button"
                            onClick={() =>
                              setPrefState((p) => ({
                                ...p,
                                apiBaseUrl: runtimeOrigin,
                              }))
                            }
                            className="text-[11px] font-medium text-accent-600 hover:underline cursor-pointer"
                          >
                            填入当前地址
                          </button>
                        )}
                      </div>
                      <input
                        type="url"
                        value={prefState.apiBaseUrl ?? ''}
                        onChange={(e) =>
                          setPrefState((p) => ({
                            ...p,
                            apiBaseUrl: e.target.value,
                          }))
                        }
                        placeholder={runtimeOrigin || 'https://your-workspace-domain'}
                        className="w-full px-2.5 py-1.5 font-mono text-[11px] bg-background-primary-default border border-border-button-default rounded-md focus:outline-none focus:border-accent-600"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="font-medium text-text-secondary">默认代码仓地址</span>
                      <input
                        type="text"
                        value={prefState.defaultRepoUrl ?? resolvedDefaultRepoUrl}
                        onChange={(e) =>
                          setPrefState((p) => ({
                            ...p,
                            defaultRepoUrl: e.target.value,
                          }))
                        }
                        placeholder="https://github.com/huasheng718/FDE-ds.git"
                        className="w-full px-2.5 py-1.5 font-mono text-[11px] bg-background-primary-default border border-border-button-default rounded-md focus:outline-none focus:border-accent-600"
                      />
                    </label>
                  </div>

                  <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
                    <span className="text-text-secondary">只读 MCP 工具免确认</span>
                    <input
                      type="checkbox"
                      checked={prefState.mcpAutoApproveRead}
                      onChange={(e) =>
                        setPrefState((p) => ({
                          ...p,
                          mcpAutoApproveRead: e.target.checked,
                        }))
                      }
                      className="rounded border-border-button-hover text-accent-600"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-text-primary">.cursor/mcp.json</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          mcpSnippetJson,
                          'mcp',
                          '已复制 MCP 配置',
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-600 hover:underline cursor-pointer"
                    >
                      {copiedKey === 'mcp' ? (
                        <Check className="w-3 h-3 text-state-success-text" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedKey === 'mcp' ? '已复制' : '复制'}</span>
                    </button>
                  </div>
                  <pre className="p-3 rounded-lg bg-accent-950 text-accent-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                    {mcpSnippetJson}
                  </pre>
                </div>
              </div>
            )}

            {activeTab === 'security' && (
              <div className="space-y-4">
                <div className="p-3.5 bg-background-secondary-default border border-border-button-default rounded-lg space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-accent-600 shrink-0" />
                      <span className="font-semibold text-text-primary">企业微信</span>
                      <span
                        className={`text-[11px] font-medium ${
                          wecomBound ? 'text-state-success-text' : 'text-text-tertiary'
                        }`}
                      >
                        {wecomBound ? '已绑定' : '未绑定'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setWecomBound((v) => !v)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer shrink-0 ${
                        wecomBound
                          ? 'text-text-secondary bg-background-primary-default border-border-button-hover hover:bg-background-tertiary-default'
                          : 'text-text-white bg-accent-600 border-accent-600 hover:bg-accent-700'
                      }`}
                    >
                      {wecomBound ? '解绑' : '绑定'}
                    </button>
                  </div>

                  {wecomBound && (
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-text-secondary">路由别名</span>
                      <input
                        type="text"
                        value={prefState.wecomWebhookAlias}
                        onChange={(e) =>
                          setPrefState((p) => ({
                            ...p,
                            wecomWebhookAlias: e.target.value,
                          }))
                        }
                        className="w-full px-2.5 py-1.5 bg-background-primary-default border border-border-button-default rounded-md font-mono text-[11px]"
                      />
                    </label>
                  )}
                </div>

                <form
                  onSubmit={handleChangePassword}
                  className="p-3.5 border border-border-button-default rounded-lg space-y-3"
                >
                  <div className="font-semibold text-text-primary">修改密码</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="password"
                      value={oldPassword}
                      onChange={(e) => setOldPassword(e.target.value)}
                      placeholder="当前密码"
                      className="px-2.5 py-2 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                    />
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="新密码（至少 6 位）"
                      className="px-2.5 py-2 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                    />
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="确认新密码"
                      className="px-2.5 py-2 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 text-xs font-medium text-text-primary bg-background-tertiary-default hover:bg-background-secondary-hover rounded-lg cursor-pointer"
                  >
                    更新密码
                  </button>
                </form>

                {/* Active Sessions */}
                <div className="p-3.5 border border-border-button-default rounded-lg space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-text-primary">
                      活跃登录会话 ({sessions.length})
                    </span>
                    {sessions.length > 1 && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await apiClient.revokeOtherSessions();
                            setSessions(res.sessions);
                            onNotify('已注销除当前设备外的所有其他登录会话');
                          } catch (err) {
                            onNotify(err instanceof Error ? err.message : '操作失败');
                          }
                        }}
                        className="text-[11px] font-medium text-text-error-primary hover:underline cursor-pointer"
                      >
                        踢出其他设备
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-separator-border">
                    {sessions.map((s) => (
                      <div
                        key={s.id}
                        className="py-2 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div>
                          <div className="font-medium text-text-primary">{s.deviceLabel}</div>
                          <div className="text-text-tertiary font-mono-tabular">
                            {s.current ? '当前在线' : `最近活跃 ${s.lastActiveAt.slice(0, 16).replace('T', ' ')}`}
                          </div>
                        </div>
                        {!s.current && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await apiClient.revokeSession(s.id);
                                setSessions(res.sessions);
                                onNotify('已下线该设备会话');
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : '操作失败');
                              }
                            }}
                            className="px-2 py-1 text-text-secondary hover:text-text-error-primary border border-border-button-default rounded cursor-pointer"
                          >
                            下线
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Config Export & Reset */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleExportSettingsJson}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-secondary bg-background-primary-default border border-border-button-hover hover:bg-background-secondary-default rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>导出配置</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrefState(DEFAULT_USER_SETTINGS);
                      onNotify('已恢复默认偏好');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-secondary hover:text-text-primary bg-background-secondary-default border border-border-button-default rounded-lg cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>恢复默认</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-border-button-default flex items-center justify-end gap-2 bg-background-primary-default shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-text-secondary bg-background-primary-default border border-border-button-hover hover:bg-background-secondary-default rounded-lg cursor-pointer"
          >
            取消
          </button>
          <button
            type="button"
            data-testid="save-personal-settings-btn"
            onClick={handleSaveAll}
            className="px-4 py-2 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer"
          >
            保存设置
          </button>
        </div>
      </div>
    </div>
  );
}
