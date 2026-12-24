import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  Terminal,
  Plus,
  Download,
  DatabaseBackup,
  ShieldAlert,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmployeeFormModal } from './EmployeeFormModal';
import { getLocaleTag } from '../i18n';
import type { Company } from '../types';

export const SuperAdminView: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const { t: tc } = useTranslation('common');
  const {
    session,
    db,
    language,
    createCompany,
    toggleCompanyStatus,
    deleteCompany,
    inspectCompanyContext,
    createBackupSnapshot,
    showToast,
  } = useApp();

  const [commandInput, setCommandInput] = useState('');
  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Company | null>(null);

  const [name, setName] = useState('');
  const [subdomain, setSubdomain] = useState('');
  const [companyCode, setCompanyCode] = useState('');
  const [country, setCountry] = useState('United Arab Emirates');
  const [plan, setPlan] = useState<Company['plan']>('enterprise');
  const [requireStaff2FA, setRequireStaff2FA] = useState(false);
  const [compError, setCompError] = useState('');

  if (!session || session.role !== 'super_admin') {
    return (
      <div className="p-8 rounded-xl bg-white dark:bg-[#0F172A] border border-red-200 dark:border-red-900/60 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-red-500 mx-auto" />
        <p className="text-sm text-red-600 dark:text-red-400">{t('superAdmin.isolationRule')}</p>
      </div>
    );
  }

  const locale = getLocaleTag(language);

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = commandInput.trim().toLowerCase();
    if (cmd === 'add new employee' || cmd.includes('add new employee')) {
      setEmployeeModalOpen(true);
      setCommandInput('');
    } else {
      showToast(t('superAdmin.commandHint'), 'info');
    }
  };

  const handleCreateCompany = (e: React.FormEvent) => {
    e.preventDefault();
    setCompError('');
    const res = createCompany({
      name,
      subdomain,
      companyCode,
      country,
      plan,
      brandColor: '#2563EB',
      requireStaff2FA,
    });
    if (!res.ok) {
      setCompError(res.error || 'Error');
      return;
    }
    showToast(t('superAdmin.companyCreated'), 'success');
    setName('');
    setSubdomain('');
    setCompanyCode('');
    setCompanyModalOpen(false);
  };

  const handleConfirmDeleteCompany = () => {
    if (!deleteTarget) return;
    const res = deleteCompany(deleteTarget.id);
    if (!res.ok) {
      showToast(res.error || 'Error', 'error');
      return;
    }
    showToast(t('superAdmin.companyDeleted'), 'success');
    setDeleteTarget(null);
  };

  const handleExportBackupJson = () => {
    const safeExport = {
      exportedAt: new Date().toISOString(),
      companies: db.companies,
      employees: db.employees.map(({ passwordHash: _p, totpSecretBase32: _s, ...rest }) => rest),
      tenantCount: Object.keys(db.tenants).length,
      backups: db.backups,
    };
    const blob = new Blob([JSON.stringify(safeExport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kitchen-management-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{t('superAdmin.title')}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('superAdmin.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => setCompanyModalOpen(true)}
          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t('superAdmin.createCompany')}</span>
        </button>
      </div>

      {/* Platform KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="text-xs text-slate-500">{t('kpi.totalCompanies')}</div>
          <div className="text-2xl font-bold font-mono-num">{db.companies.length}</div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="text-xs text-slate-500">{t('kpi.activeCompanies')}</div>
          <div className="text-2xl font-bold font-mono-num text-emerald-600 dark:text-emerald-400">
            {db.companies.filter((c) => c.status === 'active').length}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="text-xs text-slate-500">{t('kpi.totalEmployees')}</div>
          <div className="text-2xl font-bold font-mono-num">{db.employees.length}</div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="text-xs text-slate-500">{t('kpi.activeUsers')}</div>
          <div className="text-2xl font-bold font-mono-num text-blue-600 dark:text-blue-400">
            {db.employees.filter((e) => e.status === 'active').length}
          </div>
        </div>
      </section>

      {/* Command-Based Employee Creation Bar */}
      <section className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="sa-command" className="text-sm font-semibold flex items-center gap-2">
            <Terminal className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>{t('superAdmin.commandLabel')}</span>
          </label>
          <span className="text-xs text-slate-500">{t('superAdmin.commandHint')}</span>
        </div>
        <form onSubmit={handleCommandSubmit} className="flex flex-col sm:flex-row gap-2">
          <input
            id="sa-command"
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder={t('superAdmin.commandPlaceholder')}
            className="flex-1 px-3.5 py-2.5 text-sm font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            {tc('actions.confirm')}
          </button>
          <button
            type="button"
            onClick={() => setEmployeeModalOpen(true)}
            className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            {t('employees.createTitle')}
          </button>
        </form>
      </section>

      {/* Tenant Companies Table */}
      <section className="rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Building2 className="w-4 h-4 text-slate-500" />
            <span>{t('kpi.totalCompanies')}</span>
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 text-start font-medium">{t('superAdmin.companyName')}</th>
                <th className="py-3 px-4 text-start font-medium">{tc('common.subdomain')}</th>
                <th className="py-3 px-4 text-start font-medium">{tc('common.companyCode')}</th>
                <th className="py-3 px-4 text-end font-medium">{t('kpi.totalEmployees')}</th>
                <th className="py-3 px-4 text-start font-medium">{t('employees.accountStatus')}</th>
                <th className="py-3 px-4 text-end font-medium">{tc('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {db.companies.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-sm text-slate-500 dark:text-slate-400">
                    {tc('common.noData')}
                  </td>
                </tr>
              ) : (
                db.companies.map((c) => {
                  const count = db.employees.filter((e) => e.companyId === c.id).length;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                      <td className="py-3 px-4 font-medium">{c.name}</td>
                      <td className="py-3 px-4 font-mono-num text-xs text-slate-600 dark:text-slate-400">
                        {c.subdomain}.kitchen.com
                      </td>
                      <td className="py-3 px-4 font-mono-num">{c.companyCode}</td>
                      <td className="py-3 px-4 font-mono-num text-end">{count}</td>
                      <td className="py-3 px-4 text-xs">
                        <span
                          className={
                            c.status === 'active'
                              ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                              : 'text-red-600 dark:text-red-400 font-medium'
                          }
                        >
                          {tc(`status.${c.status}`)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-end">
                        <div className="inline-flex items-center gap-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => inspectCompanyContext(c.id)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>{t('superAdmin.switchContext')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCompanyStatus(c.id)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            {c.status === 'active' ? tc('actions.suspend') : tc('actions.activate')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(c)}
                            aria-label={`${tc('actions.delete')} ${c.name}`}
                            className="px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-xs font-medium inline-flex items-center gap-1 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>{tc('actions.delete')}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Platform Backups */}
      <section className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <DatabaseBackup className="w-4 h-4 text-slate-500" />
            <span>{t('superAdmin.backupsTitle')}</span>
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                createBackupSnapshot('Manual platform snapshot');
                showToast(t('superAdmin.backupSuccess'), 'success');
              }}
              className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium cursor-pointer"
            >
              {t('superAdmin.createBackup')}
            </button>
            <button
              type="button"
              onClick={handleExportBackupJson}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('superAdmin.exportJson')}</span>
            </button>
          </div>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {db.backups.map((b) => (
            <div key={b.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-medium text-slate-900 dark:text-white">{b.note}</span>
                <span className="text-slate-500">
                  {' '}· {b.companyCount} companies · {b.employeeCount} employees
                </span>
              </div>
              <span className="font-mono-num text-slate-500">
                {new Date(b.createdAt).toLocaleString(locale)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Create Company Modal */}
      {companyModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold">{t('superAdmin.createCompany')}</h3>
            {compError && <p className="text-xs text-red-500">{compError}</p>}
            <form onSubmit={handleCreateCompany} className="space-y-3">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('superAdmin.companyName')}
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={subdomain}
                  onChange={(e) => setSubdomain(e.target.value)}
                  placeholder={t('superAdmin.companySubdomain')}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
                <input
                  type="text"
                  required
                  maxLength={4}
                  value={companyCode}
                  onChange={(e) => setCompanyCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder={t('superAdmin.companyCode')}
                  className="w-full px-3 py-2 text-sm font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder={tc('common.country')}
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              />
              <select
                value={plan}
                onChange={(e) => setPlan(e.target.value as Company['plan'])}
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              >
                <option value="enterprise">Enterprise</option>
                <option value="standard">Standard</option>
                <option value="trial">Trial</option>
              </select>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={requireStaff2FA}
                  onChange={(e) => setRequireStaff2FA(e.target.checked)}
                />
                <span>{t('superAdmin.requireStaff2fa')}</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCompanyModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"
                >
                  {tc('actions.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                >
                  {tc('actions.create')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Company Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTarget(null)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setDeleteTarget(null);
          }}
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#0F172A] border border-red-200 dark:border-red-900/60 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {t('superAdmin.deleteCompanyTitle')}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t('superAdmin.deleteCompanyWarning', {
                    name: deleteTarget.name,
                    code: deleteTarget.companyCode,
                    count: db.employees.filter((e) => e.companyId === deleteTarget.id).length,
                  })}
                </p>
                <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                  {deleteTarget.subdomain}.kitchen.com
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {tc('actions.cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCompany}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{tc('actions.delete')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <EmployeeFormModal open={employeeModalOpen} onClose={() => setEmployeeModalOpen(false)} />
    </div>
  );
};
