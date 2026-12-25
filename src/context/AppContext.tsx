import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import type {
  Alarm,
  AlarmHistoryEntry,
  AppNotification,
  AppView,
  AuditLog,
  AuthSession,
  ChecklistSubmission,
  ChecklistTemplate,
  Company,
  CompanyRole,
  Employee,
  Equipment,
  KitchenSection,
  Language,
  Notice,
  PlatformBackupSnapshot,
  TenantWorkspaceData,
} from '../types';
import {
  createInitialSeedState,
  DEFAULT_KITCHEN_SECTIONS,
  SUPER_ADMIN_ACCOUNT,
  type AppDatabaseState,
} from '../lib/seedData';
import {
  getFirebaseAuth,
  googleProvider,
  SUPER_ADMIN_EMAIL,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  canTransitionSubmission,
  evaluateTemperature,
  findTenantCompany,
  isSessionRestorable,
  LOCKOUT_DURATION_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
  normalizeDigits,
  requiresTwoFactor,
  SESSION_TTL_MS,
  validateNewEmployee,
  type EmployeeFormInput,
} from '../lib/securityCore';
import {
  generateRecoveryCodes,
  generateSixDigitOtp,
  generateTotpSecret,
  hashPassword,
  sha256Hex,
  verifyPassword,
  verifyTotpCode,
} from '../lib/cryptoTotp';
import { playAlarmRingtone, showBrowserNotification } from '../lib/audioAlarms';
import { switchLanguage } from '../i18n';

const DB_STORAGE_KEY = 'km_enterprise_db_v1';
const THEME_STORAGE_KEY = 'km_theme_v1';
const SESSION_STORAGE_KEY = 'km_auth_session_v1';
const VIEW_STORAGE_KEY = 'km_active_view_v1';
const VALID_APP_VIEWS: ReadonlyArray<AppView> = [
  'dashboard',
  'super_admin',
  'checklists',
  'verification',
  'temperature',
  'chat',
  'notices',
  'alarms',
  'employees',
  'audit',
  'reports',
  'settings',
];

interface ResetOtpState {
  email: string;
  companyId: string;
  employeeId: string;
  codeHash: string;
  previewCode: string;
  expiresAt: number;
  attempts: number;
}

interface PendingLogin2FA {
  employee: Employee | null;
  company: Company | null;
  isSuperAdmin: boolean;
  needsEnrollment: boolean;
  enrollSecret?: string;
  enrollRecoveryCodes?: string[];
}

interface AppContextValue {
  ready: boolean;
  db: AppDatabaseState;
  session: AuthSession | null;
  firebaseUser: User | null;
  activeCompany: Company | null;
  activeData: TenantWorkspaceData | null;
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  language: Language;
  setUserLanguage: (lang: Language) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  pending2FA: PendingLogin2FA | null;
  clearPending2FA: () => void;
  ringingAlarm: Alarm | null;
  snoozeRingingAlarm: () => void;
  dismissRingingAlarm: () => void;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;

