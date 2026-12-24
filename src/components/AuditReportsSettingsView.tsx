import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock, Printer, Download, ShieldCheck, Sun, Moon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getLocaleTag } from '../i18n';
import { LanguageToggle } from './LanguageToggle';
import { TotpQrPanel } from './TotpQrPanel';

export const AuditView: React.FC = () => {
  const { t } = useTranslation('notifications');
  const { t: tc } = useTranslation('common');
  const { activeData, language } = useApp();

  if (!activeData) return null;
  const locale = getLocaleTag(language);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{t('audit.title')}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('audit.subtitle')}</p>
      </div>

      <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2">
        <Lock className="w-4 h-4 text-slate-500 shrink-0" />
        <span>{t('audit.immutableBanner')}</span>
      </div>

      <div className="rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <th className="py-3 px-4 text-start font-medium">{t('audit.actor')}</th>
                <th className="py-3 px-4 text-start font-medium">{t('audit.action')}</th>
                <th className="py-3 px-4 text-start font-medium">{t('audit.target')}</th>
                <th className="py-3 px-4 text-start font-medium">{t('audit.details')}</th>
                <th className="py-3 px-4 text-end font-medium">{t('audit.timestamp')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {activeData.auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    {tc('common.noData')}
                  </td>
                </tr>
              ) : (
                activeData.auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-white">{log.actorName}</div>
                      <div className="text-slate-500">{tc(`roles.${log.actorRole}`)}</div>
                    </td>
                    <td className="py-3 px-4 font-mono-num font-medium text-blue-600 dark:text-blue-400">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-slate-500">{log.targetType}</td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-md">{log.details}</td>
                    <td className="py-3 px-4 font-mono-num text-end text-slate-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString(locale)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const ReportsView: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const { t: tc } = useTranslation('common');
  const { activeCompany, activeData } = useApp();

  if (!activeCompany || !activeData) return null;

  const approved = activeData.submissions.filter((s) => s.status === 'approved').length;
  const rejected = activeData.submissions.filter((s) => s.status === 'rejected').length;
  const pending = activeData.submissions.filter(
    (s) => s.status === 'pending' || s.status === 'in_progress' || s.status === 'submitted'
  ).length;
  const alerts = activeData.temperatureLogs.filter((l) => l.isAlert).length;

  const exportCsv = (type: 'temp' | 'audit') => {
    let csv = '';
    if (type === 'temp') {
      csv = [
        'Timestamp,Equipment,Reading(C),Min,Max,Alert,Employee',
        ...activeData.temperatureLogs.map((l) =>
          [l.createdAt, `"${l.equipmentName}"`, l.reading, l.minTemp, l.maxTemp, l.isAlert ? 'ALERT' : 'OK', `"${l.employeeName}"`].join(',')
        ),
      ].join('\n');
    } else {
      csv = [
        'Timestamp,Actor,Role,Action,Target,Details',
        ...activeData.auditLogs.map((a) =>
          [a.createdAt, `"${a.actorName}"`, a.actorRole, a.action, a.targetType, `"${a.details.replace(/"/g, '""')}"`].join(',')
        ),
      ].join('\n');
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeCompany.subdomain}-${type}-report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{t('reports.title')}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('reports.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{tc('actions.printReport')}</span>
          </button>
          <button
            type="button"
            onClick={() => exportCsv('temp')}
            className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('reports.exportTemp')}</span>
          </button>
          <button
            type="button"
            onClick={() => exportCsv('audit')}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('reports.exportAudit')}</span>
          </button>
        </div>
      </div>

      <section className="p-6 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-semibold">{t('reports.summary')}</h2>
            <p className="text-xs text-slate-500">{activeCompany.name} · {activeCompany.companyCode}</p>
          </div>
          <span className="font-mono-num text-xs text-slate-500">
            {new Date().toISOString().slice(0, 10)}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">{t('kpi.approvedTasks')}</div>
            <div className="text-2xl font-bold font-mono-num text-emerald-600 dark:text-emerald-400">{approved}</div>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">{t('kpi.pendingApprovals')}</div>
            <div className="text-2xl font-bold font-mono-num text-amber-600 dark:text-amber-400">{pending}</div>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">{t('kpi.rejectedTasks')}</div>
            <div className="text-2xl font-bold font-mono-num text-red-600 dark:text-red-400">{rejected}</div>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">{t('kpi.tempAlerts')}</div>
            <div className="text-2xl font-bold font-mono-num text-red-600 dark:text-red-400">{alerts}</div>
          </div>
        </div>
      </section>
    </div>
  );
};

