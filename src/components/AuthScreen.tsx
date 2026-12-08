import React, { useState } from 'react';
import {
  ArrowRight,
  Lock,
  Mail,
  QrCode,
  UserPlus,
} from 'lucide-react';
import { AuthUser, UserRole } from '../types/fde';
import { MOCK_AUTH_ACCOUNTS } from '../data/initialFdeState';

interface AuthScreenProps {
  onLogin: (user: AuthUser) => void;
}

type AuthTab = 'login' | 'register' | 'wecom';

const ROLE_LABELS: Record<UserRole, string> = {
  lead: '团队负责人 / BP',
  admin: '系统管理员',
  member: 'FDE 工程师',
  bp_viewer: '业务方 / 需求提出人',
};

const ROLE_ACCESS_SUMMARY: Record<UserRole, string> = {
  lead: '全模块读写 · 跨区调度',
  admin: '系统管理 · 全部权限',
  member: '需求 / 目标 / 日报 / 知识',
  bp_viewer: '只读查看 · 需求检索',
};

export function AuthScreen({ onLogin }: AuthScreenProps) {
  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState(MOCK_AUTH_ACCOUNTS[0].email);
  const [password, setPassword] = useState('fde-demo-2026');
  const [loginError, setLoginError] = useState<string | null>(null);

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regDept, setRegDept] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('member');
  const [regWorkspace, setRegWorkspace] = useState('FDE 核心交付工作区');

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password.trim()) {
      setLoginError('请输入工作邮箱与密码');
      return;
    }
    const matched = MOCK_AUTH_ACCOUNTS.find(
      (acc) => acc.email.toLowerCase() === trimmedEmail,
    );
    if (matched) {
      setLoginError(null);
      onLogin(matched);
      return;
    }
    setLoginError(null);
    const localName = trimmedEmail.split('@')[0] || 'FDE 成员';
    onLogin({
      id: `user-${Date.now()}`,
      name: localName,
      email: trimmedEmail,
      role: 'member',
      roleLabel: 'FDE 工程师',
      department: 'AI 项目组',
      workspaceName: 'FDE 核心交付工作区',
      wecomBound: false,
    });
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regEmail.trim()) return;
    onLogin({
      id: `user-${Date.now()}`,
      name: regName.trim(),
      email: regEmail.trim(),
      role: regRole,
      roleLabel: ROLE_LABELS[regRole],
      department: regDept.trim() || '业务协同部',
      workspaceName: regWorkspace.trim() || 'FDE 核心交付工作区',
      wecomBound: false,
    });
  };

  return (
    <div
      className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-4 sm:p-8"
      data-testid="auth-screen"
      data-auth-tab={activeTab}
    >
      <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Workspace Title & Direct Role Accounts */}
        <div className="lg:col-span-5 bg-slate-900 text-white p-7 flex flex-col justify-between gap-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight">FDE 工作台</h1>
          </div>

          <div className="space-y-2.5" role="group" aria-label="快捷角色登录">
            <div className="text-xs font-medium text-slate-400">快捷登录</div>
            {MOCK_AUTH_ACCOUNTS.map((acc) => (
              <button
                key={acc.id}
                type="button"
                data-testid={`quick-login-${acc.role}`}
                data-role={acc.role}
                onClick={() => onLogin(acc)}
                className="w-full text-left p-3 bg-slate-800/70 hover:bg-slate-800 border border-slate-700/80 hover:border-blue-500/70 rounded-xl transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-white">{acc.name}</span>
                  <span className="text-[11px] font-mono-tabular text-blue-300">
                    {acc.roleLabel.split('/')[0].trim()}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="truncate">{acc.department}</span>
                  <span className="shrink-0">{ROLE_ACCESS_SUMMARY[acc.role]}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Standard Authentication Form */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-6">
          <div
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit"
            role="tablist"
            aria-label="登录方式"
          >
            {(
              [
                { id: 'login', label: '账号登录' },
                { id: 'register', label: '注册' },
                { id: 'wecom', label: '企微扫码' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={activeTab === t.id}
                onClick={() => {
                  setActiveTab(t.id);
                  setLoginError(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === t.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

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

              {loginError && (
                <div role="alert" className="text-red-600 text-[11px]">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                data-testid="auth-login-submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
              >
                <span>登录</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          )}

          {activeTab === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5 text-xs">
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
                    onChange={(e) => setRegRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer"
                  >
                    <option value="member">FDE 工程师</option>
                    <option value="lead">团队负责人 / BP</option>
                    <option value="bp_viewer">业务方 / 需求提出人</option>
                    <option value="admin">系统管理员</option>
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

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>注册并登录</span>
              </button>
            </form>
          )}

          {activeTab === 'wecom' && (
            <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl flex flex-col items-center text-center space-y-4">
              <div className="w-32 h-32 bg-white border border-slate-200 rounded-xl flex items-center justify-center">
                <QrCode className="w-20 h-20 text-slate-800" />
              </div>
              <button
                type="button"
                onClick={() => onLogin(MOCK_AUTH_ACCOUNTS[0])}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
              >
                企微授权登录（楚客）
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
