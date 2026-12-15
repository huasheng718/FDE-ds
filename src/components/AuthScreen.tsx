'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { AuthUser, UserSettings } from '../types/fde';
import { apiClient, DirectoryAccountItem } from '../utils/apiClient';

interface AuthScreenProps {
  needsBootstrap: boolean;
  directory: DirectoryAccountItem[];
  onAuthenticated: (payload: {
    user: AuthUser;
    settings: UserSettings;
  }) => void;
}

type AuthTab = 'login' | 'register' | 'bootstrap';

export function AuthScreen({
  needsBootstrap,
  directory,
  onAuthenticated,
}: AuthScreenProps) {
  const [activeTab, setActiveTab] = useState<AuthTab>(
    needsBootstrap ? 'bootstrap' : 'login',
  );
  const [email, setEmail] = useState(directory[0]?.email ?? 'chuke718@gmail.com');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [bootName, setBootName] = useState(directory[0]?.name ?? '楚客');
  const [bootEmail, setBootEmail] = useState(directory[0]?.email ?? 'chuke718@gmail.com');
  const [bootPassword, setBootPassword] = useState('');
  const [bootConfirm, setBootConfirm] = useState('');

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regDept, setRegDept] = useState('');
  const [regRole, setRegRole] = useState<'member' | 'bp_viewer'>('member');
  const [regWorkspace, setRegWorkspace] = useState('FDE 核心交付工作区');
  const [pendingApproval, setPendingApproval] = useState<{
    email: string;
    message?: string;
  } | null>(null);

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!bootEmail.trim() || bootPassword.length < 6) {
      setAuthError('请输入有效邮箱并设置至少 6 位管理员密码');
      return;
    }
    if (bootPassword !== bootConfirm) {
      setAuthError('两次输入的管理员密码不一致');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.bootstrapAdmin({
        email: bootEmail.trim(),
        name: bootName.trim(),
        password: bootPassword,
      });
      onAuthenticated({ user: res.user, settings: res.settings });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : '初始化失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setAuthError('请输入工作邮箱与密码');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.login({
        email: trimmedEmail,
        password,
      });
      onAuthenticated({ user: res.user, settings: res.settings });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : '登录失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!regName.trim() || !regEmail.trim() || regPassword.length < 6) {
      setAuthError('请填写姓名、邮箱并设置至少 6 位密码');
      return;
    }
    setSubmitting(true);
    try {
      const trimmedRegEmail = regEmail.trim().toLowerCase();
      const res = await apiClient.register({
        name: regName.trim(),
        email: trimmedRegEmail,
        password: regPassword,
        department: regDept.trim() || 'AI 项目组',
        role: regRole,
        workspaceName: regWorkspace.trim() || 'FDE 核心交付工作区',
      });
      if (!res.pending && res.user && res.settings && res.token) {
        // 预登记的团队邮箱自动激活，可直接进入工作台
        onAuthenticated({ user: res.user, settings: res.settings });
        return;
      }
      // 未登记邮箱仅提交注册申请，需等待管理员批准后才能登录
      setPendingApproval({
        email: res.user?.email ?? trimmedRegEmail,
        message: res.message ?? '注册申请已提交，请等待管理员审批后登录',
      });
      setRegPassword('');
      setAuthError(null);
      setActiveTab('register');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : '提交注册申请失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-4 sm:p-8"
      data-testid="auth-screen"
      data-auth-tab={activeTab}
    >
      <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Workspace Directory */}
        <div className="lg:col-span-5 bg-slate-900 text-white p-7 flex flex-col justify-between gap-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight">FDE 工作台</h1>
          </div>

          <div className="space-y-2.5" role="group" aria-label="团队成员目录">
            <div className="text-xs font-medium text-slate-400">团队账号目录</div>
            {directory.map((acc) => (
              <button
                key={acc.email}
                type="button"
                data-testid={`directory-fill-${acc.role}`}
                onClick={() => {
                  setEmail(acc.email);
                  setAuthError(null);
                  if (activeTab === 'register') setActiveTab('login');
                }}
                className="w-full text-left p-3 bg-slate-800/70 hover:bg-slate-800 border border-slate-700/80 hover:border-blue-500/70 rounded-xl transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-white">{acc.name}</span>
                  <span className="text-[11px] font-mono-tabular text-blue-300">
                    {acc.roleLabel.split('/')[0].trim()}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="truncate">{acc.email}</span>
                  <span className="shrink-0">{acc.department}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Authentication Form */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-6">
          <div
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit"
            role="tablist"
            aria-label="登录方式"
          >
            {needsBootstrap && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'bootstrap'}
                onClick={() => {
                  setActiveTab('bootstrap');
                  setAuthError(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'bootstrap'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                管理员初始化
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'login'}
              onClick={() => {
                setActiveTab('login');
                setAuthError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              账号登录
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'register'}
              onClick={() => {
                setActiveTab('register');
                setAuthError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              注册
            </button>
          </div>

          {activeTab === 'bootstrap' && needsBootstrap && (
            <form onSubmit={handleBootstrapSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="boot-name" className="block font-medium text-slate-700 mb-1">
                    管理员姓名
                  </label>
                  <input
                    id="boot-name"
                    type="text"
                    value={bootName}
                    onChange={(e) => setBootName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="boot-email" className="block font-medium text-slate-700 mb-1">
                    管理员邮箱
                  </label>
                  <input
                    id="boot-email"
                    type="email"
                    required
                    value={bootEmail}
                    onChange={(e) => setBootEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="boot-pw" className="block font-medium text-slate-700 mb-1">
                    设置初始密码（≥ 6 位）
                  </label>
                  <input
                    id="boot-pw"
                    type="password"
                    required
                    minLength={6}
                    value={bootPassword}
                    onChange={(e) => setBootPassword(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="boot-pw2" className="block font-medium text-slate-700 mb-1">
                    确认初始密码
                  </label>
                  <input
                    id="boot-pw2"
                    type="password"
                    required
                    minLength={6}
                    value={bootConfirm}
                    onChange={(e) => setBootConfirm(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
              </div>

              {authError && (
                <div role="alert" className="text-red-600 text-[11px]">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                data-testid="auth-bootstrap-submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{submitting ? '初始化中...' : '激活管理员并进入工作台'}</span>
              </button>
            </form>
          )}

          {activeTab === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4 text-xs">
              <div>
                <label htmlFor="auth-email" className="block font-medium text-slate-700 mb-1">
                  工作邮箱
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-password" className="block font-medium text-slate-700 mb-1">
                  密码
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="请输入密码"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
              </div>

              {authError && (
                <div role="alert" className="text-red-600 text-[11px]">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                data-testid="auth-login-submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                <span>{submitting ? '验证中...' : '登录'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          )}

          {activeTab === 'register' && (
            pendingApproval ? (
              <div className="space-y-4 text-xs" data-testid="auth-register-pending">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>注册申请已提交</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-emerald-900/80">
                    {pendingApproval.message ??
                      '提交申请，管理员批准后登录。批准前暂无法登录工作台。'}
                  </p>
                  <div className="flex items-center gap-1.5 rounded-lg bg-white/70 border border-emerald-200 px-2.5 py-2 text-[11px] text-emerald-900">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      请等待管理员批准，再使用{' '}
                      <span className="font-medium">{pendingApproval.email}</span> 和密码登录。
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="auth-register-back-login"
                  onClick={() => {
                    setEmail(pendingApproval.email);
                    setPassword('');
                    setAuthError(null);
                    setActiveTab('login');
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
                >
                  <span>返回登录</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingApproval(null);
                    setAuthError(null);
                  }}
                  className="w-full text-center text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  修改信息重新提交
                </button>
              </div>
            ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5 text-xs">
              <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] leading-relaxed text-blue-900">
                <ShieldCheck className="w-3.5 h-3.5 mt-0.5 shrink-0 text-blue-600" />
                <p>
                  <span className="font-semibold">提交申请，管理员批准后登录。</span>
                  未批准前无法登录；已预登记的团队邮箱会自动激活。
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-name" className="block font-medium text-slate-700 mb-1">
                    姓名
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="姓名"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="reg-email" className="block font-medium text-slate-700 mb-1">
                    企业邮箱
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-password" className="block font-medium text-slate-700 mb-1">
                  登录密码（≥ 6 位）
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="设置密码"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-dept" className="block font-medium text-slate-700 mb-1">
                    部门
                  </label>
                  <input
                    id="reg-dept"
                    type="text"
                    value={regDept}
                    onChange={(e) => setRegDept(e.target.value)}
                    placeholder="AI 项目组"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="reg-role" className="block font-medium text-slate-700 mb-1">
                    角色
                  </label>
                  <select
                    id="reg-role"
                    value={regRole}
                    onChange={(e) => setRegRole(e.target.value as 'member' | 'bp_viewer')}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer"
                  >
                    <option value="member">FDE 工程师</option>
                    <option value="bp_viewer">业务方 / 需求提出人</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="reg-ws" className="block font-medium text-slate-700 mb-1">
                  工作区
                </label>
                <input
                  id="reg-ws"
                  type="text"
                  value={regWorkspace}
                  onChange={(e) => setRegWorkspace(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              {authError && (
                <div role="alert" className="text-red-600 text-[11px]">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                data-testid="auth-register-submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{submitting ? '提交中...' : '提交申请'}</span>
              </button>
              <p className="text-center text-[11px] text-slate-400">
                提交后需管理员批准，批准后使用邮箱和密码登录
              </p>
            </form>
            )
          )}
        </div>
      </div>
    </div>
  );
}
