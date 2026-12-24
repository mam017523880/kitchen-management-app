import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmployeeFormModal } from './EmployeeFormModal';
import { getLocaleTag } from '../i18n';

export const EmployeesView: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const { t: tc } = useTranslation('common');
  const { session, activeCompany, activeData, db, language, toggleEmployeeStatus } = useApp();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);

  if (!session || !activeCompany) return null;
  const locale = getLocaleTag(language);

  const employees = db.employees
    .filter((e) => e.companyId === activeCompany.id)
    .filter((e) => (roleFilter === 'all' ? true : e.role === roleFilter))
    .filter((e) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        e.fullName.toLowerCase().includes(q) ||
        e.username.toLowerCase().includes(q) ||
        e.employeeCode.includes(q) ||
        e.department.toLowerCase().includes(q)
      );
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{t('employees.title')}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('employees.subtitle')}</p>
        </div>
        {session.role === 'super_admin' && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('employees.createTitle')}</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tc('actions.search')}
            className="w-full ps-9 pe-3 py-2 text-sm rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800"
        >
          <option value="all">{tc('actions.all')}</option>
          <option value="admin">{tc('roles.admin')}</option>
          <option value="manager">{tc('roles.manager')}</option>
          <option value="supervisor">{tc('roles.supervisor')}</option>
          <option value="staff">{tc('roles.staff')}</option>
        </select>
      </div>

      {/* Employee Directory Table */}
      <div className="rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <th className="py-3 px-4 text-start font-medium">{tc('common.employeeId')}</th>
                <th className="py-3 px-4 text-start font-medium">{t('employees.fullName')}</th>
                <th className="py-3 px-4 text-start font-medium">{t('employees.position')}</th>
                <th className="py-3 px-4 text-start font-medium">{tc('common.department')}</th>
                <th className="py-3 px-4 text-start font-medium">{tc('language.label')}</th>
                <th className="py-3 px-4 text-start font-medium">{t('employees.accountStatus')}</th>
                {(session.role === 'super_admin' || session.role === 'admin') && (
                  <th className="py-3 px-4 text-end font-medium">{tc('common.actions')}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {employees.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                  <td className="py-3 px-4 font-mono-num">{e.employeeCode}</td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900 dark:text-white">{e.fullName}</div>
                    <div className="text-xs text-slate-500">{e.username} · {e.email}</div>
                  </td>
                  <td className="py-3 px-4 text-xs">{tc(`roles.${e.role}`)}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">{e.department}</td>
                  <td className="py-3 px-4 text-xs">
                    {e.language === 'bn' ? 'বাংলা' : e.language === 'ar' ? 'العربية' : 'English'}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <span
                      className={
                        e.status === 'active'
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : 'text-red-600 dark:text-red-400 font-medium'
                      }
                    >
                      {tc(`status.${e.status}`)}
                    </span>
                  </td>
                  {(session.role === 'super_admin' || session.role === 'admin') && (
                    <td className="py-3 px-4 text-end">
                      <button
                        type="button"
                        onClick={() => toggleEmployeeStatus(e.id)}
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {e.status === 'active' ? tc('actions.suspend') : tc('actions.activate')}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Login History */}
      {activeData && activeData.loginHistory.length > 0 && (
        <div className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="text-sm font-semibold">{t('employees.loginHistory')}</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {activeData.loginHistory.slice(0, 8).map((h) => (
              <div key={h.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num">{h.username} · {h.status} · {h.device}</span>
                <span className="font-mono-num text-slate-500">
                  {new Date(h.timestamp).toLocaleString(locale)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <EmployeeFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        defaultCompanyId={activeCompany.id}
      />
    </div>
  );
};
