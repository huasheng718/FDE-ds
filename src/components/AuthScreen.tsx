'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { AuthUser, UserSettings } from '../types/fde';
import { apiClient } from '../utils/apiClient';
import { Button } from '@/components/base/buttons/button';
import { InputBase } from '@/components/base/input/input';
import {
  isValidChinaMobile,
  maskChinaMobile,
  normalizeChinaMobile,
} from '../utils/phone';

interface AuthScreenProps {
  needsBootstrap: boolean;
  onAuthenticated: (payload: {
    user: AuthUser;
    settings: UserSettings;
  }) => void;
}

type AuthTab = 'login' | 'register' | 'bootstrap';

const INVALID_PHONE_MESSAGE = '请输入有效的 11 位手机号';

function PhoneInput({
  id,
  value,
  onChange,
  testId,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  testId: string;
}) {
  return (
    <InputBase
      id={id}
      type="tel"
      inputMode="numeric"
      autoComplete="tel"
      required
      data-testid={testId}
      value={value}
      onChange={(e) => onChange(normalizeChinaMobile(e.target.value).slice(0, 11))}
      leadingAddon={
        <span
          aria-hidden="true"
          className="flex items-center self-stretch border-e border-separator-border pe-2 text-body-regular font-medium text-text-secondary select-none"
        >
          +86
        </span>
      }
      placeholder="请输入手机号"
      className="font-mono-tabular"
    />
  );
}

