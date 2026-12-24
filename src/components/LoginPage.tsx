import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ShieldCheck,
  Building2,
  KeyRound,
  ArrowRight,
  ArrowLeft,
  Sun,
  Moon,
  Lock,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LanguageToggle } from './LanguageToggle';
import { TotpQrPanel } from './TotpQrPanel';
import { HERO_BANNER_PATH } from '../lib/seedData';
import { resolveSubdomainFromLocation, evaluatePasswordStrength } from '../lib/securityCore';
import { generateTotpCode } from '../lib/cryptoTotp';

export const LoginPage: React.FC = () => {
  const { t } = useTranslation('auth');
  const { t: tc } = useTranslation('common');
  const {
    language,
    setUserLanguage,
    darkMode,
    toggleDarkMode,
    db,
    attemptCredentialsLogin,
    complete2FALogin,
    pending2FA,
    clearPending2FA,
    loginWithGoogle,
    quickPreviewLogin,
    requestPasswordResetOtp,
    verifyResetOtpAndChangePassword,
    showToast,
  } = useApp();

  const [subdomain, setSubdomain] = useState('aurora');
  const [companyCode, setCompanyCode] = useState('1042');
  const [username, setUsername] = useState('admin.aurora');
  const [password, setPassword] = useState('Kitchen@2026');
  const [totpCode, setTotpCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [livePreviewTotp, setLivePreviewTotp] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Forgot Password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<1 | 2 | 3>(1);
  const [forgotSubdomain, setForgotSubdomain] = useState('aurora');
  const [forgotIdentifier, setForgotIdentifier] = useState('admin.aurora');
  const [forgotPreviewOtp, setForgotPreviewOtp] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPw, setForgotNewPw] = useState('');
  const [forgotConfirmPw, setForgotConfirmPw] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [forgotDone, setForgotDone] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const isRtl = language === 'ar';
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  // Auto-detect tenant from URL subdomain or ?tenant= query
  useEffect(() => {
    const detected = resolveSubdomainFromLocation(window.location.hostname, window.location.search);
    if (detected) {
      setSubdomain(detected);
      const match = db.companies.find((c) => c.subdomain === detected);
      if (match) setCompanyCode(match.companyCode);
    }
  }, [db.companies]);

  // Show current preview TOTP code when 2FA step opens for sandbox testing
  useEffect(() => {
    if (!pending2FA) {
      setLivePreviewTotp('');
      return;
    }
    const secret = pending2FA.needsEnrollment
      ? pending2FA.enrollSecret
      : pending2FA.employee?.totpSecretBase32;
    if (!secret) return;
    let mounted = true;
    const refresh = () => {
      generateTotpCode(secret).then((code) => {
        if (mounted) setLivePreviewTotp(code);
      });
    };
    refresh();
    const id = setInterval(refresh, 5000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, [pending2FA]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const detectedCompany = db.companies.find(
    (c) =>
      c.subdomain.toLowerCase() === subdomain.trim().toLowerCase() ||
      c.name.toLowerCase() === subdomain.trim().toLowerCase()
  );

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await attemptCredentialsLogin({
        subdomainOrName: subdomain,
        companyCode,
        username,
        password,
      });
      if (!res.ok) {
        setErrorMsg(t(`login.${res.error || 'invalidCredentials'}`));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handle2FASubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await complete2FALogin(totpCode, useRecovery);
      if (!res.ok) {
        setErrorMsg(t(`login.${res.error || 'invalidTotp'}`));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    const res = await loginWithGoogle();
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  const handleForgotSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    const res = await requestPasswordResetOtp(forgotSubdomain, forgotIdentifier);
    setForgotPreviewOtp(res.previewOtp || '');
    setResendCooldown(60);
    setForgotStep(2);
    showToast(t(`forgot.${res.message}`), 'info');
  };

  const handleForgotVerifyStep = (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    if (!/^\d{6}$/.test(forgotOtp.trim())) {
      setForgotError(t('login.invalidTotp'));
      return;
    }
    setForgotStep(3);
  };

  const handleForgotResetFinal = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    if (!evaluatePasswordStrength(forgotNewPw).valid) {
      setForgotError('Password needs 8+ characters, uppercase, lowercase, and a number.');
      return;
    }
    if (forgotNewPw !== forgotConfirmPw) {
      setForgotError('Passwords do not match.');
      return;
    }
    const res = await verifyResetOtpAndChangePassword(forgotOtp, forgotNewPw);
    if (!res.ok) {
      setForgotError(res.error || t('login.invalidTotp'));
      setForgotStep(2);
      return;
    }
    setForgotDone(true);
    showToast(t('forgot.resetSuccess'), 'success');
  };

  const featureKeys = [
    'opening',
    'closing',
    'monitoring',
    'employees',
    'temperature',
    'hygiene',
    'chat',
    'alarms',
  ] as const;

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar Contract: Brand | Theme + Language */}
      <header className="w-full px-6 py-4 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
        <div className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
          {tc('appName')}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={darkMode ? tc('theme.light') : tc('theme.dark')}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <LanguageToggle value={language} onChange={setUserLanguage} />
        </div>
      </header>

      {/* Main Split Grid */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Editorial / Visual Showcase Column */}
        <section className="lg:col-span-6 relative overflow-hidden bg-[#0F172A] text-white flex flex-col justify-between p-8 sm:p-12">
          <img
            src={HERO_BANNER_PATH}
            alt="Modern enterprise central kitchen"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220] via-[#0B1220]/75 to-[#0B1220]/50" />

          <div className="relative z-10 space-y-5 max-w-xl">
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
              {tc('appName')}
            </h1>
            <p className="text-base sm:text-lg text-slate-200 leading-relaxed">
              {t('subtitle')}
            </p>
          </div>

          <div className="relative z-10 pt-10">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm text-slate-200 border-t border-white/15 pt-6">
              {featureKeys.map((k) => (
                <div key={k} className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>{t(`features.${k}`)}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right Authentication Form Column */}
        <section className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 bg-slate-50 dark:bg-[#0B1220]">
          <div className="w-full max-w-md space-y-6">
            {!pending2FA ? (
              <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
                <div className="space-y-1.5">
                  <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                    {t('login.title')}
                  </h2>
                  {detectedCompany && (
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                      <span>{t('login.detectedTenant')}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {detectedCompany.name}
                      </span>
                    </div>
                  )}
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
                  >
                    {errorMsg}
                  </div>
                )}

                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2 space-y-1">
                      <label htmlFor="login-subdomain" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        {t('login.stepLabel')} 1 · {t('login.step1Title')}
                      </label>
                      <input
                        id="login-subdomain"
                        type="text"
                        required
                        value={subdomain}
                        onChange={(e) => setSubdomain(e.target.value)}
                        placeholder={t('login.step1Placeholder')}
                        className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="login-code" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        {t('login.stepLabel')} 2 · {tc('common.companyCode')}
                      </label>
                      <input
                        id="login-code"
                        type="text"
                        required
                        maxLength={4}
                        value={companyCode}
                        onChange={(e) => setCompanyCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="1042"
                        className="w-full px-3 py-2 text-sm font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="login-username" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t('login.stepLabel')} 3 · {t('login.step3Title')}
                    </label>
                    <input
                      id="login-username"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={t('login.step3Placeholder')}
                      className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        {t('login.stepLabel')} 4 · {t('login.step4Title')}
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotOpen(true);
                          setForgotStep(1);
                          setForgotDone(false);
                          setForgotError('');
                        }}
                        className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        {t('login.forgotPassword')}
                      </button>
                    </div>
                    <input
                      id="login-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('login.step4Placeholder')}
                      className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <span>{t('login.signIn')}</span>
                    <ArrowIcon className="w-4 h-4" />
                  </button>
                </form>

                <div className="relative flex items-center justify-center">
                  <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="w-full py-2.5 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>{t('login.googleSignIn')}</span>
                </button>
              </div>
            ) : (
              /* Step 5: Mandatory TOTP 2FA Verification / Enrollment */
              <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 text-xs font-medium">
                      <KeyRound className="w-4 h-4" />
                      <span>{t('login.stepLabel')} 5</span>
                    </div>
                    <h2 className="text-lg font-semibold">
                      {pending2FA.needsEnrollment ? t('enroll.title') : t('login.step5Title')}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {pending2FA.needsEnrollment ? t('enroll.subtitle') : t('login.step5Desc')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={clearPending2FA}
                    aria-label={tc('actions.back')}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {pending2FA.needsEnrollment && pending2FA.enrollSecret && (
                  <TotpQrPanel
                    secret={pending2FA.enrollSecret}
                    username={pending2FA.employee?.username || 'user'}
                    companyName={pending2FA.company?.name || 'Kitchen Management'}
                    recoveryCodes={pending2FA.enrollRecoveryCodes}
                  />
                )}

                {!pending2FA.needsEnrollment && livePreviewTotp && (
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">{t('login.totpHint')}</span>
                    <button
                      type="button"
                      onClick={() => setTotpCode(livePreviewTotp)}
                      className="font-mono-num font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      {livePreviewTotp}
                    </button>
                  </div>
                )}

                {errorMsg && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
                    {errorMsg}
                  </div>
                )}

                <form onSubmit={handle2FASubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="totp-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {useRecovery ? t('login.useRecovery') : t('enroll.enterCode')}
                    </label>
                    <input
                      id="totp-input"
                      type="text"
                      required
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                      placeholder={useRecovery ? t('login.recoveryPlaceholder') : t('login.step5Placeholder')}
                      className="w-full px-4 py-3 text-center text-lg font-mono-num tracking-widest rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
                  >
                    {pending2FA.needsEnrollment ? t('enroll.complete') : t('login.verify2fa')}
                  </button>

                  {!pending2FA.needsEnrollment && (
                    <button
                      type="button"
                      onClick={() => {
                        setUseRecovery((r) => !r);
                        setTotpCode('');
                      }}
                      className="w-full text-xs text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                    >
                      {useRecovery ? t('login.useTotp') : t('login.useRecovery')}
                    </button>
                  )}
                </form>
              </div>
            )}

            {/* Quick Workspace Preview Panel */}
            <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {t('login.previewAccess')}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t('login.previewDesc')}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => quickPreviewLogin('super_admin')}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap truncate cursor-pointer"
                >
                  {t('login.demoSuperAdmin')}
                </button>
                <button
                  type="button"
                  onClick={() => quickPreviewLogin('aurora_admin')}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap truncate cursor-pointer"
                >
                  {t('login.demoAdmin')}
                </button>
                <button
                  type="button"
                  onClick={() => quickPreviewLogin('aurora_manager')}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap truncate cursor-pointer"
                >
                  {t('login.demoManager')}
                </button>
                <button
                  type="button"
                  onClick={() => quickPreviewLogin('aurora_supervisor')}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap truncate cursor-pointer"
                >
                  {t('login.demoSupervisor')}
                </button>
                <button
                  type="button"
                  onClick={() => quickPreviewLogin('aurora_staff')}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap truncate cursor-pointer"
                >
                  {t('login.demoStaff')}
                </button>
                <button
                  type="button"
                  onClick={() => quickPreviewLogin('saffron_admin')}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-amber-300/60 dark:border-amber-800/70 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-amber-800 dark:text-amber-300 transition-colors whitespace-nowrap truncate cursor-pointer"
                >
                  {t('login.demoCompanyB')}
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Forgot Password OTP Modal */}
      {forgotOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3 className="text-base font-semibold">{t('forgot.title')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                aria-label={tc('actions.close')}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {forgotError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
                {forgotError}
              </div>
            )}

            {forgotDone ? (
              <div className="space-y-4">
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-sm text-emerald-800 dark:text-emerald-300">
                  {t('forgot.resetSuccess')}
                </div>
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium cursor-pointer"
                >
                  {tc('actions.close')}
                </button>
              </div>
            ) : forgotStep === 1 ? (
              <form onSubmit={handleForgotSendOtp} className="space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('forgot.step1')}</p>
                <input
                  type="text"
                  required
                  value={forgotSubdomain}
                  onChange={(e) => setForgotSubdomain(e.target.value)}
                  placeholder={t('login.step1Placeholder')}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
                <input
                  type="text"
                  required
                  value={forgotIdentifier}
                  onChange={(e) => setForgotIdentifier(e.target.value)}
                  placeholder={tc('common.username')}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
                >
                  {t('forgot.sendCode')}
                </button>
              </form>
            ) : forgotStep === 2 ? (
              <form onSubmit={handleForgotVerifyStep} className="space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('forgot.step2')}</p>
                {forgotPreviewOtp && (
                  <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 text-xs flex items-center justify-between">
                    <span>{t('forgot.demoOtpNote')}</span>
                    <button
                      type="button"
                      onClick={() => setForgotOtp(forgotPreviewOtp)}
                      className="font-mono-num font-semibold text-blue-700 dark:text-blue-300 cursor-pointer"
                    >
                      {forgotPreviewOtp}
                    </button>
                  </div>
                )}
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={forgotOtp}
                  onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full px-3 py-2.5 text-center font-mono-num text-lg tracking-widest rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
                >
                  {t('forgot.verifyOtp')}
                </button>
                {resendCooldown > 0 && (
                  <div className="text-center text-xs text-slate-500 font-mono-num">
                    {t('forgot.resendIn')} {resendCooldown}s
                  </div>
                )}
              </form>
            ) : (
              <form onSubmit={handleForgotResetFinal} className="space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('forgot.step3')}</p>
                <input
                  type="password"
                  required
                  value={forgotNewPw}
                  onChange={(e) => setForgotNewPw(e.target.value)}
                  placeholder={t('forgot.newPassword')}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
                <input
                  type="password"
                  required
                  value={forgotConfirmPw}
                  onChange={(e) => setForgotConfirmPw(e.target.value)}
                  placeholder={t('forgot.confirmPassword')}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
                >
                  {tc('actions.confirm')}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
