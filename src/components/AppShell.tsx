import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  Shield,
  ClipboardCheck,
  CheckSquare,
  Thermometer,
  MessageSquare,
  Megaphone,
  BellRing,
  Users,
  FileText,
  BarChart3,
  Settings,
  LogOut,
  Bell,
  Menu,
  X,
  Sun,
  Moon,
  ArrowLeft,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getRolePermissions } from '../lib/securityCore';
import { LanguageToggle } from './LanguageToggle';
import type { AppView } from '../types';

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const { t } = useTranslation('common');
  const { t: td } = useTranslation('dashboard');
  const { t: tn } = useTranslation('notifications');
  const {
    session,
    activeCompany,
    activeData,
    activeView,
    setActiveView,
    language,
    setUserLanguage,
    darkMode,
    toggleDarkMode,
    logout,
    inspectCompanyContext,
    markAllNotificationsRead,
    ringingAlarm,
    snoozeRingingAlarm,
    dismissRingingAlarm,
    toast,
  } = useApp();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  if (!session) return null;
  const perms = getRolePermissions(session.role);

  const unreadNotifs = activeData
    ? activeData.notifications.filter(
        (n) => !n.read && (n.recipientId === 'all' || n.recipientId === session.userId)
      )
    : [];
  const pendingVerifications = activeData
    ? activeData.submissions.filter(
        (s) => s.status === 'submitted' || s.status === 'under_review'
      ).length
    : 0;

  const navItems: Array<{
    id: AppView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
    count?: number;
  }> = [
    { id: 'super_admin', label: t('nav.superAdmin'), icon: Shield, visible: perms.canAccessSuperAdmin },
    { id: 'dashboard', label: t('nav.dashboard'), icon: LayoutDashboard, visible: Boolean(activeCompany) },
    { id: 'checklists', label: t('nav.checklists'), icon: ClipboardCheck, visible: Boolean(activeCompany) },
    {
      id: 'verification',
      label: t('nav.verification'),
      icon: CheckSquare,
      visible: Boolean(activeCompany),
      count: perms.canApproveSubmissions ? pendingVerifications : undefined,
    },
    { id: 'temperature', label: t('nav.temperature'), icon: Thermometer, visible: Boolean(activeCompany) },
    { id: 'chat', label: t('nav.chat'), icon: MessageSquare, visible: Boolean(activeCompany) },
    { id: 'notices', label: t('nav.notices'), icon: Megaphone, visible: Boolean(activeCompany) },
    { id: 'alarms', label: t('nav.alarms'), icon: BellRing, visible: Boolean(activeCompany) },
    {
      id: 'employees',
      label: t('nav.employees'),
      icon: Users,
      visible: Boolean(activeCompany) && (perms.canViewAllEmployees || perms.canCreateEmployees),
    },
    {
      id: 'reports',
      label: t('nav.reports'),
      icon: BarChart3,
      visible: Boolean(activeCompany) && perms.canViewReports,
    },
    {
      id: 'audit',
      label: t('nav.audit'),
      icon: FileText,
      visible: Boolean(activeCompany) && perms.canViewAuditLogs,
    },
    { id: 'settings', label: t('nav.settings'), icon: Settings, visible: true },
  ];

  const handleNavClick = (view: AppView) => {
    setActiveView(view);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-dvh flex bg-slate-50 dark:bg-[#0B1220] text-slate-900 dark:text-slate-100">
      {/* Mobile Overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Sidebar (automatically flips to right edge in Arabic RTL) */}
      <aside
        className={`fixed lg:sticky top-0 start-0 z-50 h-dvh w-64 shrink-0 bg-[#0F172A] text-slate-100 border-e border-slate-800 flex flex-col transition-transform duration-200 ${
          mobileNavOpen
            ? 'translate-x-0'
            : language === 'ar'
            ? 'translate-x-full lg:translate-x-0'
            : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            {activeCompany?.logoUrl ? (
              <img
                src={activeCompany.logoUrl}
                alt={activeCompany.name}
                className="w-8 h-8 rounded-lg object-cover shrink-0 border border-slate-700"
              />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center shrink-0">
                <Shield className="w-4 h-4 text-blue-400" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-bold truncate text-white">{t('appName')}</div>
              <div className="text-[11px] text-slate-400 truncate">
                {activeCompany ? `${activeCompany.subdomain}.kitchen.com` : t('roles.super_admin')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label={t('actions.close')}
            className="lg:hidden p-1 rounded hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Return to Super Admin Global Console banner */}
        {session.role === 'super_admin' && activeCompany && (
          <button
            type="button"
            onClick={() => inspectCompanyContext(null)}
            className="mx-3 mt-3 px-3 py-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-xs font-medium text-blue-300 flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{td('superAdmin.exitContext')}</span>
          </button>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && item.count > 0 && (
                    <span className="font-mono-num text-xs px-1.5 py-0.5 rounded bg-white/15">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-2">
          <div className="px-3 py-2 rounded-lg bg-slate-900/80 text-xs">
            <div className="font-semibold text-white truncate">{session.fullName}</div>
            <div className="text-slate-400 flex items-center gap-1.5 truncate">
              <span>{t(`roles.${session.role}`)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{session.employeeCode}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('nav.logout')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              {activeCompany && (
                <>
                  <span className="hidden sm:inline text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                    {activeCompany.name}
                  </span>
                  <span className="hidden sm:inline text-slate-400">/</span>
                </>
              )}
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {t(`nav.${activeView === 'super_admin' ? 'superAdmin' : activeView}`)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden md:block">
              <LanguageToggle value={language} onChange={setUserLanguage} compact />
            </div>
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? t('theme.light') : t('theme.dark')}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications popover */}
            {activeData && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label={tn('title')}
                  className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotifs.length > 0 && (
                    <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-mono-num flex items-center justify-center">
                      {unreadNotifs.length}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute end-0 mt-2 w-80 max-w-[90vw] bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg overflow-hidden z-50">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-xs font-semibold">{tn('title')}</span>
                      <button
                        type="button"
                        onClick={() => {
                          markAllNotificationsRead();
                          setNotifOpen(false);
                        }}
                        className="text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        {tn('markAllRead')}
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {activeData.notifications.length === 0 ? (
                        <div className="p-4 text-xs text-center text-slate-500">{tn('empty')}</div>
                      ) : (
                        activeData.notifications.slice(0, 8).map((n) => (
                          <div
                            key={n.id}
                            className={`p-3 text-xs space-y-1 ${
                              n.read ? 'opacity-65' : 'bg-blue-50/40 dark:bg-blue-950/20'
                            }`}
                          >
                            <div className="font-semibold text-slate-900 dark:text-white">{n.title}</div>
                            <div className="text-slate-600 dark:text-slate-400">{n.body}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Ringing Alarm Modal */}
      {ringingAlarm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] bg-black/70 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm bg-white dark:bg-[#0F172A] border border-amber-400 rounded-xl p-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-amber-100 dark:bg-amber-950/50 flex items-center justify-center">
              <BellRing className="w-6 h-6 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-medium text-amber-600 dark:text-amber-400">
                {tn('alarms.ringing')}
              </div>
              <h3 className="text-lg font-bold">{ringingAlarm.title}</h3>
              <p className="text-xs text-slate-500 font-mono-num">{ringingAlarm.time}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={snoozeRingingAlarm}
                className="flex-1 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium cursor-pointer"
              >
                {tn('alarms.snoozeNow')}
              </button>
              <button
                type="button"
                onClick={dismissRingingAlarm}
                className="flex-1 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium cursor-pointer"
              >
                {tn('alarms.dismiss')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 end-5 z-[60] max-w-sm px-4 py-3 rounded-lg text-xs font-medium shadow-lg border ${
            toast.type === 'error'
              ? 'bg-red-950 border-red-800 text-red-100'
              : toast.type === 'info'
              ? 'bg-slate-900 border-slate-700 text-white'
              : 'bg-emerald-950 border-emerald-800 text-emerald-100'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};