export function AuthScreen({
  needsBootstrap,
  onAuthenticated,
}: AuthScreenProps) {
  const [activeTab, setActiveTab] = useState<AuthTab>(
    needsBootstrap ? 'bootstrap' : 'login',
  );
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [captcha, setCaptcha] = useState<{ id: string; image: string } | null>(null);
  const [captchaCode, setCaptchaCode] = useState('');
  const [captchaLoading, setCaptchaLoading] = useState(false);
  const [captchaLoadFailed, setCaptchaLoadFailed] = useState(false);

  const [bootName, setBootName] = useState('');
  const [bootPhone, setBootPhone] = useState('');
  const [bootEmail, setBootEmail] = useState('');
  const [bootPassword, setBootPassword] = useState('');
  const [bootConfirm, setBootConfirm] = useState('');

  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regDept, setRegDept] = useState('');
  const [regRole, setRegRole] = useState<'member' | 'bp_viewer'>('member');
  const [regWorkspace, setRegWorkspace] = useState('FDE 核心交付工作区');
  const [pendingApproval, setPendingApproval] = useState<{
    phone: string;
    message?: string;
  } | null>(null);

  const loadCaptcha = async () => {
    setCaptchaLoading(true);
    setCaptchaLoadFailed(false);
    try {
      const next = await apiClient.getLoginCaptcha();
      setCaptcha({ id: next.id, image: next.image });
      setCaptchaCode('');
    } catch {
      setCaptcha(null);
      setCaptchaLoadFailed(true);
    } finally {
      setCaptchaLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab !== 'login') return;
    void loadCaptcha();
  }, [activeTab]);

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const normalizedPhone = normalizeChinaMobile(bootPhone);
    if (!isValidChinaMobile(normalizedPhone)) {
      setAuthError(INVALID_PHONE_MESSAGE);
      return;
    }
    if (bootPassword.length < 6) {
      setAuthError('请设置至少 6 位管理员密码');
      return;
    }
    if (bootPassword !== bootConfirm) {
      setAuthError('两次输入的管理员密码不一致');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.bootstrapAdmin({
        phone: normalizedPhone,
        name: bootName.trim() || undefined,
        email: bootEmail.trim() ? bootEmail.trim().toLowerCase() : undefined,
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
    const normalizedPhone = normalizeChinaMobile(phone);
    if (!normalizedPhone || !password) {
      setAuthError('请输入手机号与密码');
      return;
    }
    if (!isValidChinaMobile(normalizedPhone)) {
      setAuthError(INVALID_PHONE_MESSAGE);
      return;
    }
    if (!captcha) {
      setAuthError(
        captchaLoadFailed
          ? '图形验证码加载失败，请点击图片刷新后重试'
          : '图形验证码加载中，请稍候',
      );
      return;
    }
    const code = captchaCode.trim();
    if (!code) {
      setAuthError('请输入图形验证码');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.login({
        phone: normalizedPhone,
        password,
        captchaId: captcha.id,
        captchaCode: code,
      });
      onAuthenticated({ user: res.user, settings: res.settings });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : '登录失败');
      setCaptchaCode('');
      void loadCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const normalizedPhone = normalizeChinaMobile(regPhone);
    if (!regName.trim() || !regPassword) {
      setAuthError('请填写姓名并设置登录密码');
      return;
    }
    if (!isValidChinaMobile(normalizedPhone)) {
      setAuthError(INVALID_PHONE_MESSAGE);
      return;
    }
    if (regPassword.length < 6) {
      setAuthError('密码长度至少为 6 位');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.register({
        name: regName.trim(),
        phone: normalizedPhone,
        email: regEmail.trim() ? regEmail.trim().toLowerCase() : undefined,
        password: regPassword,
        department: regDept.trim() || 'AI 项目组',
        role: regRole,
        workspaceName: regWorkspace.trim() || 'FDE 核心交付工作区',
      });
      if (!res.pending && res.user && res.settings && res.token) {
        // 预登记的团队手机号自动激活，可直接进入工作台
        onAuthenticated({ user: res.user, settings: res.settings });
        return;
      }
      // 未登记手机号仅提交注册申请，需等待管理员批准后才能登录
      setPendingApproval({
        phone: res.user?.phone ?? normalizedPhone,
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
      className="min-h-screen bg-background-secondary-default flex items-center justify-center p-4 sm:p-8"
      data-testid="auth-screen"
      data-auth-tab={activeTab}
    >
      <div className="w-full max-w-lg bg-background-primary-default border border-border-button-default rounded-3xl overflow-hidden shadow-xl">
        <div className="p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-600 text-text-white">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <h1 className="text-xl font-bold tracking-tight text-text-primary">FDE 工作台</h1>
            </div>
            <p className="text-[11px] text-text-tertiary">
              使用手机号登录，手机号即账号主标识
            </p>
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-background-tertiary-default rounded-xl w-fit"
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
                className={`px-3 py-1.5 rounded-lg text-caption-1-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'bootstrap'
                    ? 'bg-background-primary-default text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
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
              className={`px-3 py-1.5 rounded-lg text-caption-1-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'login'
                  ? 'bg-background-primary-default text-text-primary shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              手机号登录
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'register'}
              onClick={() => {
                setActiveTab('register');
                setAuthError(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-caption-1-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'register'
                  ? 'bg-background-primary-default text-text-primary shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              注册
            </button>
          </div>

          {activeTab === 'bootstrap' && needsBootstrap && (
            <form onSubmit={handleBootstrapSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="boot-name" className="block font-medium text-text-secondary mb-1">
                    管理员姓名
                  </label>
                  <InputBase
                    id="boot-name"
                    type="text"
                    aria-label="管理员姓名"
                    value={bootName}
                    onChange={(e) => setBootName(e.target.value)}
                    placeholder="请输入管理员姓名"
                  />
                </div>
                <div>
                  <label htmlFor="boot-phone" className="block font-medium text-text-secondary mb-1">
                    管理员手机号 <span className="text-text-error-primary">*</span>
                  </label>
                  <PhoneInput
                    id="boot-phone"
                    testId="auth-bootstrap-phone"
                    value={bootPhone}
                    onChange={setBootPhone}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="boot-email" className="block font-medium text-text-secondary mb-1">
                  联系邮箱（选填）
                </label>
                <InputBase
                  id="boot-email"
                  type="email"
                  leadingIcon={Mail}
                  value={bootEmail}
                  onChange={(e) => setBootEmail(e.target.value)}
                  placeholder="name@company.com"
                />
                <p className="mt-1 text-[11px] text-text-tertiary">
                  邮箱仅作联系信息，不用于登录
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="boot-pw" className="block font-medium text-text-secondary mb-1">
                    设置初始密码（≥ 6 位）
                  </label>
                  <InputBase
                    id="boot-pw"
                    type="password"
                    required
                    minLength={6}
                    leadingIcon={Lock}
                    value={bootPassword}
                    onChange={(e) => setBootPassword(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="boot-pw2" className="block font-medium text-text-secondary mb-1">
                    确认初始密码
                  </label>
                  <InputBase
                    id="boot-pw2"
                    type="password"
                    required
                    minLength={6}
                    leadingIcon={Lock}
                    value={bootConfirm}
                    onChange={(e) => setBootConfirm(e.target.value)}
                  />
                </div>
              </div>

              {authError && (
                <div role="alert" className="text-text-error-primary text-[11px]">
                  {authError}
                </div>
              )}

              <Button
                type="submit"
                disabled={submitting}
                data-testid="auth-bootstrap-submit"
                leadingIcon={ShieldCheck}
                className="w-full justify-center"
              >
                {submitting ? '初始化中...' : '激活管理员并进入工作台'}
              </Button>
            </form>
          )}

          {activeTab === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4 text-xs">
              <div>
                <label htmlFor="auth-phone" className="block font-medium text-text-secondary mb-1">
                  手机号
                </label>
                <PhoneInput
                  id="auth-phone"
                  testId="auth-login-phone"
                  value={phone}
                  onChange={setPhone}
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block font-medium text-text-secondary mb-1">
                  密码
                </label>
                <InputBase
                  id="auth-password"
                  type="password"
                  required
                  leadingIcon={Lock}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入密码"
                />
              </div>

              <div>
                <label htmlFor="auth-captcha" className="block font-medium text-text-secondary mb-1">
                  图形验证码
                </label>
                <div className="flex items-center gap-2">
                  <InputBase
                    id="auth-captcha"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    required
                    data-testid="auth-captcha-input"
                    value={captchaCode}
                    onChange={(e) =>
                      setCaptchaCode(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="请输入验证码"
                    className="font-mono-tabular tracking-[0.3em]"
                  />
                  <button
                    type="button"
                    onClick={() => void loadCaptcha()}
                    disabled={captchaLoading}
                    aria-label="刷新图形验证码"
                    title="点击刷新验证码"
                    data-testid="auth-captcha-refresh"
                    className="relative flex h-9 w-[120px] shrink-0 items-center justify-center overflow-hidden rounded-2lg border border-border-button-default bg-background-secondary-default hover:border-border-button-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {captcha?.image ? (
                      <img
                        src={captcha.image}
                        alt=""
                        draggable={false}
                        data-testid="auth-captcha-image"
                        className="h-9 w-[120px] object-cover select-none"
                      />
                    ) : (
                      <span className="flex items-center gap-1 text-[11px] text-text-tertiary">
                        {captchaLoading ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : null}
                        {captchaLoading ? '加载中' : '点击重试'}
                      </span>
                    )}
                    {captchaLoading && captcha?.image ? (
                      <span className="absolute inset-0 flex items-center justify-center bg-background-primary-default/70">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-text-secondary" />
                      </span>
                    ) : null}
                  </button>
                </div>
              </div>

              {authError && (
                <div role="alert" className="text-text-error-primary text-[11px]">
                  {authError}
                </div>
              )}

              <Button
                type="submit"
                disabled={submitting || captchaLoading}
                data-testid="auth-login-submit"
                trailingIcon={ArrowRight}
                className="w-full justify-center"
              >
                {submitting ? '验证中...' : '登录'}
              </Button>
            </form>
          )}

          {activeTab === 'register' && (
            pendingApproval ? (
              <div className="space-y-4 text-xs" data-testid="auth-register-pending">
                <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>注册申请已提交</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-text-secondary">
                    {pendingApproval.message ??
                      '提交申请，管理员批准后登录。批准前暂无法登录工作台。'}
                  </p>
                  <div className="flex items-center gap-1.5 rounded-xl bg-background-primary-default border border-border-button-default px-2.5 py-2 text-[11px] text-text-secondary">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      请等待管理员批准，再使用{' '}
                      <span className="font-medium font-mono-tabular">{maskChinaMobile(pendingApproval.phone)}</span>{' '}
                      和密码登录。
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  data-testid="auth-register-back-login"
                  trailingIcon={ArrowRight}
                  className="w-full justify-center"
                  onClick={() => {
                    setPhone(pendingApproval.phone);
                    setPassword('');
                    setAuthError(null);
                    setActiveTab('login');
                  }}
                >
                  返回登录
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingApproval(null);
                    setAuthError(null);
                  }}
                  className="w-full text-center text-[11px] font-medium text-text-tertiary hover:text-text-primary cursor-pointer"
                >
                  修改信息重新提交
                </button>
              </div>
            ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5 text-xs">
              <div className="flex items-start gap-2 rounded-xl border border-accent-200 bg-accent-50 px-3 py-2 text-[11px] leading-relaxed text-accent-900">
                <ShieldCheck className="w-3.5 h-3.5 mt-0.5 shrink-0 text-accent-600" />
                <p>
                  <span className="font-semibold">提交申请，管理员批准后登录。</span>
                  未批准前无法登录；已预登记的团队手机号会自动激活。手机号是账号主标识，邮箱仅作联系信息（选填）。
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-name" className="block font-medium text-text-secondary mb-1">
                    姓名
                  </label>
                  <InputBase
                    id="reg-name"
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="姓名"
                  />
                </div>
                <div>
                  <label htmlFor="reg-phone" className="block font-medium text-text-secondary mb-1">
                    手机号 <span className="text-text-error-primary">*</span>
                  </label>
                  <PhoneInput
                    id="reg-phone"
                    testId="auth-register-phone"
                    value={regPhone}
                    onChange={setRegPhone}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-email" className="block font-medium text-text-secondary mb-1">
                    联系邮箱（选填）
                  </label>
                  <InputBase
                    id="reg-email"
                    type="email"
                    leadingIcon={Mail}
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="name@company.com"
                    data-testid="auth-register-email"
                  />
                  <p className="mt-1 text-[11px] text-text-tertiary">不用于登录</p>
                </div>
                <div>
                  <label htmlFor="reg-password" className="block font-medium text-text-secondary mb-1">
                    登录密码（≥ 6 位）
                  </label>
                  <InputBase
                    id="reg-password"
                    type="password"
                    required
                    minLength={6}
                    leadingIcon={Lock}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="设置密码"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-dept" className="block font-medium text-text-secondary mb-1">
                    部门
                  </label>
                  <InputBase
                    id="reg-dept"
                    type="text"
                    value={regDept}
                    onChange={(e) => setRegDept(e.target.value)}
                    placeholder="AI 项目组"
                  />
                </div>
                <div>
                  <label htmlFor="reg-role" className="block font-medium text-text-secondary mb-1">
                    角色
                  </label>
                  <select
                    id="reg-role"
                    value={regRole}
                    onChange={(e) => setRegRole(e.target.value as 'member' | 'bp_viewer')}
                    className="w-full px-3 py-2 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
                  >
                    <option value="member">FDE 工程师</option>
                    <option value="bp_viewer">业务方 / 需求提出人</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="reg-ws" className="block font-medium text-text-secondary mb-1">
                  工作区
                </label>
                <InputBase
                  id="reg-ws"
                  type="text"
                  value={regWorkspace}
                  onChange={(e) => setRegWorkspace(e.target.value)}
                />
              </div>

              {authError && (
                <div role="alert" className="text-text-error-primary text-[11px]">
                  {authError}
                </div>
              )}

              <Button
                type="submit"
                disabled={submitting}
                data-testid="auth-register-submit"
                leadingIcon={UserPlus}
                className="w-full justify-center"
              >
                {submitting ? '提交中...' : '提交申请'}
              </Button>
              <p className="text-center text-[11px] text-text-tertiary">
                提交后需管理员批准，批准后使用手机号和密码登录
              </p>
            </form>
            )
          )}
        </div>
      </div>
    </div>
  );
}