  // Auth actions
  attemptCredentialsLogin: (params: {
    subdomainOrName: string;
    companyCode: string;
    username: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string; require2FA?: boolean; needsEnrollment?: boolean }>;
  complete2FALogin: (code: string, isRecovery?: boolean) => Promise<{ ok: boolean; error?: string }>;
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;

  // Password reset OTP
  requestPasswordResetOtp: (subdomain: string, identifier: string) => Promise<{ ok: boolean; previewOtp?: string; message: string }>;
  verifyResetOtpAndChangePassword: (otp: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;

  // Super Admin actions
  inspectCompanyContext: (companyId: string | null) => void;
  createCompany: (params: {
    name: string;
    subdomain: string;
    companyCode: string;
    country: string;
    plan: Company['plan'];
    brandColor: string;
    requireStaff2FA: boolean;
  }) => { ok: boolean; error?: string };
  toggleCompanyStatus: (companyId: string) => void;
  deleteCompany: (companyId: string) => { ok: boolean; error?: string };
  createEmployee: (input: EmployeeFormInput & { companyName?: string; status: 'active' | 'suspended'; permissions: string[] }) => Promise<{
    ok: boolean;
    errors?: Record<string, string>;
    totpSecret?: string;
    recoveryCodes?: string[];
    companyName?: string;
    companyCode?: string;
    subdomain?: string;
  }>;
  toggleEmployeeStatus: (employeeId: string) => void;
  createBackupSnapshot: (note: string) => void;

  // Checklist & section actions
  addSection: (name: string, category: string) => void;
  updateSection: (sectionId: string, name: string, status: KitchenSection['status']) => void;
  saveChecklistTemplate: (tpl: Omit<ChecklistTemplate, 'id' | 'companyId' | 'version' | 'createdAt'> & { id?: string }) => void;
  submitChecklistTask: (params: {
    submissionId: string;
    status: 'in_progress' | 'submitted';
    temperatureReading?: number;
    photoUrl?: string;
    employeeComment?: string;
  }) => { ok: boolean; error?: string };
  reviewChecklistSubmission: (params: {
    submissionId: string;
    decision: 'under_review' | 'approved' | 'rejected';
    supervisorComment?: string;
    rejectionReason?: string;
  }) => { ok: boolean; error?: string };

  // Temperature monitoring
  addEquipment: (eq: Omit<Equipment, 'id' | 'companyId' | 'createdAt'>) => void;
  logTemperatureReading: (equipmentId: string, reading: number) => void;
  recordCorrectiveAction: (logId: string, action: string) => void;
  verifyTemperatureLog: (logId: string) => void;

  // Chat & Notices
  sendChatMessage: (text: string, attachmentUrl?: string) => void;
  publishNotice: (notice: Omit<Notice, 'id' | 'companyId' | 'authorId' | 'authorName' | 'authorRole' | 'readBy' | 'createdAt'>) => void;
  markNoticeRead: (noticeId: string) => void;
  toggleNoticePin: (noticeId: string) => void;

  // Alarms & Notifications
  saveAlarm: (alarm: Omit<Alarm, 'id' | 'companyId' | 'ownerId' | 'createdAt'> & { id?: string }) => void;
  deleteAlarm: (alarmId: string) => void;
  toggleAlarm: (alarmId: string) => void;
  markAllNotificationsRead: () => void;

  // User 2FA re-enrollment
  enrollCurrentUser2FA: () => { secret: string; recoveryCodes: string[] };
  confirmCurrentUser2FA: (secret: string, code: string, recoveryCodes: string[]) => Promise<boolean>;
}

const AppContext = createContext<AppContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [db, setDb] = useState<AppDatabaseState>({
    companies: [],
    employees: [],
    tenants: {},
    backups: [],
  });
  const [session, setSession] = useState<AuthSession | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('km_lang') : null;
    return saved === 'bn' || saved === 'en' || saved === 'ar' ? saved : 'en';
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved !== 'light';
  });
  const [pending2FA, setPending2FA] = useState<PendingLogin2FA | null>(null);
  const [ringingAlarm, setRingingAlarm] = useState<Alarm | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const resetOtpRef = useRef<ResetOtpState | null>(null);
  const lastAlarmMinuteRef = useRef<string>('');
  const snoozeMapRef = useRef<Record<string, number>>({});

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  }, []);

  // Theme sync
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    }
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => setDarkMode((prev) => !prev), []);

  // Initialize DB & Firebase connection check
  useEffect(() => {
    let cancelled = false;
    async function boot() {
      let initial: AppDatabaseState | null = null;
      try {
        const raw = window.localStorage.getItem(DB_STORAGE_KEY);
        if (raw) {
          initial = JSON.parse(raw) as AppDatabaseState;
        }
      } catch {
        initial = null;
      }
      if (!initial || !Array.isArray(initial.companies)) {
        initial = await createInitialSeedState();
        try {
          window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(initial));
        } catch {
          // Ignore storage quota errors
        }
      }
      if (!cancelled) {
        setDb(initial);
        try {
          const rawSession = window.localStorage.getItem(SESSION_STORAGE_KEY);
          if (rawSession) {
            const parsed = JSON.parse(rawSession) as AuthSession;
            if (isSessionRestorable(parsed, initial.companies, initial.employees)) {
              const sanitizedSession: AuthSession =
                parsed.role === 'super_admin' &&
                parsed.activeViewCompanyId &&
                !initial.companies.some((c) => c.id === parsed.activeViewCompanyId)
                  ? { ...parsed, activeViewCompanyId: null }
                  : parsed;
              setSession(sanitizedSession);
              const savedView = window.localStorage.getItem(VIEW_STORAGE_KEY) as AppView | null;
              if (savedView && VALID_APP_VIEWS.includes(savedView)) {
                setActiveView(savedView);
              } else {
                setActiveView(
                  sanitizedSession.role === 'super_admin' && !sanitizedSession.activeViewCompanyId
                    ? 'super_admin'
                    : 'dashboard'
                );
              }
            } else {
              window.localStorage.removeItem(SESSION_STORAGE_KEY);
              window.localStorage.removeItem(VIEW_STORAGE_KEY);
            }
          }
        } catch {
          window.localStorage.removeItem(SESSION_STORAGE_KEY);
          window.localStorage.removeItem(VIEW_STORAGE_KEY);
        }
        setReady(true);
      }
      testFirestoreConnection().catch(() => {});
    }
    boot();

    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  // Persist DB updates locally
  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota errors on large base64 photos
    }
  }, [db, ready]);

  // Persist authenticated session and active view across page reloads
  useEffect(() => {
    if (!ready) return;
    try {
      if (session) {
        window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [session, ready]);

  useEffect(() => {
    if (!ready) return;
    try {
      if (session) {
        window.localStorage.setItem(VIEW_STORAGE_KEY, activeView);
      } else {
        window.localStorage.removeItem(VIEW_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [activeView, session, ready]);

  // Register PWA service worker
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  // Active tenant scoping (strictly locked for non-super-admins!)
  const activeCompanyId = session
    ? session.role === 'super_admin'
      ? session.activeViewCompanyId ?? null
      : session.companyId
    : null;
  const activeCompany = activeCompanyId
    ? db.companies.find((c) => c.id === activeCompanyId) ?? null
    : null;
  const activeData = activeCompanyId ? db.tenants[activeCompanyId] ?? null : null;

  // Helper to append immutable audit log inside a tenant
  const appendAudit = (
    draft: AppDatabaseState,
    companyId: string,
    actor: { id: string; name: string; role: AuthSession['role'] },
    action: string,
    targetType: string,
    targetId: string,
    details: string
  ) => {
    const tenant = draft.tenants[companyId];
    if (!tenant) return;
    const entry: AuditLog = {
      id: makeId('aud'),
      companyId,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      targetType,
      targetId,
      details,
      createdAt: new Date().toISOString(),
    };
    draft.tenants[companyId] = {
      ...tenant,
      auditLogs: [entry, ...tenant.auditLogs].slice(0, 300),
    };
  };

  const pushNotification = (
    draft: AppDatabaseState,
    companyId: string,
    notif: Omit<AppNotification, 'id' | 'companyId' | 'read' | 'createdAt'>
  ) => {
    const tenant = draft.tenants[companyId];
    if (!tenant) return;
    const item: AppNotification = {
      id: makeId('ntf'),
      companyId,
      read: false,
      createdAt: new Date().toISOString(),
      ...notif,
    };
    draft.tenants[companyId] = {
      ...tenant,
      notifications: [item, ...tenant.notifications].slice(0, 100),
    };
  };

  // Alarm engine ticking every second
  useEffect(() => {
    if (!session || !activeData) return;
    const interval = setInterval(() => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;
      const dayOfWeek = now.getDay();
      const todayISO = now.toISOString().slice(0, 10);

      // Check snoozed alarms
      for (const alarm of activeData.alarms) {
        if (!alarm.enabled || alarm.ownerId !== session.userId) continue;
        const snoozeUntil = snoozeMapRef.current[alarm.id];
        if (snoozeUntil && Date.now() >= snoozeUntil) {
          delete snoozeMapRef.current[alarm.id];
          setRingingAlarm(alarm);
          playAlarmRingtone(alarm.ringtone);
          showBrowserNotification(alarm.title, alarm.description || currentHHMM);
          return;
        }
      }

      if (lastAlarmMinuteRef.current === currentHHMM) return;
      const due = activeData.alarms.find((a) => {
        if (!a.enabled || a.ownerId !== session.userId) return false;
        if (a.time !== currentHHMM) return false;
        if (a.scheduleType === 'daily') return true;
        if (a.scheduleType === 'weekly') return a.days.includes(dayOfWeek);
        return a.customDate === todayISO;
      });
      if (due) {
        lastAlarmMinuteRef.current = currentHHMM;
        setRingingAlarm(due);
        playAlarmRingtone(due.ringtone);
        showBrowserNotification(due.title, due.description || currentHHMM);
        setDb((prev) => {
          const cid = activeCompanyId;
          if (!cid || !prev.tenants[cid]) return prev;
          const hist: AlarmHistoryEntry = {
            id: makeId('ah'),
            alarmId: due.id,
            companyId: cid,
            ownerId: session.userId,
            title: due.title,
            action: 'triggered',
            timestamp: new Date().toISOString(),
          };
          return {
            ...prev,
            tenants: {
              ...prev.tenants,
              [cid]: {
                ...prev.tenants[cid],
                alarmHistory: [hist, ...prev.tenants[cid].alarmHistory].slice(0, 100),
              },
            },
          };
        });
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [session, activeData, activeCompanyId]);

  const snoozeRingingAlarm = useCallback(() => {
    if (!ringingAlarm || !activeCompanyId || !session) return;
    snoozeMapRef.current[ringingAlarm.id] = Date.now() + (ringingAlarm.snoozeMinutes || 5) * 60_000;
    const hist: AlarmHistoryEntry = {
      id: makeId('ah'),
      alarmId: ringingAlarm.id,
      companyId: activeCompanyId,
      ownerId: session.userId,
      title: ringingAlarm.title,
      action: 'snoozed',
      timestamp: new Date().toISOString(),
    };
    setDb((prev) => ({
      ...prev,
      tenants: {
        ...prev.tenants,
        [activeCompanyId]: {
          ...prev.tenants[activeCompanyId],
          alarmHistory: [hist, ...prev.tenants[activeCompanyId].alarmHistory].slice(0, 100),
        },
      },
    }));
    setRingingAlarm(null);
  }, [ringingAlarm, activeCompanyId, session]);

  const dismissRingingAlarm = useCallback(() => {
    if (!ringingAlarm || !activeCompanyId || !session) return;
    const hist: AlarmHistoryEntry = {
      id: makeId('ah'),
      alarmId: ringingAlarm.id,
      companyId: activeCompanyId,
      ownerId: session.userId,
      title: ringingAlarm.title,
      action: 'dismissed',
      timestamp: new Date().toISOString(),
    };
    setDb((prev) => ({
      ...prev,
      tenants: {
        ...prev.tenants,
        [activeCompanyId]: {
          ...prev.tenants[activeCompanyId],
          alarmHistory: [hist, ...prev.tenants[activeCompanyId].alarmHistory].slice(0, 100),
        },
      },
    }));
    setRingingAlarm(null);
  }, [ringingAlarm, activeCompanyId, session]);

  const setUserLanguage = useCallback(
    (lang: Language) => {
      setLanguageState(lang);
      switchLanguage(lang);
      if (session) {
        setSession((prev) => (prev ? { ...prev, language: lang } : null));
        if (session.role !== 'super_admin') {
          setDb((prev) => ({
            ...prev,
            employees: prev.employees.map((e) =>
              e.id === session.userId ? { ...e, language: lang } : e
            ),
          }));
        }
      }
    },
    [session]
  );

  // AUTH: Multi-step enterprise credential login
  const attemptCredentialsLogin = useCallback(
    async (params: {
      subdomainOrName: string;
      companyCode: string;
      username: string;
      password: string;
    }) => {
      const normalizedSub = params.subdomainOrName.trim().toLowerCase();
      const normalizedCode = normalizeDigits(params.companyCode).trim();
      const normalizedUser = params.username.trim().toLowerCase();

      // Platform Owner Super Admin credential login (kitchen-management-app / 0000)
      if (
        normalizedSub === SUPER_ADMIN_ACCOUNT.companyName.toLowerCase() &&
        normalizedCode === SUPER_ADMIN_ACCOUNT.companyCode
      ) {
        const secKey = 'km_super_admin_sec_v1';
        let sec: {
          totpSecretBase32?: string;
          recoveryCodeHashes?: string[];
          failedAttempts: number;
          lockedUntil?: string | null;
        } = { failedAttempts: 0, lockedUntil: null };
        try {
          const rawSec = window.localStorage.getItem(secKey);
          if (rawSec) sec = { ...sec, ...JSON.parse(rawSec) };
        } catch {
          // Ignore corrupt local state
        }

        if (sec.lockedUntil && new Date(sec.lockedUntil).getTime() > Date.now()) {
          return { ok: false, error: 'lockoutError' };
        }

        const userMatches =
          normalizedUser === SUPER_ADMIN_ACCOUNT.username.toLowerCase() ||
          normalizedUser === SUPER_ADMIN_ACCOUNT.email.toLowerCase();
        const pwValid = userMatches
          ? await verifyPassword(params.password, SUPER_ADMIN_ACCOUNT.passwordHash)
          : false;

        if (!userMatches || !pwValid) {
          const nextAttempts = (sec.failedAttempts || 0) + 1;
          const lockedUntil =
            nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS
              ? new Date(Date.now() + LOCKOUT_DURATION_MS).toISOString()
              : null;
          window.localStorage.setItem(
            secKey,
            JSON.stringify({ ...sec, failedAttempts: nextAttempts, lockedUntil })
          );
          return { ok: false, error: lockedUntil ? 'lockoutError' : 'invalidCredentials' };
        }

        window.localStorage.setItem(
          secKey,
          JSON.stringify({ ...sec, failedAttempts: 0, lockedUntil: null })
        );

        if (!sec.totpSecretBase32) {
          const enrollSecret = generateTotpSecret();
          const enrollRecoveryCodes = generateRecoveryCodes(8);
          setPending2FA({
            employee: null,
            company: {
              id: 'platform_super_admin',
              name: SUPER_ADMIN_ACCOUNT.companyName,
              subdomain: SUPER_ADMIN_ACCOUNT.companyName,
              companyCode: SUPER_ADMIN_ACCOUNT.companyCode,
              status: 'active',
              plan: 'enterprise',
              country: SUPER_ADMIN_ACCOUNT.country,
              brandColor: '#2563EB',
              requireStaff2FA: true,
              createdAt: new Date().toISOString(),
            },
            isSuperAdmin: true,
            needsEnrollment: true,
            enrollSecret,
            enrollRecoveryCodes,
          });
          return { ok: true, require2FA: true, needsEnrollment: true };
        }

        setPending2FA({
          employee: null,
          company: null,
          isSuperAdmin: true,
          needsEnrollment: false,
        });
        return { ok: true, require2FA: true, needsEnrollment: false };
      }

      const company = findTenantCompany(db.companies, params.subdomainOrName, normalizedCode);
      if (!company) {
        return { ok: false, error: 'invalidCompany' };
      }
      if (company.status !== 'active') {
        return { ok: false, error: 'suspendedAccount' };
      }
      const emp = db.employees.find(
        (e) =>
          e.companyId === company.id &&
          e.username.toLowerCase() === normalizedUser
      );
      if (!emp) {
        return { ok: false, error: 'invalidCredentials' };
      }
      if (emp.status !== 'active') {
        return { ok: false, error: 'suspendedAccount' };
      }
      if (emp.lockedUntil && new Date(emp.lockedUntil).getTime() > Date.now()) {
        return { ok: false, error: 'lockoutError' };
      }
      const valid = await verifyPassword(params.password, emp.passwordHash);
      if (!valid) {
        const nextAttempts = emp.failedAttempts + 1;
        const lock = nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS
          ? new Date(Date.now() + LOCKOUT_DURATION_MS).toISOString()
          : null;
        setDb((prev) => {
          const t = prev.tenants[company.id];
          return {
            ...prev,
            employees: prev.employees.map((item) =>
              item.id === emp.id ? { ...item, failedAttempts: nextAttempts, lockedUntil: lock } : item
            ),
            tenants: t
              ? {
                  ...prev.tenants,
                  [company.id]: {
                    ...t,
                    loginHistory: [
                      {
                        id: makeId('lh'),
                        companyId: company.id,
                        username: emp.username,
                        status: (lock ? 'locked' : 'failed_password') as 'locked' | 'failed_password',
                        device: navigator.userAgent.slice(0, 42),
                        timestamp: new Date().toISOString(),
                      },
                      ...t.loginHistory,
                    ].slice(0, 50),
                  },
                }
              : prev.tenants,
          };
        });
        return { ok: false, error: lock ? 'lockoutError' : 'invalidCredentials' };
      }

      // Reset failed attempts
      setDb((prev) => ({
        ...prev,
        employees: prev.employees.map((item) =>
          item.id === emp.id ? { ...item, failedAttempts: 0, lockedUntil: null } : item
        ),
      }));

      if (requiresTwoFactor(emp.role, company)) {
        if (!emp.totpEnabled || !emp.totpSecretBase32) {
          const secret = generateTotpSecret();
          const recoveryCodes = generateRecoveryCodes(8);
          setPending2FA({
            employee: emp,
            company,
            isSuperAdmin: false,
            needsEnrollment: true,
            enrollSecret: secret,
            enrollRecoveryCodes: recoveryCodes,
          });
          return { ok: true, require2FA: true, needsEnrollment: true };
        }
        setPending2FA({
          employee: emp,
          company,
          isSuperAdmin: false,
          needsEnrollment: false,
        });
        return { ok: true, require2FA: true, needsEnrollment: false };
      }

      // Staff without mandatory 2FA
      setUserLanguage(emp.language);
      setSession({
        userId: emp.id,
        companyId: company.id,
        role: emp.role,
        fullName: emp.fullName,
        username: emp.username,
        employeeCode: emp.employeeCode,
        email: emp.email,
        language: emp.language,
        totpVerified: false,
        isFirebaseAuth: false,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
      });
      setActiveView('dashboard');
      return { ok: true };
    },
    [db, setUserLanguage]
  );

  const complete2FALogin = useCallback(
    async (code: string, isRecovery = false) => {
      if (!pending2FA) return { ok: false, error: 'invalidTotp' };

      const superSecKey = 'km_super_admin_sec_v1';
      let superSec: {
        totpSecretBase32?: string;
        recoveryCodeHashes?: string[];
        failedAttempts?: number;
        lockedUntil?: string | null;
      } = {};
      if (pending2FA.isSuperAdmin) {
        try {
          const rawSec = window.localStorage.getItem(superSecKey);
          if (rawSec) superSec = JSON.parse(rawSec);
        } catch {
          superSec = {};
        }
      }

      const secret = pending2FA.needsEnrollment
        ? pending2FA.enrollSecret
        : pending2FA.isSuperAdmin
        ? superSec.totpSecretBase32
        : pending2FA.employee?.totpSecretBase32;

      let verified = false;
      if (isRecovery && pending2FA.isSuperAdmin && !pending2FA.needsEnrollment) {
        const hash = await sha256Hex(code.trim().toUpperCase());
        const hashes = superSec.recoveryCodeHashes || [];
        if (hashes.includes(hash)) {
          verified = true;
          window.localStorage.setItem(
            superSecKey,
            JSON.stringify({
              ...superSec,
              recoveryCodeHashes: hashes.filter((h) => h !== hash),
            })
          );
        }
      } else if (isRecovery && pending2FA.employee && !pending2FA.needsEnrollment) {
        const hash = await sha256Hex(code.trim().toUpperCase());
        if (pending2FA.employee.recoveryCodeHashes.includes(hash)) {
          verified = true;
          // Consume recovery code
          setDb((prev) => ({
            ...prev,
            employees: prev.employees.map((e) =>
              e.id === pending2FA.employee!.id
                ? { ...e, recoveryCodeHashes: e.recoveryCodeHashes.filter((h) => h !== hash) }
                : e
            ),
          }));
        }
      } else if (secret) {
        verified = await verifyTotpCode(secret, code);
      }

      if (!verified) {
        return { ok: false, error: 'invalidTotp' };
      }

      if (pending2FA.isSuperAdmin) {
        if (pending2FA.needsEnrollment && pending2FA.enrollSecret && pending2FA.enrollRecoveryCodes) {
          const hashes = await Promise.all(
            pending2FA.enrollRecoveryCodes.map((c) => sha256Hex(c))
          );
          window.localStorage.setItem(
            superSecKey,
            JSON.stringify({
              totpSecretBase32: pending2FA.enrollSecret,
              recoveryCodeHashes: hashes,
              failedAttempts: 0,
              lockedUntil: null,
            })
          );
        }
        setSession({
          userId: SUPER_ADMIN_ACCOUNT.userId,
          companyId: null,
          activeViewCompanyId: null,
          role: 'super_admin',
          fullName: SUPER_ADMIN_ACCOUNT.fullName,
          username: SUPER_ADMIN_ACCOUNT.username,
          employeeCode: SUPER_ADMIN_ACCOUNT.employeeCode,
          email: SUPER_ADMIN_ACCOUNT.email,
          language,
          totpVerified: true,
          isFirebaseAuth: false,
          expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
        });
        setPending2FA(null);
        setActiveView('super_admin');
        return { ok: true };
      }

      const emp = pending2FA.employee!;
      const company = pending2FA.company!;

      if (pending2FA.needsEnrollment && pending2FA.enrollSecret && pending2FA.enrollRecoveryCodes) {
        const hashes = await Promise.all(
          pending2FA.enrollRecoveryCodes.map((c) => sha256Hex(c))
        );
        setDb((prev) => ({
          ...prev,
          employees: prev.employees.map((e) =>
            e.id === emp.id
              ? {
                  ...e,
                  totpEnabled: true,
                  totpSecretBase32: pending2FA.enrollSecret,
                  recoveryCodeHashes: hashes,
                }
              : e
          ),
        }));
      }

      setDb((prev) => {
        const t = prev.tenants[company.id];
        if (!t) return prev;
        return {
          ...prev,
          tenants: {
            ...prev.tenants,
            [company.id]: {
              ...t,
              loginHistory: [
                {
                  id: makeId('lh'),
                  companyId: company.id,
                  username: emp.username,
                  status: 'success' as const,
                  device: navigator.userAgent.slice(0, 42),
                  timestamp: new Date().toISOString(),
                },
                ...t.loginHistory,
              ].slice(0, 50),
            },
          },
        };
      });

      setUserLanguage(emp.language);
      setSession({
        userId: emp.id,
        companyId: company.id,
        role: emp.role,
        fullName: emp.fullName,
        username: emp.username,
        employeeCode: emp.employeeCode,
        email: emp.email,
        language: emp.language,
        totpVerified: true,
        isFirebaseAuth: false,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
      });
      setPending2FA(null);
      setActiveView('dashboard');
      return { ok: true };
    },
    [pending2FA, language, setUserLanguage]
  );

  const loginWithGoogle = useCallback(async () => {
    try {
      const auth = getFirebaseAuth();
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      const email = (user.email || '').trim().toLowerCase();
      const isOwner = Boolean(email) && user.emailVerified !== false && email === SUPER_ADMIN_EMAIL.toLowerCase();

      if (isOwner) {
        setSession({
          userId: SUPER_ADMIN_ACCOUNT.userId,
          companyId: null,
          activeViewCompanyId: null,
          role: 'super_admin',
          fullName: SUPER_ADMIN_ACCOUNT.fullName,
          username: SUPER_ADMIN_ACCOUNT.username,
          employeeCode: SUPER_ADMIN_ACCOUNT.employeeCode,
          email: SUPER_ADMIN_ACCOUNT.email,
          language,
          totpVerified: true,
          isFirebaseAuth: true,
          expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
        });
        setActiveView('super_admin');
        return { ok: true };
      }

      const matchedEmp = db.employees.find(
        (e) => e.email.trim().toLowerCase() === email && e.status === 'active'
      );
      const matchedCompany = matchedEmp
        ? db.companies.find((c) => c.id === matchedEmp.companyId && c.status === 'active')
        : undefined;

      if (!matchedEmp || !matchedCompany) {
        await signOut(auth).catch(() => {});
        return { ok: false, error: 'unauthorizedGoogleAccount' };
      }

      setUserLanguage(matchedEmp.language);
      setSession({
        userId: matchedEmp.id,
        companyId: matchedCompany.id,
        role: matchedEmp.role,
        fullName: matchedEmp.fullName,
        username: matchedEmp.username,
        employeeCode: matchedEmp.employeeCode,
        email: matchedEmp.email,
        language: matchedEmp.language,
        totpVerified: true,
        isFirebaseAuth: true,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
      });
      setActiveView('dashboard');
      return { ok: true };
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
        return { ok: false, error: 'unauthorizedDomain' };
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { ok: false, error: 'googleCancelled' };
      }
      return { ok: false, error: 'googleSignInFailed' };
    }
  }, [db.companies, db.employees, language, setUserLanguage]);

  const logout = useCallback(async () => {
    setSession(null);
    setPending2FA(null);
    setRingingAlarm(null);
    setActiveView('dashboard');
    try {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      window.localStorage.removeItem(VIEW_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    try {
      await signOut(getFirebaseAuth());
    } catch {
      // Ignore if not signed into Firebase
    }
  }, []);

  // Password reset OTP flow
  const requestPasswordResetOtp = useCallback(
    async (subdomain: string, identifier: string) => {
      const company = findTenantCompany(db.companies, subdomain);
      const code = generateSixDigitOtp();
      if (company) {
        const emp = db.employees.find(
          (e) =>
            e.companyId === company.id &&
            (e.username.toLowerCase() === identifier.trim().toLowerCase() ||
              e.email.toLowerCase() === identifier.trim().toLowerCase())
        );
        if (emp) {
          resetOtpRef.current = {
            email: emp.email,
            companyId: company.id,
            employeeId: emp.id,
            codeHash: await sha256Hex(code),
            previewCode: code,
            expiresAt: Date.now() + 10 * 60_000,
            attempts: 0,
          };
          return { ok: true, previewOtp: code, message: 'genericSent' };
        }
      }
      resetOtpRef.current = null;
      return { ok: true, message: 'genericSent' };
    },
    [db.companies, db.employees]
  );

  const verifyResetOtpAndChangePassword = useCallback(
    async (otp: string, newPassword: string) => {
      const state = resetOtpRef.current;
      if (!state) return { ok: false, error: 'Invalid or expired verification code' };
      if (Date.now() > state.expiresAt || state.attempts >= 5) {
        resetOtpRef.current = null;
        return { ok: false, error: 'Verification code expired or locked' };
      }
      state.attempts += 1;
      const hash = await sha256Hex(otp.trim());
      if (hash !== state.codeHash) {
        return { ok: false, error: 'Incorrect verification code' };
      }
      const pwHash = await hashPassword(newPassword);
      setDb((prev) => {
        const copy = { ...prev };
        copy.employees = prev.employees.map((e) =>
          e.id === state.employeeId
            ? { ...e, passwordHash: pwHash, failedAttempts: 0, lockedUntil: null, updatedAt: new Date().toISOString() }
            : e
        );
        appendAudit(
          copy,
          state.companyId,
          { id: state.employeeId, name: state.email, role: 'staff' },
          'PASSWORD_RESET',
          'employee',
          state.employeeId,
          'Password reset via 6-digit email OTP verification. Previous sessions invalidated.'
        );
        return copy;
      });
      resetOtpRef.current = null;
      return { ok: true };
    },
    []
  );

  // Super Admin Actions
  const inspectCompanyContext = useCallback(
    (companyId: string | null) => {
      if (!session || session.role !== 'super_admin') return;
      setSession((prev) => (prev ? { ...prev, activeViewCompanyId: companyId } : null));
      setActiveView(companyId ? 'dashboard' : 'super_admin');
    },
    [session]
  );

  const createCompany = useCallback(
    (params: {
      name: string;
      subdomain: string;
      companyCode: string;
      country: string;
      plan: Company['plan'];
      brandColor: string;
      requireStaff2FA: boolean;
    }) => {
      if (!session || session.role !== 'super_admin') {
        return { ok: false, error: 'Unauthorized' };
      }
      const sub = params.subdomain.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
      if (sub.length < 2) return { ok: false, error: 'Invalid subdomain' };
      if (!/^\d{4}$/.test(params.companyCode)) return { ok: false, error: 'Company ID must be 4 digits' };
      if (db.companies.some((c) => c.subdomain === sub || c.companyCode === params.companyCode)) {
        return { ok: false, error: 'Subdomain or Company ID already exists' };
      }
      const newCompany: Company = {
        id: makeId('comp'),
        name: params.name.trim(),
        subdomain: sub,
        companyCode: params.companyCode,
        status: 'active',
        plan: params.plan,
        country: params.country.trim() || 'Global',
        brandColor: params.brandColor || '#2563EB',
        requireStaff2FA: params.requireStaff2FA,
        createdAt: new Date().toISOString(),
      };
      const sections: KitchenSection[] = DEFAULT_KITCHEN_SECTIONS.map((s, i) => ({
        id: `${newCompany.id}_sec_${i + 1}`,
        companyId: newCompany.id,
        name: s.name,
        category: s.category,
        status: 'active',
        createdAt: new Date().toISOString(),
      }));
      setDb((prev) => ({
        ...prev,
        companies: [...prev.companies, newCompany],
        tenants: {
          ...prev.tenants,
          [newCompany.id]: {
            sections,
            checklists: [],
            submissions: [],
            equipment: [],
            temperatureLogs: [],
            messages: [],
            notices: [],
            alarms: [],
            alarmHistory: [],
            notifications: [],
            auditLogs: [
              {
                id: makeId('aud'),
                companyId: newCompany.id,
                actorId: session.userId,
                actorName: session.fullName,
                actorRole: 'super_admin',
                action: 'COMPANY_CREATED',
                targetType: 'company',
                targetId: newCompany.id,
                details: `Provisioned isolated tenant ${newCompany.name} (${sub}.kitchen.com, ID ${newCompany.companyCode}).`,
                createdAt: new Date().toISOString(),
              },
            ],
            loginHistory: [],
          },
        },
      }));
      return { ok: true };
    },
    [db.companies, session]
  );

  const toggleCompanyStatus = useCallback(
    (companyId: string) => {
      if (!session || session.role !== 'super_admin') return;
      setDb((prev) => ({
        ...prev,
        companies: prev.companies.map((c) =>
          c.id === companyId ? { ...c, status: c.status === 'active' ? 'suspended' : 'active' } : c
        ),
      }));
    },
    [session]
  );

  const deleteCompany = useCallback(
    (companyId: string) => {
      if (!session || session.role !== 'super_admin') {
        return { ok: false, error: 'Unauthorized' };
      }
      const target = db.companies.find((c) => c.id === companyId);
      if (!target) {
        return { ok: false, error: 'Company not found' };
      }
      setDb((prev) => {
        const { [companyId]: _removedTenant, ...remainingTenants } = prev.tenants;
        return {
          ...prev,
          companies: prev.companies.filter((c) => c.id !== companyId),
          employees: prev.employees.filter((e) => e.companyId !== companyId),
          tenants: remainingTenants,
        };
      });
      if (session.activeViewCompanyId === companyId) {
        setSession((prev) => (prev ? { ...prev, activeViewCompanyId: null } : null));
        setActiveView('super_admin');
      }
      return { ok: true };
    },
    [db.companies, session]
  );

  const createEmployee = useCallback(
    async (
      input: EmployeeFormInput & { companyName?: string; status: 'active' | 'suspended'; permissions: string[] }
    ) => {
      if (!session || session.role !== 'super_admin') {
        return { ok: false, errors: { companyId: 'Only Super Admin can provision employees' } };
      }

      const rawName = (input.companyName || '').trim();
      let targetCompany = input.companyId
        ? db.companies.find((c) => c.id === input.companyId)
        : undefined;
      if (!targetCompany && rawName) {
        const lower = rawName.toLowerCase();
        targetCompany = db.companies.find(
          (c) =>
            c.name.toLowerCase() === lower ||
            c.subdomain.toLowerCase() === lower ||
            c.companyCode === rawName
        );
      }

      let createdNewCompany: Company | null = null;
      if (!targetCompany) {
        if (!rawName) {
          return { ok: false, errors: { companyId: 'Company name is required' } };
        }
        const existingCodes = new Set(db.companies.map((c) => c.companyCode));
        let nextCodeNum = 3001;
        while (existingCodes.has(String(nextCodeNum))) {
          nextCodeNum += 1;
        }
        const companyCode = String(nextCodeNum);
        const existingSubs = new Set(db.companies.map((c) => c.subdomain.toLowerCase()));
        let baseSub = rawName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 24);
        if (baseSub.length < 2) {
          baseSub = `company-${companyCode}`;
        }
        let subdomain = baseSub;
        let suffix = 2;
        while (existingSubs.has(subdomain)) {
          subdomain = `${baseSub}-${suffix}`;
          suffix += 1;
        }
        createdNewCompany = {
          id: makeId('comp'),
          name: rawName,
          subdomain,
          companyCode,
          status: 'active',
          plan: 'enterprise',
          country: input.country.trim() || 'Global',
          brandColor: '#2563EB',
          requireStaff2FA: false,
          createdAt: new Date().toISOString(),
        };
        targetCompany = createdNewCompany;
      }

      const resolvedInput: EmployeeFormInput = {
        ...input,
        companyId: targetCompany.id,
      };
      const errors = validateNewEmployee(resolvedInput, db.employees);
      if (Object.keys(errors).length > 0) {
        return { ok: false, errors };
      }
      const passwordHash = await hashPassword(input.password);
      const needs2fa = input.role === 'admin' || input.role === 'manager' || input.role === 'supervisor';
      const totpSecret = needs2fa ? generateTotpSecret() : undefined;
      const recoveryCodes = needs2fa ? generateRecoveryCodes(8) : [];
      const recoveryCodeHashes = needs2fa
        ? await Promise.all(recoveryCodes.map((c) => sha256Hex(c)))
        : [];

      const newEmp: Employee = {
        id: makeId('emp'),
        companyId: targetCompany.id,
        fullName: input.fullName.trim(),
        employeeCode: input.employeeCode.trim(),
        username: input.username.trim().toLowerCase(),
        email: input.email.trim(),
        mobile: input.mobile.trim(),
        country: input.country.trim(),
        department: input.department.trim(),
        role: input.role,
        status: input.status,
        language: 'en',
        permissions: input.permissions,
        totpEnabled: needs2fa,
        totpSecretBase32: totpSecret,
        recoveryCodeHashes,
        passwordHash,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: new Date().toISOString(),
      };

      const resolvedCompany = targetCompany;
      setDb((prev) => {
        const companies = createdNewCompany
          ? [...prev.companies, createdNewCompany]
          : prev.companies;
        const tenants = { ...prev.tenants };
        if (createdNewCompany) {
          const sections: KitchenSection[] = DEFAULT_KITCHEN_SECTIONS.map((s, i) => ({
            id: `${createdNewCompany.id}_sec_${i + 1}`,
            companyId: createdNewCompany.id,
            name: s.name,
            category: s.category,
            status: 'active',
            createdAt: new Date().toISOString(),
          }));
          tenants[createdNewCompany.id] = {
            sections,
            checklists: [],
            submissions: [],
            equipment: [],
            temperatureLogs: [],
            messages: [],
            notices: [],
            alarms: [],
            alarmHistory: [],
            notifications: [],
            auditLogs: [
              {
                id: makeId('aud'),
                companyId: createdNewCompany.id,
                actorId: session.userId,
                actorName: session.fullName,
                actorRole: 'super_admin',
                action: 'COMPANY_CREATED',
                targetType: 'company',
                targetId: createdNewCompany.id,
                details: `Provisioned isolated tenant ${createdNewCompany.name} (${createdNewCompany.subdomain}.kitchen.com, ID ${createdNewCompany.companyCode}).`,
                createdAt: new Date().toISOString(),
              },
            ],
            loginHistory: [],
          };
        }
        const next: AppDatabaseState = {
          ...prev,
          companies,
          employees: [...prev.employees, newEmp],
          tenants,
        };
        appendAudit(
          next,
          resolvedCompany.id,
          { id: session.userId, name: session.fullName, role: session.role },
          'EMPLOYEE_CREATED',
          'employee',
          newEmp.id,
          `Created ${newEmp.role} account for ${newEmp.fullName} (ID: ${newEmp.employeeCode}, user: ${newEmp.username}).`
        );
        return next;
      });
      return {
        ok: true,
        totpSecret,
        recoveryCodes,
        companyName: resolvedCompany.name,
        companyCode: resolvedCompany.companyCode,
        subdomain: resolvedCompany.subdomain,
      };
    },
    [db.companies, db.employees, session]
  );

  const toggleEmployeeStatus = useCallback(
    (employeeId: string) => {
      if (!session || (session.role !== 'super_admin' && session.role !== 'admin')) return;
      setDb((prev) => {
        const target = prev.employees.find((e) => e.id === employeeId);
        if (!target) return prev;
        if (session.role !== 'super_admin' && target.companyId !== session.companyId) return prev;
        const nextStatus = target.status === 'active' ? 'suspended' : 'active';
        const next: AppDatabaseState = {
          ...prev,
          employees: prev.employees.map((e) =>
            e.id === employeeId ? { ...e, status: nextStatus, updatedAt: new Date().toISOString() } : e
          ),
          tenants: { ...prev.tenants },
        };
        appendAudit(
          next,
          target.companyId,
          { id: session.userId, name: session.fullName, role: session.role },
          nextStatus === 'suspended' ? 'EMPLOYEE_SUSPENDED' : 'EMPLOYEE_REACTIVATED',
          'employee',
          target.id,
          `Changed status of ${target.fullName} to ${nextStatus}.`
        );
        return next;
      });
    },
    [session]
  );

  const createBackupSnapshot = useCallback(
    (note: string) => {
      if (!session || session.role !== 'super_admin') return;
      const snap: PlatformBackupSnapshot = {
        id: makeId('bkp'),
        createdAt: new Date().toISOString(),
        createdBy: session.fullName,
        companyCount: db.companies.length,
        employeeCount: db.employees.length,
        note: note || 'Manual platform backup snapshot',
      };
      setDb((prev) => ({ ...prev, backups: [snap, ...prev.backups] }));
    },
    [db.companies.length, db.employees.length, session]
  );

  // Checklists & Sections
  const addSection = useCallback(
    (name: string, category: string) => {
      if (!session || !activeCompanyId || !name.trim()) return;
      if (session.role !== 'manager' && session.role !== 'super_admin') return;
      const sec: KitchenSection = {
        id: makeId('sec'),
        companyId: activeCompanyId,
        name: name.trim(),
        category,
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        const next: AppDatabaseState = {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: { ...t, sections: [...t.sections, sec] },
          },
        };
        appendAudit(
          next,
          activeCompanyId,
          { id: session.userId, name: session.fullName, role: session.role },
          'SECTION_CREATED',
          'section',
          sec.id,
          `Added kitchen section "${sec.name}".`
        );
        return next;
      });
    },
    [activeCompanyId, session]
  );

  const updateSection = useCallback(
    (sectionId: string, name: string, status: KitchenSection['status']) => {
      if (!session || !activeCompanyId) return;
      if (session.role !== 'manager' && session.role !== 'super_admin') return;
      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        const next: AppDatabaseState = {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: {
              ...t,
              sections: t.sections.map((s) =>
                s.id === sectionId ? { ...s, name: name.trim(), status } : s
              ),
            },
          },
        };
        appendAudit(
          next,
          activeCompanyId,
          { id: session.userId, name: session.fullName, role: session.role },
          'SECTION_UPDATED',
          'section',
          sectionId,
          `Updated section to "${name.trim()}" (${status}).`
        );
        return next;
      });
    },
    [activeCompanyId, session]
  );

  const saveChecklistTemplate = useCallback(
    (tpl: Omit<ChecklistTemplate, 'id' | 'companyId' | 'version' | 'createdAt'> & { id?: string }) => {
      if (!session || !activeCompanyId) return;
      if (session.role !== 'manager' && session.role !== 'super_admin') return;
      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        const assignedEmp = prev.employees.find((e) => e.id === tpl.assignedEmployeeId);

        if (tpl.id) {
          const existing = t.checklists.find((c) => c.id === tpl.id);
          if (!existing) return prev;
          const updated: ChecklistTemplate = {
            ...existing,
            ...tpl,
            id: existing.id,
            companyId: activeCompanyId,
            version: existing.version + 1,
            updatedAt: new Date().toISOString(),
          };
          const next: AppDatabaseState = {
            ...prev,
            tenants: {
              ...prev.tenants,
              [activeCompanyId]: {
                ...t,
                checklists: t.checklists.map((c) => (c.id === existing.id ? updated : c)),
              },
            },
          };
          appendAudit(
            next,
            activeCompanyId,
            { id: session.userId, name: session.fullName, role: session.role },
            'CHECKLIST_VERSIONED',
            'checklist',
            updated.id,
            `Updated "${updated.title}" to version ${updated.version}. Historical submissions preserved.`
          );
          return next;
        }

        const created: ChecklistTemplate = {
          ...tpl,
          id: makeId('chk'),
          companyId: activeCompanyId,
          version: 1,
          createdAt: new Date().toISOString(),
        };
        const sub: ChecklistSubmission = {
          id: makeId('sub'),
          companyId: activeCompanyId,
          templateId: created.id,
          templateVersion: 1,
          title: created.title,
          category: created.category,
          sectionId: created.sectionId,
          assignedEmployeeId: created.assignedEmployeeId,
          employeeId: created.assignedEmployeeId,
          employeeName: assignedEmp?.fullName || 'Assigned Staff',
          employeeCode: assignedEmp?.employeeCode || '0000',
          status: 'pending',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        const next: AppDatabaseState = {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: {
              ...t,
              checklists: [created, ...t.checklists],
              submissions: [sub, ...t.submissions],
            },
          },
        };
        pushNotification(next, activeCompanyId, {
          recipientId: created.assignedEmployeeId,
          type: 'assignment',
          title: 'New Checklist Assigned',
          body: created.title,
        });
        appendAudit(
          next,
          activeCompanyId,
          { id: session.userId, name: session.fullName, role: session.role },
          'CHECKLIST_CREATED',
          'checklist',
          created.id,
          `Created "${created.title}" (v1).`
        );
        return next;
      });
    },
    [activeCompanyId, session]
  );

  const submitChecklistTask = useCallback(
    (params: {
      submissionId: string;
      status: 'in_progress' | 'submitted';
      temperatureReading?: number;
      photoUrl?: string;
      employeeComment?: string;
    }) => {
      if (!session || !activeCompanyId || !activeData) return { ok: false, error: 'Unauthorized' };
      const current = activeData.submissions.find((s) => s.id === params.submissionId);
      if (!current) return { ok: false, error: 'Submission not found' };
      const tpl = activeData.checklists.find((c) => c.id === current.templateId);

      const check = canTransitionSubmission({
        current,
        nextStatus: params.status,
        actorId: session.userId,
        actorRole: session.role,
        actorCompanyId: session.companyId,
      });
      if (!check.allowed) return { ok: false, error: check.reason };

      if (params.status === 'submitted') {
        if (tpl?.requirePhoto && !params.photoUrl && !current.photoUrl) {
          return { ok: false, error: 'photoRequired' };
        }
        if (tpl?.requireTemp && params.temperatureReading === undefined) {
          return { ok: false, error: 'tempRequired' };
        }
      }

      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        const next: AppDatabaseState = {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: {
              ...t,
              submissions: t.submissions.map((s) =>
                s.id === current.id
                  ? {
                      ...s,
                      status: params.status,
                      temperatureReading: params.temperatureReading ?? s.temperatureReading,
                      photoUrl: params.photoUrl ?? s.photoUrl,
                      photoTimestamp: params.photoUrl ? new Date().toISOString() : s.photoTimestamp,
                      employeeComment: params.employeeComment ?? s.employeeComment,
                      submittedAt: params.status === 'submitted' ? new Date().toISOString() : s.submittedAt,
                      updatedAt: new Date().toISOString(),
                    }
                  : s
              ),
            },
          },
        };
        if (params.status === 'submitted') {
          pushNotification(next, activeCompanyId, {
            recipientId: 'all',
            type: 'submission',
            title: 'Checklist Submitted',
            body: `${session.fullName} submitted "${current.title}".`,
          });
          appendAudit(
            next,
            activeCompanyId,
            { id: session.userId, name: session.fullName, role: session.role },
            'SUBMISSION_SUBMITTED',
            'submission',
            current.id,
            `Submitted "${current.title}" for supervisor review.`
          );
        }
        return next;
      });
      return { ok: true };
    },
    [activeCompanyId, activeData, session]
  );

  const reviewChecklistSubmission = useCallback(
    (params: {
      submissionId: string;
      decision: 'under_review' | 'approved' | 'rejected';
      supervisorComment?: string;
      rejectionReason?: string;
    }) => {
      if (!session || !activeCompanyId || !activeData) return { ok: false, error: 'Unauthorized' };
      const current = activeData.submissions.find((s) => s.id === params.submissionId);
      if (!current) return { ok: false, error: 'Submission not found' };

      const check = canTransitionSubmission({
        current,
        nextStatus: params.decision,
        actorId: session.userId,
        actorRole: session.role,
        actorCompanyId: session.companyId,
        rejectionReason: params.rejectionReason,
      });
      if (!check.allowed) return { ok: false, error: check.reason };

      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        const next: AppDatabaseState = {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: {
              ...t,
              submissions: t.submissions.map((s) =>
                s.id === current.id
                  ? {
                      ...s,
                      status: params.decision,
                      supervisorComment: params.supervisorComment ?? s.supervisorComment,
                      rejectionReason: params.decision === 'rejected' ? params.rejectionReason : undefined,
                      reviewerId: session.userId,
                      reviewerName: session.fullName,
                      reviewedAt: new Date().toISOString(),
                      updatedAt: new Date().toISOString(),
                    }
                  : s
              ),
            },
          },
        };
        if (params.decision === 'approved' || params.decision === 'rejected') {
          pushNotification(next, activeCompanyId, {
            recipientId: current.employeeId,
            type: params.decision === 'approved' ? 'approval' : 'rejection',
            title: params.decision === 'approved' ? 'Checklist Approved' : 'Checklist Rejected',
            body:
              params.decision === 'approved'
                ? `"${current.title}" approved by ${session.fullName}.`
                : `"${current.title}" rejected: ${params.rejectionReason}`,
          });
          appendAudit(
            next,
            activeCompanyId,
            { id: session.userId, name: session.fullName, role: session.role },
            params.decision === 'approved' ? 'SUBMISSION_APPROVED' : 'SUBMISSION_REJECTED',
            'submission',
            current.id,
            `${params.decision.toUpperCase()} "${current.title}". ${params.rejectionReason || params.supervisorComment || ''}`
          );
        }
        return next;
      });
      return { ok: true };
    },
    [activeCompanyId, activeData, session]
  );

  // Temperature Monitoring
  const addEquipment = useCallback(
    (eq: Omit<Equipment, 'id' | 'companyId' | 'createdAt'>) => {
      if (!session || !activeCompanyId) return;
      if (session.role !== 'manager' && session.role !== 'super_admin') return;
      const item: Equipment = {
        ...eq,
        id: makeId('eq'),
        companyId: activeCompanyId,
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        const next: AppDatabaseState = {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: { ...t, equipment: [...t.equipment, item] },
          },
        };
        appendAudit(
          next,
          activeCompanyId,
          { id: session.userId, name: session.fullName, role: session.role },
          'EQUIPMENT_ADDED',
          'equipment',
          item.id,
          `Added ${item.name} (${item.code}, range ${item.minTemp}°C to ${item.maxTemp}°C).`
        );
        return next;
      });
    },
    [activeCompanyId, session]
  );

  const logTemperatureReading = useCallback(
    (equipmentId: string, reading: number) => {
      if (!session || !activeCompanyId || !activeData) return;
      const eq = activeData.equipment.find((e) => e.id === equipmentId);
      if (!eq) return;
      const evaluation = evaluateTemperature(eq, reading);
      const entry = {
        id: makeId('tlog'),
        companyId: activeCompanyId,
        equipmentId: eq.id,
        equipmentName: eq.name,
        reading,
        minTemp: eq.minTemp,
        maxTemp: eq.maxTemp,
        isAlert: evaluation.isAlert,
        employeeId: session.userId,
        employeeName: session.fullName,
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        const next: AppDatabaseState = {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: { ...t, temperatureLogs: [entry, ...t.temperatureLogs] },
          },
        };
        if (evaluation.isAlert) {
          pushNotification(next, activeCompanyId, {
            recipientId: 'all',
            type: 'temperature_alert',
            title: `Critical Alert: ${eq.code}`,
            body: `${eq.name} recorded ${reading}°C (acceptable: ${eq.minTemp}°C to ${eq.maxTemp}°C).`,
          });
        }
        appendAudit(
          next,
          activeCompanyId,
          { id: session.userId, name: session.fullName, role: session.role },
          evaluation.isAlert ? 'TEMPERATURE_ALERT_RECORDED' : 'TEMPERATURE_LOGGED',
          'temperature_log',
          entry.id,
          `${eq.name}: ${reading}°C (range ${eq.minTemp}°C to ${eq.maxTemp}°C).`
        );
        return next;
      });
    },
    [activeCompanyId, activeData, session]
  );

  const recordCorrectiveAction = useCallback(
    (logId: string, action: string) => {
      if (!session || !activeCompanyId || !action.trim()) return;
      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        const next: AppDatabaseState = {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: {
              ...t,
              temperatureLogs: t.temperatureLogs.map((l) =>
                l.id === logId ? { ...l, correctiveAction: action.trim() } : l
              ),
            },
          },
        };
        appendAudit(
          next,
          activeCompanyId,
          { id: session.userId, name: session.fullName, role: session.role },
          'CORRECTIVE_ACTION_LOGGED',
          'temperature_log',
          logId,
          `Corrective action recorded: ${action.trim()}`
        );
        return next;
      });
    },
    [activeCompanyId, session]
  );

  const verifyTemperatureLog = useCallback(
    (logId: string) => {
      if (!session || !activeCompanyId || session.role === 'staff') return;
      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        return {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: {
              ...t,
              temperatureLogs: t.temperatureLogs.map((l) =>
                l.id === logId
                  ? { ...l, verifiedById: session.userId, verifiedByName: session.fullName }
                  : l
              ),
            },
          },
        };
      });
    },
    [activeCompanyId, session]
  );

  // Group Chat (exact verbatim script preserved — no auto translation!)
  const sendChatMessage = useCallback(
    (text: string, attachmentUrl?: string) => {
      if (!session || !activeCompanyId || (!text.trim() && !attachmentUrl)) return;
      const msg = {
        id: makeId('msg'),
        companyId: activeCompanyId,
        senderId: session.userId,
        senderName: session.fullName,
        senderRole: session.role,
        text: text.trim(),
        attachmentUrl,
        readBy: [session.userId],
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        const next: AppDatabaseState = {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: { ...t, messages: [...t.messages, msg] },
          },
        };
        pushNotification(next, activeCompanyId, {
          recipientId: 'all',
          type: 'message',
          title: session.fullName,
          body: msg.text.slice(0, 80) || 'Sent an attachment',
        });
        return next;
      });
    },
    [activeCompanyId, session]
  );

  // Notices
  const publishNotice = useCallback(
    (
      notice: Omit<
        Notice,
        'id' | 'companyId' | 'authorId' | 'authorName' | 'authorRole' | 'readBy' | 'createdAt'
      >
    ) => {
      if (!session || !activeCompanyId || session.role === 'staff') return;
      const item: Notice = {
        ...notice,
        id: makeId('ntc'),
        companyId: activeCompanyId,
        authorId: session.userId,
        authorName: session.fullName,
        authorRole: session.role,
        readBy: [session.userId],
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        const next: AppDatabaseState = {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: { ...t, notices: [item, ...t.notices] },
          },
        };
        pushNotification(next, activeCompanyId, {
          recipientId: 'all',
          type: 'notice',
          title: `${item.priority.toUpperCase()}: ${item.title}`,
          body: item.description.slice(0, 90),
        });
        appendAudit(
          next,
          activeCompanyId,
          { id: session.userId, name: session.fullName, role: session.role },
          'NOTICE_PUBLISHED',
          'notice',
          item.id,
          `Published "${item.title}" (${item.priority}).`
        );
        return next;
      });
    },
    [activeCompanyId, session]
  );

  const markNoticeRead = useCallback(
    (noticeId: string) => {
      if (!session || !activeCompanyId) return;
      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        return {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: {
              ...t,
              notices: t.notices.map((n) =>
                n.id === noticeId && !n.readBy.includes(session.userId)
                  ? { ...n, readBy: [...n.readBy, session.userId] }
                  : n
              ),
            },
          },
        };
      });
    },
    [activeCompanyId, session]
  );

  const toggleNoticePin = useCallback(
    (noticeId: string) => {
      if (!session || !activeCompanyId || session.role === 'staff') return;
      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        return {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: {
              ...t,
              notices: t.notices.map((n) =>
                n.id === noticeId ? { ...n, pinned: !n.pinned } : n
              ),
            },
          },
        };
      });
    },
    [activeCompanyId, session]
  );

  // Personal Alarms
  const saveAlarm = useCallback(
    (alarm: Omit<Alarm, 'id' | 'companyId' | 'ownerId' | 'createdAt'> & { id?: string }) => {
      if (!session || !activeCompanyId) return;
      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        if (alarm.id) {
          return {
            ...prev,
            tenants: {
              ...prev.tenants,
              [activeCompanyId]: {
                ...t,
                alarms: t.alarms.map((a) =>
                  a.id === alarm.id && a.ownerId === session.userId ? { ...a, ...alarm, id: a.id } : a
                ),
              },
            },
          };
        }
        const created: Alarm = {
          ...alarm,
          id: makeId('alm'),
          companyId: activeCompanyId,
          ownerId: session.userId,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: { ...t, alarms: [created, ...t.alarms] },
          },
        };
      });
    },
    [activeCompanyId, session]
  );

  const deleteAlarm = useCallback(
    (alarmId: string) => {
      if (!session || !activeCompanyId) return;
      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        return {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: {
              ...t,
              alarms: t.alarms.filter((a) => !(a.id === alarmId && a.ownerId === session.userId)),
            },
          },
        };
      });
    },
    [activeCompanyId, session]
  );

  const toggleAlarm = useCallback(
    (alarmId: string) => {
      if (!session || !activeCompanyId) return;
      setDb((prev) => {
        const t = prev.tenants[activeCompanyId];
        if (!t) return prev;
        return {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeCompanyId]: {
              ...t,
              alarms: t.alarms.map((a) =>
                a.id === alarmId && a.ownerId === session.userId ? { ...a, enabled: !a.enabled } : a
              ),
            },
          },
        };
      });
    },
    [activeCompanyId, session]
  );

  const markAllNotificationsRead = useCallback(() => {
    if (!activeCompanyId) return;
    setDb((prev) => {
      const t = prev.tenants[activeCompanyId];
      if (!t) return prev;
      return {
        ...prev,
        tenants: {
          ...prev.tenants,
          [activeCompanyId]: {
            ...t,
            notifications: t.notifications.map((n) => ({ ...n, read: true })),
          },
        },
      };
    });
  }, [activeCompanyId]);

  const enrollCurrentUser2FA = useCallback(() => {
    return {
      secret: generateTotpSecret(),
      recoveryCodes: generateRecoveryCodes(8),
    };
  }, []);

  const confirmCurrentUser2FA = useCallback(
    async (secret: string, code: string, recoveryCodes: string[]) => {
      const ok = await verifyTotpCode(secret, code);
      if (!ok || !session) return false;
      const hashes = await Promise.all(recoveryCodes.map((c) => sha256Hex(c)));
      setDb((prev) => ({
        ...prev,
        employees: prev.employees.map((e) =>
          e.id === session.userId
            ? { ...e, totpEnabled: true, totpSecretBase32: secret, recoveryCodeHashes: hashes }
            : e
        ),
      }));
      setSession((prev) => (prev ? { ...prev, totpVerified: true } : null));
      return true;
    },
    [session]
  );

  return (
    <AppContext.Provider
      value={{
        ready,
        db,
        session,
        firebaseUser,
        activeCompany,
        activeData,
        activeView,
        setActiveView,
        language,
        setUserLanguage,
        darkMode,
        toggleDarkMode,
        pending2FA,
        clearPending2FA: () => setPending2FA(null),
        ringingAlarm,
        snoozeRingingAlarm,
        dismissRingingAlarm,
        toast,
        showToast,
        attemptCredentialsLogin,
        complete2FALogin,
        loginWithGoogle,
        logout,
        requestPasswordResetOtp,
        verifyResetOtpAndChangePassword,
        inspectCompanyContext,
        createCompany,
        toggleCompanyStatus,
        deleteCompany,
        createEmployee,
        toggleEmployeeStatus,
        createBackupSnapshot,
        addSection,
        updateSection,
        saveChecklistTemplate,
        submitChecklistTask,
        reviewChecklistSubmission,
        addEquipment,
        logTemperatureReading,
        recordCorrectiveAction,
        verifyTemperatureLog,
        sendChatMessage,
        publishNotice,
        markNoticeRead,
        toggleNoticePin,
        saveAlarm,
        deleteAlarm,
        toggleAlarm,
        markAllNotificationsRead,
        enrollCurrentUser2FA,
        confirmCurrentUser2FA,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export type { CompanyRole };
