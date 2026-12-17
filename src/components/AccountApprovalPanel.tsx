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
  Smartphone,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import type { AdminAccountItem, AdminAccountStatus } from '../types/fde';
import type { AccountReviewAction } from '../utils/apiClient';
import { apiClient } from '../utils/apiClient';
import { Button } from '@/components/base/buttons/button';
import { InputBase } from '@/components/base/input/input';
import { Chip } from '@/components/base/badges/chip';
import {
  CHINA_MOBILE_HINT,
  isValidChinaMobile,
  normalizeChinaMobile,
} from '../utils/phone';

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

const STATUS_CHIP_COLOR: Record<AdminAccountStatus, 'yellow' | 'lime' | 'rose' | 'neutral' | 'blue'> = {
  pending: 'yellow',
  active: 'lime',
  rejected: 'rose',
  disabled: 'neutral',
  invited: 'blue',
};

const STATUS_META: Record<
  AdminAccountStatus,
  { label: string; badge: string; dot: string }
> = {
  pending: {
    label: '待审批',
    badge: 'bg-status-yellow-background/30 text-status-yellow-text border-status-yellow-background',
    dot: 'bg-status-yellow-text',
  },
  active: {
    label: '已启用',
    badge: 'bg-background-secondary-default text-state-success-text border-separator-border',
    dot: 'bg-state-success-text',
  },
  rejected: {
    label: '已拒绝',
    badge: 'bg-background-secondary-default text-text-error-primary border-border-error-default',
    dot: 'bg-text-error-primary',
  },
  disabled: {
    label: '已停用',
    badge: 'bg-background-tertiary-default text-text-secondary border-border-button-default',
    dot: 'bg-background-quaternary-hover',
  },
  invited: {
    label: '已预登记',
    badge: 'bg-accent-50 text-accent-700 border-accent-200',
    dot: 'bg-accent-500',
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

  // 管理员预登记手机号表单
  const [prePhone, setPrePhone] = useState('');
  const [preEmail, setPreEmail] = useState('');
  const [preName, setPreName] = useState('');
  const [preMemberId, setPreMemberId] = useState('');
  const [preRole, setPreRole] = useState<'member' | 'bp_viewer'>('member');
  const [preDepartment, setPreDepartment] = useState('');
  const [preSubmitting, setPreSubmitting] = useState(false);
  const [preError, setPreError] = useState<string | null>(null);

  // 管理员为已有账号补录 / 修改手机号
  const [phoneEditId, setPhoneEditId] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneSaving, setPhoneSaving] = useState(false);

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
    const phone = normalizeChinaMobile(prePhone);
    if (!isValidChinaMobile(phone)) {
      setPreError(`请输入有效的手机号（${CHINA_MOBILE_HINT}）`);
      return;
    }
    const email = preEmail.trim().toLowerCase();
    setPreSubmitting(true);
    setPreError(null);
    setError(null);
    setNotice(null);
    try {
      const res = await apiClient.preRegisterAccount({
        phone,
        email: email || undefined,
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
      setNotice(`已预登记手机号 ${phone}，本人用该手机号注册后将自动激活`);
      setPrePhone('');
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

  const handleStartPhoneEdit = (account: AdminAccountItem) => {
    setPhoneEditId(account.id);
    setPhoneDraft(account.phone ?? '');
    setPhoneError(null);
    setError(null);
    setNotice(null);
  };

  const handleCancelPhoneEdit = () => {
    setPhoneEditId(null);
    setPhoneDraft('');
    setPhoneError(null);
  };

  const handleSavePhone = async (account: AdminAccountItem) => {
    if (phoneSaving) return;
    const phone = normalizeChinaMobile(phoneDraft);
    if (!isValidChinaMobile(phone)) {
      setPhoneError(`请输入有效的手机号（${CHINA_MOBILE_HINT}）`);
      return;
    }
    if (phone === account.phone) {
      handleCancelPhoneEdit();
      return;
    }
    setPhoneSaving(true);
    setPhoneError(null);
    setError(null);
    setNotice(null);
    try {
      const res = await apiClient.updateAccountPhone(account.id, phone);
      if (Array.isArray(res.accounts)) {
        setAccounts(res.accounts);
      } else {
        await loadAccounts();
      }
      setNotice(`已更新 ${account.name} 的登录手机号为 ${phone}`);
      setPhoneEditId(null);
      setPhoneDraft('');
    } catch (err) {
      setPhoneError(err instanceof Error ? err.message : '保存手机号失败');
    } finally {
      setPhoneSaving(false);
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
      setNotice(
        `${ACTION_DONE[action]} ${account.name}（${account.phone || account.email || '未登记手机号'}）的账号`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : `${ACTION_LABEL[action]}失败`);
    } finally {
      setBusyId(null);
    }
  };

  if (!canManage) return null;

  return (
    <section
      className="bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden"
      data-testid="account-approval-panel"
      aria-label="账号与审批"
    >
      <div className="px-4 py-3 border-b border-separator-border flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-accent-600" />
          <h3 className="text-xs font-semibold text-text-primary">账号与审批</h3>
          {pendingCount > 0 ? (
            <Chip
              data-testid="account-pending-count"
              color="yellow"
              variant="subtle"
              className="gap-1"
            >
              <Clock className="w-3 h-3" />
              <span>待审批 {pendingCount}</span>
            </Chip>
          ) : (
            <span className="text-[11px] text-text-tertiary">暂无待审批申请</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono-tabular text-text-tertiary">
            共 {accounts.length} 个账号
          </span>
          <Button
            type="button"
            variant="secondary"
            size="xs"
            data-testid="account-refresh-btn"
            onClick={() => void loadAccounts()}
            disabled={loading}
            leadingIcon={RefreshCw}
          >
            刷新
          </Button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="mx-4 mt-3 px-3 py-2 text-[11px] text-text-primary bg-background-secondary-default border border-separator-border rounded-lg"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="mx-4 mt-3 px-3 py-2 text-[11px] text-text-error-primary bg-background-secondary-default border border-border-error-default rounded-lg flex items-center justify-between gap-2"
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
        className="px-4 py-3 border-b border-separator-border bg-background-secondary-default space-y-2.5"
      >
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <UserPlus className="w-3.5 h-3.5 text-accent-600" />
          <span className="font-semibold text-text-primary">预登记手机号</span>
          <span className="text-[11px] text-text-tertiary">
            预登记后，本人用该手机号注册即可自动激活账号，无需再审批
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
          <div>
            <label
              htmlFor="account-pre-phone"
              className="block text-[11px] font-medium text-text-secondary mb-1"
            >
              手机号 <span className="text-text-error-primary">*</span>
            </label>
            <InputBase
              id="account-pre-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              size="small"
              leadingIcon={Smartphone}
              value={prePhone}
              onChange={(e) => setPrePhone(e.target.value)}
              placeholder="13800138000 或 +86 13800138000"
              data-testid="account-preregister-phone"
            />
            <p className="mt-1 text-[10px] text-text-tertiary">大陆 11 位，可带 +86 前缀</p>
          </div>
          <div>
            <label
              htmlFor="account-pre-email"
              className="block text-[11px] font-medium text-text-secondary mb-1"
            >
              联系邮箱（选填）
            </label>
            <InputBase
              id="account-pre-email"
              type="email"
              size="small"
              leadingIcon={Mail}
              value={preEmail}
              onChange={(e) => setPreEmail(e.target.value)}
              placeholder="name@company.com"
              data-testid="account-preregister-email"
            />
          </div>
          <div>
            <label
              htmlFor="account-pre-name"
              className="block text-[11px] font-medium text-text-secondary mb-1"
            >
              姓名 / 备注（选填）
            </label>
            <InputBase
              id="account-pre-name"
              type="text"
              size="small"
              value={preName}
              onChange={(e) => setPreName(e.target.value)}
              placeholder="用于账号显示"
              data-testid="account-preregister-name"
            />
          </div>
          <div>
            <label
              htmlFor="account-pre-member"
              className="block text-[11px] font-medium text-text-secondary mb-1"
            >
              绑定成员档案（选填）
            </label>
            <select
              id="account-pre-member"
              value={preMemberId}
              onChange={(e) => handleMemberSelect(e.target.value)}
              data-testid="account-preregister-member"
              className="w-full px-2.5 py-1.5 text-xs bg-background-primary-default border border-border-button-default rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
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
        </div>
        <div className="flex flex-wrap items-end gap-2.5">
          <div className="min-w-[160px]">
            <label
              htmlFor="account-pre-role"
              className="block text-[11px] font-medium text-text-secondary mb-1"
            >
              账号角色
            </label>
            <select
              id="account-pre-role"
              value={preRole}
              onChange={(e) => setPreRole(e.target.value as 'member' | 'bp_viewer')}
              data-testid="account-preregister-role"
              className="w-full px-2.5 py-1.5 text-xs bg-background-primary-default border border-border-button-default rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
            >
              <option value="member">FDE 工程师</option>
              <option value="bp_viewer">业务方 / 需求提出人</option>
            </select>
          </div>
          <div className="min-w-[180px] flex-1">
            <label
              htmlFor="account-pre-dept"
              className="block text-[11px] font-medium text-text-secondary mb-1"
            >
              部门（选填，默认 AI 项目组）
            </label>
            <InputBase
              id="account-pre-dept"
              type="text"
              size="small"
              value={preDepartment}
              onChange={(e) => setPreDepartment(e.target.value)}
              placeholder="AI 项目组"
              data-testid="account-preregister-department"
            />
          </div>
          <Button
            type="submit"
            size="small"
            disabled={preSubmitting}
            data-testid="account-preregister-submit"
            leadingIcon={preSubmitting ? Loader2 : UserPlus}
          >
            {preSubmitting ? '预登记中...' : '预登记手机号'}
          </Button>
        </div>
        {preError && (
          <div
            role="alert"
            data-testid="account-preregister-error"
            className="text-[11px] text-text-error-primary"
          >
            {preError}
          </div>
        )}
      </form>

      {loading && accounts.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-text-tertiary flex items-center justify-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>正在加载账号状态...</span>
        </div>
      ) : sortedAccounts.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-text-tertiary">
          {loading ? '正在加载账号状态...' : '暂无账号记录'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-button-default bg-background-secondary-default text-[11px] font-semibold text-text-tertiary">
                <th className="py-2 px-4">账号 / 手机号</th>
                <th className="py-2 px-4">角色 / 部门</th>
                <th className="py-2 px-4">状态</th>
                <th className="py-2 px-4">注册时间</th>
                <th className="py-2 px-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-separator-border text-xs">
              {sortedAccounts.map((account) => {
                const meta = STATUS_META[account.status] ?? STATUS_META.disabled;
                const isSelf = account.id === currentUserId;
                const busy = busyId === account.id;
                return (
                  <tr
                    key={account.id}
                    data-testid={`account-row-${account.id}`}
                    data-account-status={account.status}
                    className={`hover:bg-background-secondary-default ${
                      account.status === 'pending' ? 'bg-accent-50/40' : ''
                    }`}
                  >
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-text-primary">{account.name}</span>
                        {isSelf && (
                          <span className="px-1 py-0.5 text-[10px] font-medium rounded bg-background-tertiary-default text-text-tertiary border border-border-button-default">
                            当前账号
                          </span>
                        )}
                        {account.kind === 'invite' && (
                          <Chip color="blue" variant="subtle">
                            预登记
                          </Chip>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                        <Smartphone className="w-3 h-3 text-text-tertiary shrink-0" />
                        {account.phone ? (
                          <span
                            className="font-mono-tabular font-medium text-text-secondary"
                            data-testid={`account-phone-${account.id}`}
                          >
                            {account.phone}
                          </span>
                        ) : (
                          <span
                            className="px-1 py-0.5 text-[10px] font-medium rounded bg-status-yellow-background/30 text-status-yellow-text border border-status-yellow-background"
                            data-testid={`account-missing-phone-${account.id}`}
                          >
                            未登记手机号
                          </span>
                        )}
                      </div>
                      {account.email && (
                        <div className="mt-0.5 text-[11px] text-text-tertiary truncate max-w-[240px]">
                          邮箱：{account.email}
                        </div>
                      )}
                      {phoneEditId === account.id && (
                        <div
                          className="mt-1.5 space-y-1"
                          data-testid={`account-phone-form-${account.id}`}
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <InputBase
                              id={`account-phone-input-${account.id}`}
                              type="tel"
                              inputMode="tel"
                              autoComplete="tel"
                              size="small"
                              fieldClassName="w-[190px]"
                              leadingIcon={Smartphone}
                              value={phoneDraft}
                              onChange={(e) => setPhoneDraft(e.target.value)}
                              placeholder="11 位手机号，可带 +86"
                              data-testid={`account-phone-input-${account.id}`}
                            />
                            <Button
                              type="button"
                              size="xs"
                              disabled={phoneSaving}
                              onClick={() => void handleSavePhone(account)}
                              data-testid={`account-phone-save-${account.id}`}
                              leadingIcon={phoneSaving ? Loader2 : Check}
                            >
                              保存
                            </Button>
                            <button
                              type="button"
                              disabled={phoneSaving}
                              onClick={handleCancelPhoneEdit}
                              className="px-2 py-1 text-[11px] font-medium text-text-tertiary hover:text-text-primary cursor-pointer disabled:opacity-50"
                            >
                              取消
                            </button>
                          </div>
                          <p className="text-[10px] text-text-tertiary">{CHINA_MOBILE_HINT}</p>
                          {phoneError && (
                            <div
                              role="alert"
                              data-testid={`account-phone-error-${account.id}`}
                              className="text-[11px] text-text-error-primary"
                            >
                              {phoneError}
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="text-text-secondary">{account.roleLabel}</div>
                      <div className="text-[11px] text-text-tertiary">{account.department}</div>
                      {account.memberId && (
                        <div className="text-[11px] text-text-tertiary">
                          绑定成员：{memberNameMap.get(account.memberId) ?? account.memberId}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <Chip
                        color={STATUS_CHIP_COLOR[account.status] ?? 'neutral'}
                        variant="subtle"
                        className="gap-1.5"
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                        <span>{meta.label}</span>
                      </Chip>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-[11px] font-mono-tabular text-text-tertiary">
                      {formatDate(account.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          data-testid={`account-edit-phone-${account.id}`}
                          disabled={Boolean(busyId) || phoneSaving}
                          onClick={() => handleStartPhoneEdit(account)}
                          leadingIcon={Smartphone}
                        >
                          {account.phone ? '修改手机号' : '补录手机号'}
                        </Button>
                        {account.status === 'pending' && (
                          <>
                            <Button
                              type="button"
                              size="xs"
                              data-testid={`account-approve-${account.id}`}
                              disabled={Boolean(busyId)}
                              onClick={() => void handleAction(account, 'approve')}
                              leadingIcon={busy ? Loader2 : Check}
                            >
                              批准
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              size="xs"
                              data-testid={`account-reject-${account.id}`}
                              disabled={Boolean(busyId)}
                              onClick={() => void handleAction(account, 'reject')}
                              leadingIcon={UserX}
                            >
                              拒绝
                            </Button>
                          </>
                        )}
                        {account.status === 'active' && !isSelf && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            data-testid={`account-disable-${account.id}`}
                            disabled={Boolean(busyId)}
                            onClick={() => void handleAction(account, 'disable')}
                            leadingIcon={busy ? Loader2 : Ban}
                          >
                            停用
                          </Button>
                        )}
                        {account.status === 'disabled' && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="xs"
                            data-testid={`account-restore-${account.id}`}
                            disabled={Boolean(busyId)}
                            onClick={() => void handleAction(account, 'restore')}
                            leadingIcon={busy ? Loader2 : RotateCcw}
                          >
                            恢复
                          </Button>
                        )}
                        {account.status === 'active' && isSelf && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-text-tertiary">
                            <UserCheck className="w-3 h-3" />
                            <span>已登录</span>
                          </span>
                        )}
                        {account.status === 'rejected' && (
                          <span className="text-[11px] text-text-tertiary">已关闭</span>
                        )}
                        {account.status === 'invited' && (
                          <span className="text-[11px] text-text-tertiary">待本人注册</span>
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