export const SettingsView: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const { t: tc } = useTranslation('common');
  const {
    session,
    activeCompany,
    language,
    setUserLanguage,
    darkMode,
    toggleDarkMode,
    enrollCurrentUser2FA,
    confirmCurrentUser2FA,
    showToast,
  } = useApp();

  const [enrollData, setEnrollData] = useState<{ secret: string; recoveryCodes: string[] } | null>(null);
  const [verifyCode, setVerifyCode] = useState('');

  if (!session) return null;
  const locale = getLocaleTag(language);

  const handleStartEnroll = () => {
    setEnrollData(enrollCurrentUser2FA());
    setVerifyCode('');
  };

  const handleConfirmEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollData) return;
    const ok = await confirmCurrentUser2FA(enrollData.secret, verifyCode, enrollData.recoveryCodes);
    if (ok) {
      showToast(t('settings.enrolled'), 'success');
      setEnrollData(null);
    } else {
      showToast('Invalid 6-digit code', 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-2xl font-bold tracking-tight">{t('settings.title')}</h1>

      {/* Independent Per-User Language Setting */}
      <section className="p-6 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold">{t('settings.personalLang')}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t('settings.langDesc')}</p>
        </div>
        <LanguageToggle
          value={language}
          onChange={(lang) => {
            setUserLanguage(lang);
            showToast(tc('language.saved'), 'success');
          }}
        />
      </section>

      {/* Theme Toggle */}
      <section className="p-6 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold">{t('settings.appearance')}</h2>
          <p className="text-xs text-slate-500">{darkMode ? tc('theme.dark') : tc('theme.light')}</p>
        </div>
        <button
          type="button"
          onClick={toggleDarkMode}
          className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-2 cursor-pointer"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          <span>{darkMode ? tc('theme.light') : tc('theme.dark')}</span>
        </button>
      </section>

      {/* Two-Factor Authentication */}
      <section className="p-6 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{t('settings.twoFactor')}</span>
            </h2>
            <p className="text-xs text-slate-500">
              {session.totpVerified ? t('settings.enrolled') : t('settings.notEnrolled')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleStartEnroll}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
          >
            {t('settings.reEnroll')}
          </button>
        </div>

        {enrollData && (
          <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            <TotpQrPanel
              secret={enrollData.secret}
              username={session.username}
              companyName={activeCompany?.name || 'Kitchen Management'}
              recoveryCodes={enrollData.recoveryCodes}
            />
            <form onSubmit={handleConfirmEnroll} className="flex gap-2">
              <input
                type="text"
                required
                maxLength={6}
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="flex-1 px-3 py-2 font-mono-num text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
              >
                {tc('actions.confirm')}
              </button>
            </form>
          </div>
        )}
      </section>

      {/* Active Session Info */}
      <section className="p-6 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
        <h2 className="text-sm font-semibold">{t('settings.sessionInfo')}</h2>
        <div className="text-slate-600 dark:text-slate-400">
          {session.fullName} · {tc(`roles.${session.role}`)} · {session.email}
        </div>
        <div className="text-slate-500 font-mono-num">
          {t('settings.sessionExpires')}: {new Date(session.expiresAt).toLocaleString(locale)}
        </div>
      </section>
    </div>
  );
};
