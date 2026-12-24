import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X, UserPlus, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { evaluatePasswordStrength } from '../lib/securityCore';
import { TotpQrPanel } from './TotpQrPanel';
import type { CompanyRole } from '../types';

interface EmployeeFormModalProps {
  open: boolean;
  onClose: () => void;
  defaultCompanyId?: string;
}

const PERMISSION_OPTIONS = [
  'view_all',
  'manage_checklists',
  'manage_sections',
  'approve_checklists',
  'verify_temperature',
  'manage_notices',
  'view_reports',
  'view_audit',
  'complete_checklists',
  'group_chat',
];

export const EmployeeFormModal: React.FC<EmployeeFormModalProps> = ({
  open,
  onClose,
  defaultCompanyId,
}) => {
  const { t } = useTranslation('dashboard');
  const { t: tc } = useTranslation('common');
  const { db, createEmployee, showToast } = useApp();

  const defaultCompany = defaultCompanyId
    ? db.companies.find((c) => c.id === defaultCompanyId)
    : undefined;
  const [companyName, setCompanyName] = useState(defaultCompany?.name || '');
  const [fullName, setFullName] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [role, setRole] = useState<CompanyRole>('staff');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('United Arab Emirates');
  const [department, setDepartment] = useState('Preparation Room');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState<'active' | 'suspended'>('active');
  const [permissions, setPermissions] = useState<string[]>(['complete_checklists', 'group_chat']);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [createdEnrollment, setCreatedEnrollment] = useState<{
    username: string;
    companyName: string;
    secret?: string;
    recoveryCodes?: string[];
  } | null>(null);

  if (!open) return null;

  const strength = evaluatePasswordStrength(password);
  const matchedCompany = db.companies.find(
    (c) =>
      c.name.toLowerCase() === companyName.trim().toLowerCase() ||
      c.subdomain.toLowerCase() === companyName.trim().toLowerCase() ||
      c.companyCode === companyName.trim()
  );

  const togglePermission = (perm: string) => {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setSubmitting(true);
    try {
      const res = await createEmployee({
        companyId: matchedCompany?.id || '',
        companyName: companyName.trim(),
        fullName,
        employeeCode,
        role,
        mobile,
        email,
        country,
        department,
        username,
        password,
        confirmPassword,
        status,
        permissions,
      });
      if (!res.ok) {
        setErrors(res.errors || {});
        return;
      }
      showToast(t('employees.createdSuccess'), 'success');
      setCreatedEnrollment({
        username,
        companyName: res.companyName
          ? `${res.companyName} (${res.companyCode} · ${res.subdomain}.kitchen.com)`
          : companyName.trim() || 'Kitchen Management',
        secret: res.totpSecret,
        recoveryCodes: res.recoveryCodes,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setCreatedEnrollment(null);
    setCompanyName(defaultCompany?.name || '');
    setFullName('');
    setEmployeeCode('');
    setMobile('');
    setEmail('');
    setUsername('');
    setPassword('');
    setConfirmPassword('');
    setErrors({});
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden my-8">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold">{t('employees.createTitle')}</h2>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label={tc('actions.close')}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 max-h-[80vh] overflow-y-auto">
          {createdEnrollment ? (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1 text-sm text-emerald-900 dark:text-emerald-200">
                  <div className="font-semibold">{t('employees.createdSuccess')}</div>
                  <div className="text-xs opacity-80">
                    {createdEnrollment.username} · {createdEnrollment.companyName}
                  </div>
                </div>
              </div>

              {createdEnrollment.secret && (
                <TotpQrPanel
                  secret={createdEnrollment.secret}
                  username={createdEnrollment.username}
                  companyName={createdEnrollment.companyName}
                  recoveryCodes={createdEnrollment.recoveryCodes}
                />
              )}

              <button
                type="button"
                onClick={handleResetAndClose}
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
              >
                {tc('actions.close')}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    1. {t('superAdmin.companyName')}
                  </label>
                  <input
                    type="text"
                    required
                    dir="auto"
                    list="km-company-suggestions"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder={t('superAdmin.companyName')}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                  />
                  <datalist id="km-company-suggestions">
                    {db.companies.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.companyCode}
                      </option>
                    ))}
                  </datalist>
                  {errors.companyId && <p className="text-xs text-red-500">{errors.companyId}</p>}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    2. {t('employees.fullName')}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                  />
                  {errors.fullName && <p className="text-xs text-red-500">{errors.fullName}</p>}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    3. {tc('common.employeeId')} (4 digits)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={4}
                    value={employeeCode}
                    onChange={(e) => setEmployeeCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="1009"
                    className="w-full px-3 py-2 text-sm font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                  />
                  {errors.employeeCode && <p className="text-xs text-red-500">{errors.employeeCode}</p>}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    4. {t('employees.position')}
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as CompanyRole)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                  >
                    <option value="admin">{tc('roles.admin')}</option>
                    <option value="manager">{tc('roles.manager')}</option>
                    <option value="supervisor">{tc('roles.supervisor')}</option>
                    <option value="staff">{tc('roles.staff')}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    5. {tc('common.mobile')}
                  </label>
                  <input
                    type="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="+971 50 000 0000"
                    className="w-full px-3 py-2 text-sm font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                  />
                  {errors.mobile && <p className="text-xs text-red-500">{errors.mobile}</p>}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    6. {tc('common.email')}
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="employee@gmail.com"
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                  />
                  {errors.email && <p className="text-xs text-red-500">{errors.email}</p>}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    7. {tc('common.country')}
                  </label>
                  <input
                    type="text"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    8. {tc('common.department')}
                  </label>
                  <input
                    type="text"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    9. {tc('common.username')}
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. chef.karim"
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                  />
                  {errors.username && <p className="text-xs text-red-500">{errors.username}</p>}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    10. {t('employees.password')}
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                  />
                  <div className="flex items-center gap-1 pt-1">
                    {[1, 2, 3, 4].map((lvl) => (
                      <div
                        key={lvl}
                        className={`h-1 flex-1 rounded-full ${
                          strength.score >= lvl
                            ? strength.score >= 3
                              ? 'bg-emerald-500'
                              : 'bg-amber-500'
                            : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>
                  {errors.password && <p className="text-xs text-red-500">{errors.password}</p>}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    11. {t('employees.confirmPassword')}
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                  />
                  {errors.confirmPassword && <p className="text-xs text-red-500">{errors.confirmPassword}</p>}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    12. {t('employees.accountStatus')}
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'active' | 'suspended')}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                  >
                    <option value="active">{tc('status.active')}</option>
                    <option value="suspended">{tc('status.suspended')}</option>
                  </select>
                </div>
              </div>

              {/* 13. Assigned Permissions */}
              <div className="space-y-2 pt-2">
                <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  13. {t('employees.assignedPermissions')}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PERMISSION_OPTIONS.map((perm) => (
                    <label
                      key={perm}
                      className="flex items-center gap-2 text-xs px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={permissions.includes(perm)}
                        onChange={() => togglePermission(perm)}
                      />
                      <span className="truncate">{perm.replace(/_/g, ' ')}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* 14. TOTP Enrollment note */}
              <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 text-xs text-blue-900 dark:text-blue-200">
                14. {t('employees.totpEnrollment')} — {t('employees.totpMandatory')}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                >
                  {tc('actions.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  {tc('actions.create')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
