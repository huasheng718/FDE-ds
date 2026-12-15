import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  Clock,
  Loader2,
  Mail,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import type { AdminAccountItem, AdminAccountStatus } from '../types/fde';
import type { AccountReviewAction } from '../utils/apiClient';
import { apiClient } from '../utils/apiClient';

export interface MemberOption {
  id: string;
  name: string;
  teamGroup?: string;
}

interface AccountApprovalPanelProps {
  canManage: boolean;
  currentUserId?: string;
  memberOptions?: MemberOption[];
}

const STATUS_META: Record<
  AdminAccountStatus,
  { label: string; badge: string; dot: string }
> = {
  pending: {
    label: '待审批',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
  },
  active: {
    label: '已启用',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  rejected: {
    label: '已拒绝',
    badge: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-500',
  },
  disabled: {
    label: '已停用',
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
  },
  invited: {
    label: '已预登记',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-500',
  },
};

const STATUS_ORDER: Record<AdminAccountStatus, number> = {
  pending: 0,
  invited: 1,
  active: 2,
  disabled: 3,
  rejected: 4,
};

const ACTION_LABEL: Record<AccountReviewAction, string> = {
  approve: '批准',
  reject: '拒绝',
  disable: '停用',
  restore: '恢复',
};

const ACTION_DONE: Record<AccountReviewAction, string> = {
  approve: '已批准',
  reject: '已拒绝',
  disable: '已停用',
  restore: '已恢复',
};

function formatDate(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AccountApprovalPanel({
  canManage,
  currentUserId,
  memberOptions = [],
}: AccountApprovalPanelProps) {
  const [accounts, setAccounts] = useState<AdminAccountItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // 管理员预登记邮箱表单
  const [preEmail, setPreEmail] = useState('');
  const [preName, setPreName] = useState('');
  const [preMemberId, setPreMemberId] = useState('');
  const [preRole, setPreRole] = useState<'member' | 'bp_viewer'>('member');
  const [preDepartment, setPreDepartment] = useState('');
  const [preSubmitting, setPreSubmitting] = useState(false);
  const [preError, setPreError] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listAdminAccounts();
      setAccounts(Array.isArray(res.accounts) ? res.accounts : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载账号列表失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!canManage) return;
    void loadAccounts();
  }, [canManage, loadAccounts]);

  const sortedAccounts = useMemo(
    () =>
      [...accounts].sort((a, b) => {
        const diff = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
        if (diff !== 0) return diff;
        return (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
      }),
    [accounts],
  );

  const pendingCount = useMemo(
    () => accounts.filter((a) => a.status === 'pending').length,
    [accounts],
  );

  const memberNameMap = useMemo(
    () => new Map(memberOptions.map((m) => [m.id, m.name])),
    [memberOptions],
  );

  const handleMemberSelect = (memberId: string) => {
    setPreMemberId(memberId);
    const member = memberOptions.find((m) => m.id === memberId);
    if (member && !preName.trim()) {
      setPreName(member.name);
    }
  };

  const handlePreRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preSubmitting) return;
    const email = preEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      setPreError('请输入有效的企业邮箱');
      return;
    }
    setPreSubmitting(true);
    setPreError(null);
    setError(null);
    setNotice(null);
    try {
      const res = await apiClient.preRegisterAccount({
        email,
        name: preName.trim() || undefined,
        memberId: preMemberId || undefined,
        role: preRole,
        department: preDepartment.trim() || undefined,
      });
      if (Array.isArray(res.accounts)) {
        setAccounts(res.accounts);
      } else {
        await loadAccounts();
      }
      setNotice(`已预登记 ${email}，本人注册后将自动激活`);
      setPreEmail('');
      setPreName('');
      setPreMemberId('');
      setPreRole('member');
      setPreDepartment('');
    } catch (err) {
      setPreError(err instanceof Error ? err.message : '预登记失败');
    } finally {
      setPreSubmitting(false);
    }
  };

  const handleAction = async (
    account: AdminAccountItem,
    action: AccountReviewAction,
  ) => {
    if (busyId) return;
    setBusyId(account.id);
    setError(null);
    setNotice(null);
    try {
      const res = await apiClient.reviewAccount(account.id, action);
      if (Array.isArray(res.accounts)) {
        setAccounts(res.accounts);
      } else {
        await loadAccounts();
      }
      setNotice(`${ACTION_DONE[action]} ${account.name}（${account.email}）的账号`);
    } catch (err) {
      setError(err instanceof Error ? err.message : `${ACTION_LABEL[action]}失败`);
    } finally {
      setBusyId(null);
    }
  };

  if (!canManage) return null;

  return (
    <section
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      data-testid="account-approval-panel"
      aria-label="账号与审批"
    >
      <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-600" />
          <h3 className="text-xs font-semibold text-slate-900">账号与审批</h3>
          {pendingCount > 0 ? (
            <span
              data-testid="account-pending-count"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded border bg-amber-50 text-amber-700 border-amber-200"
            >
              <Clock className="w-3 h-3" />
              <span>待审批 {pendingCount}</span>
            </span>
          ) : (
            <span className="text-[11px] text-slate-400">暂无待审批申请</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono-tabular text-slate-500">
            共 {accounts.length} 个账号
          </span>
          <button
            type="button"
            data-testid="account-refresh-btn"
            onClick={() => void loadAccounts()}
            disabled={loading}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>刷新</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="mx-4 mt-3 px-3 py-2 text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="mx-4 mt-3 px-3 py-2 text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-2"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadAccounts()}
            className="text-[11px] font-medium underline cursor-pointer shrink-0"
          >
            重试
          </button>
        </div>
      )}

      <form
        onSubmit={handlePreRegister}
        data-testid="account-preregister-form"
        className="px-4 py-3 border-b border-slate-100 bg-slate-50/60 space-y-2.5"
      >
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <UserPlus className="w-3.5 h-3.5 text-blue-600" />
          <span className="font-semibold text-slate-800">预登记邮箱</span>
          <span className="text-[11px] text-slate-500">
            预登记后，本人用该邮箱注册即可自动激活账号，无需再审批
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
          <div>
            <label
              htmlFor="account-pre-email"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              企业邮箱 <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                id="account-pre-email"
                type="email"
                required
                value={preEmail}
                onChange={(e) => setPreEmail(e.target.value)}
                placeholder="name@company.com"
                data-testid="account-preregister-email"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="account-pre-name"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              姓名 / 备注（选填）
            </label>
            <input
              id="account-pre-name"
              type="text"
              value={preName}
              onChange={(e) => setPreName(e.target.value)}
              placeholder="用于账号显示"
              data-testid="account-preregister-name"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>
          <div>
            <label
              htmlFor="account-pre-member"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              绑定成员档案（选填）
            </label>
            <select
              id="account-pre-member"
              value={preMemberId}
              onChange={(e) => handleMemberSelect(e.target.value)}
              data-testid="account-preregister-member"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              <option value="">不绑定成员档案</option>
              {memberOptions.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                  {member.teamGroup ? ` · ${member.teamGroup}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="account-pre-role"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              账号角色
            </label>
            <select
              id="account-pre-role"
              value={preRole}
              onChange={(e) => setPreRole(e.target.value as 'member' | 'bp_viewer')}
              data-testid="account-preregister-role"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              <option value="member">FDE 工程师</option>
              <option value="bp_viewer">业务方 / 需求提出人</option>
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-2.5">
          <div className="min-w-[180px] flex-1">
            <label
              htmlFor="account-pre-dept"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              部门（选填，默认 AI 项目组）
            </label>
            <input
              id="account-pre-dept"
              type="text"
              value={preDepartment}
              onChange={(e) => setPreDepartment(e.target.value)}
              placeholder="AI 项目组"
              data-testid="account-preregister-department"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>
          <button
            type="submit"
            disabled={preSubmitting}
            data-testid="account-preregister-submit"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {preSubmitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <UserPlus className="w-3.5 h-3.5" />
            )}
            <span>{preSubmitting ? '预登记中...' : '预登记邮箱'}</span>
          </button>
        </div>
        {preError && (
          <div
            role="alert"
            data-testid="account-preregister-error"
            className="text-[11px] text-red-600"
          >
            {preError}
          </div>
        )}
      </form>

      {loading && accounts.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>正在加载账号状态...</span>
        </div>
      ) : sortedAccounts.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-slate-500">
          {loading ? '正在加载账号状态...' : '暂无账号记录'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="py-2 px-4">账号</th>
                <th className="py-2 px-4">角色 / 部门</th>
                <th className="py-2 px-4">状态</th>
                <th className="py-2 px-4">注册时间</th>
                <th className="py-2 px-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {sortedAccounts.map((account) => {
                const meta = STATUS_META[account.status] ?? STATUS_META.disabled;
                const isSelf = account.id === currentUserId;
                const busy = busyId === account.id;
                return (
                  <tr
                    key={account.id}
                    data-testid={`account-row-${account.id}`}
                    data-account-status={account.status}
                    className={`hover:bg-slate-50/80 ${
                      account.status === 'pending' ? 'bg-amber-50/40' : ''
                    }`}
                  >
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-900">{account.name}</span>
                        {isSelf && (
                          <span className="px-1 py-0.5 text-[10px] font-medium rounded bg-slate-100 text-slate-500 border border-slate-200">
                            当前账号
                          </span>
                        )}
                        {account.kind === 'invite' && (
                          <span className="px-1 py-0.5 text-[10px] font-medium rounded bg-blue-50 text-blue-700 border border-blue-200">
                            预登记
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[220px]">
                        {account.email}
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="text-slate-700">{account.roleLabel}</div>
                      <div className="text-[11px] text-slate-500">{account.department}</div>
                      {account.memberId && (
                        <div className="text-[11px] text-slate-400">
                          绑定成员：{memberNameMap.get(account.memberId) ?? account.memberId}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded border ${meta.badge}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                        <span>{meta.label}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-[11px] font-mono-tabular text-slate-500">
                      {formatDate(account.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {account.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              data-testid={`account-approve-${account.id}`}
                              disabled={Boolean(busyId)}
                              onClick={() => void handleAction(account, 'approve')}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {busy ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Check className="w-3 h-3" />
                              )}
                              <span>批准</span>
                            </button>
                            <button
                              type="button"
                              data-testid={`account-reject-${account.id}`}
                              disabled={Boolean(busyId)}
                              onClick={() => void handleAction(account, 'reject')}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <UserX className="w-3 h-3" />
                              <span>拒绝</span>
                            </button>
                          </>
                        )}
                        {account.status === 'active' && !isSelf && (
                          <button
                            type="button"
                            data-testid={`account-disable-${account.id}`}
                            disabled={Boolean(busyId)}
                            onClick={() => void handleAction(account, 'disable')}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 bg-slate-50 hover:text-red-700 hover:bg-red-50 border border-slate-200 hover:border-red-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {busy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Ban className="w-3 h-3" />
                            )}
                            <span>停用</span>
                          </button>
                        )}
                        {account.status === 'disabled' && (
                          <button
                            type="button"
                            data-testid={`account-restore-${account.id}`}
                            disabled={Boolean(busyId)}
                            onClick={() => void handleAction(account, 'restore')}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {busy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <RotateCcw className="w-3 h-3" />
                            )}
                            <span>恢复</span>
                          </button>
                        )}
                        {account.status === 'active' && isSelf && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                            <UserCheck className="w-3 h-3" />
                            <span>已登录</span>
                          </span>
                        )}
                        {account.status === 'rejected' && (
                          <span className="text-[11px] text-slate-400">已关闭</span>
                        )}
                        {account.status === 'invited' && (
                          <span className="text-[11px] text-slate-400">待本人注册</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
