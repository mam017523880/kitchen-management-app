import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { ArrowRight, ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getLocaleTag } from '../i18n';

export const DashboardView: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const { t: tc } = useTranslation('common');
  const { t: tn, i18n } = useTranslation('notifications');
  const { session, activeCompany, activeData, db, language, setActiveView } = useApp();

  if (!session || !activeCompany || !activeData) return null;

  const isRtl = language === 'ar';
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const locale = getLocaleTag(language);

  const companyEmployees = db.employees.filter((e) => e.companyId === activeCompany.id);
  const managersCount = companyEmployees.filter((e) => e.role === 'manager').length;
  const supervisorsCount = companyEmployees.filter((e) => e.role === 'supervisor').length;
  const staffCount = companyEmployees.filter((e) => e.role === 'staff').length;

  const submissions = activeData.submissions;
  const pendingCount = submissions.filter(
    (s) => s.status === 'submitted' || s.status === 'under_review'
  ).length;
  const approvedCount = submissions.filter((s) => s.status === 'approved').length;
  const rejectedCount = submissions.filter((s) => s.status === 'rejected').length;
  const myTasks = submissions.filter(
    (s) => s.employeeId === session.userId || s.assignedEmployeeId === session.userId
  );
  const tempAlertsCount = activeData.temperatureLogs.filter((l) => l.isAlert).length;
  const activeAlarmsCount = activeData.alarms.filter(
    (a) => a.ownerId === session.userId && a.enabled
  ).length;
  const completionRate = submissions.length
    ? Math.round((approvedCount / submissions.length) * 100)
    : 0;

  // Build role-specific KPI cards
  let kpis: Array<{ label: string; value: string | number; accent?: 'blue' | 'amber' | 'red' | 'emerald' }> = [];

  if (session.role === 'admin' || session.role === 'super_admin') {
    kpis = [
      { label: t('kpi.totalEmployees'), value: companyEmployees.length },
      { label: t('kpi.managers'), value: managersCount },
      { label: t('kpi.supervisors'), value: supervisorsCount },
      { label: t('kpi.staff'), value: staffCount },
      { label: t('kpi.pendingApprovals'), value: pendingCount, accent: 'amber' },
      { label: t('kpi.approvedTasks'), value: approvedCount, accent: 'emerald' },
      { label: t('kpi.rejectedTasks'), value: rejectedCount, accent: 'red' },
      { label: t('kpi.tempAlerts'), value: tempAlertsCount, accent: tempAlertsCount > 0 ? 'red' : 'emerald' },
    ];
  } else if (session.role === 'manager') {
    kpis = [
      { label: t('kpi.completionRate'), value: `${completionRate}%`, accent: 'blue' },
      { label: t('kpi.pendingApprovals'), value: pendingCount, accent: 'amber' },
      { label: t('kpi.approvedTasks'), value: approvedCount, accent: 'emerald' },
      { label: t('kpi.tempAlerts'), value: tempAlertsCount, accent: tempAlertsCount > 0 ? 'red' : 'emerald' },
    ];
  } else if (session.role === 'supervisor') {
    kpis = [
      { label: t('kpi.staff'), value: staffCount },
      { label: t('kpi.pendingApprovals'), value: pendingCount, accent: 'amber' },
      { label: t('kpi.rejectedTasks'), value: rejectedCount, accent: 'red' },
      { label: t('kpi.tempAlerts'), value: tempAlertsCount, accent: tempAlertsCount > 0 ? 'red' : 'emerald' },
    ];
  } else {
    kpis = [
      { label: t('kpi.assignedTasks'), value: myTasks.length },
      { label: t('kpi.pendingApprovals'), value: myTasks.filter((s) => s.status === 'pending' || s.status === 'in_progress').length, accent: 'amber' },
      { label: t('kpi.approvedTasks'), value: myTasks.filter((s) => s.status === 'approved').length, accent: 'emerald' },
      { label: t('kpi.activeAlarms'), value: activeAlarmsCount, accent: 'blue' },
    ];
  }

  const verificationData = [
    { name: tc('status.approved'), value: approvedCount, color: '#16A34A' },
    { name: tc('status.submitted'), value: pendingCount, color: '#D97706' },
    { name: tc('status.rejected'), value: rejectedCount, color: '#DC2626' },
    {
      name: tc('status.pending'),
      value: submissions.filter((s) => s.status === 'pending' || s.status === 'in_progress').length,
      color: '#64748B',
    },
  ].filter((d) => d.value > 0);

  const deptChartData = activeData.sections.slice(0, 6).map((sec) => {
    const items = submissions.filter((s) => s.sectionId === sec.id);
    const done = items.filter((s) => s.status === 'approved' || s.status === 'submitted').length;
    return {
      name: sec.name.replace(/ Room| Section/g, ''),
      completed: done,
      pending: Math.max(0, items.length - done),
    };
  });

  const tempChartData = [...activeData.temperatureLogs]
    .reverse()
    .map((l) => ({
      time: new Date(l.createdAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }),
      reading: l.reading,
      unit: l.equipmentName,
    }));

  const valueColor = (accent?: string) => {
    if (accent === 'red') return 'text-red-600 dark:text-red-400';
    if (accent === 'amber') return 'text-amber-600 dark:text-amber-400';
    if (accent === 'emerald') return 'text-emerald-600 dark:text-emerald-400';
    if (accent === 'blue') return 'text-blue-600 dark:text-blue-400';
    return 'text-slate-900 dark:text-white';
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <span>{activeCompany.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{activeCompany.companyCode}</span>
            <span aria-hidden="true">·</span>
            <span>{t('tenantScope')}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t('welcome')}, {session.fullName}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveView(session.role === 'staff' ? 'checklists' : 'verification')}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <span>{session.role === 'staff' ? tc('nav.checklists') : tc('nav.verification')}</span>
            <ArrowIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Grid (Single-level hairline cards, tabular numerals) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="p-4 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-2"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</div>
            <div className={`text-2xl font-bold font-mono-num ${valueColor(kpi.accent)}`}>
              {kpi.value}
            </div>
          </div>
        ))}
      </section>

      {/* Charts Section */}
      {session.role !== 'staff' ? (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t('charts.departmentCompliance')}
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="completed" name={tc('status.approved')} fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" name={tc('status.pending')} fill="#64748B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t('charts.verificationBreakdown')}
            </h2>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={verificationData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={72}
                    paddingAngle={3}
                  >
                    {verificationData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {verificationData.map((item) => (
                <div key={item.name} className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                  <span className="truncate">{item.name}</span>
                  <span className="font-mono-num font-semibold">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Temperature Trend & Recent Notices */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t('charts.temperatureHistory')}
            </h2>
            <button
              type="button"
              onClick={() => setActiveView('temperature')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              {tc('actions.viewAll')}
            </button>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={tempChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} unit="°C" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Area type="monotone" dataKey="reading" stroke="#2563EB" fill="url(#tempGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {tn('notices.title')}
            </h2>
            <button
              type="button"
              onClick={() => setActiveView('notices')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              {tc('actions.viewAll')}
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {activeData.notices.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">{tc('common.noData')}</p>
            ) : (
              activeData.notices.slice(0, 3).map((n) => (
                <div key={n.id} className="py-3 space-y-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className={n.priority === 'urgent' || n.priority === 'critical' ? 'text-red-600 dark:text-red-400 font-semibold' : ''}>
                      {tc(`status.${n.priority}`)}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>{n.authorName}</span>
                  </div>
                  <div dir="auto" className="text-sm font-medium text-slate-900 dark:text-white text-start">
                    {i18n.exists(`notifications:notices.items.${n.id}.title`)
                      ? tn(`notices.items.${n.id}.title`)
                      : n.title}
                  </div>
                  <p dir="auto" className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 text-start">
                    {i18n.exists(`notifications:notices.items.${n.id}.description`)
                      ? tn(`notices.items.${n.id}.description`)
                      : n.description}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
