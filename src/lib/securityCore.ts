import type {
  Company,
  CompanyRole,
  SubmissionStatus,
  UserRole,
  ChecklistSubmission,
  Equipment,
} from '../types';

export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function normalizeDigits(value: string): string {
  const bnDigits = '০১২৩৪৫৬৭৮৯';
  const arDigits = '٠١٢٣٤٥٦٧٨٩';
  return value.replace(/[০-৯٠-٩]/g, (ch) => {
    const bnIdx = bnDigits.indexOf(ch);
    if (bnIdx !== -1) return String(bnIdx);
    const arIdx = arDigits.indexOf(ch);
    if (arIdx !== -1) return String(arIdx);
    return ch;
  });
}

/**
 * Resolves company subdomain from URL hostname or ?tenant= query parameter.
 * E.g. https://aurora.kitchen.com -> "aurora"
 */
export function resolveSubdomainFromLocation(hostname: string, search = ''): string | null {
  const params = new URLSearchParams(search);
  const queryTenant = params.get('tenant');
  if (queryTenant && /^[a-z0-9-]+$/i.test(queryTenant.trim())) {
    return queryTenant.trim().toLowerCase();
  }

  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.run.app') ||
    host.endsWith('.web.app')
  ) {
    return null;
  }

  const parts = host.split('.');
  if (parts.length >= 3 && parts[0] !== 'www' && parts[0] !== 'app') {
    return parts[0];
  }
  return null;
}

export function findTenantCompany(
  companies: Company[],
  subdomainOrName: string,
  companyCode?: string
): Company | null {
  const normalized = subdomainOrName.trim().toLowerCase().replace(/\.kitchen\.com$/i, '');
  const matched = companies.find(
    (c) =>
      c.subdomain.toLowerCase() === normalized ||
      c.name.toLowerCase() === normalized
  );
  if (!matched) return null;
  if (companyCode !== undefined && matched.companyCode !== companyCode.trim()) {
    return null;
  }
  return matched;
}

/**
 * Enforces strict multi-tenant access isolation at the logic layer.
 */
export function canAccessCompany(
  actor: { role: UserRole; companyId: string | null },
  targetCompanyId: string
): boolean {
  if (actor.role === 'super_admin') return true;
  if (!actor.companyId) return false;
  return actor.companyId === targetCompanyId;
}

export function requiresTwoFactor(role: UserRole, company?: Pick<Company, 'requireStaff2FA'>): boolean {
  if (role === 'super_admin' || role === 'admin' || role === 'manager' || role === 'supervisor') {
    return true;
  }
  return Boolean(company?.requireStaff2FA);
}

export interface RolePermissions {
  canAccessSuperAdmin: boolean;
  canManageCompanies: boolean;
  canCreateEmployees: boolean;
  canViewAllEmployees: boolean;
  canManageChecklists: boolean;
  canManageSections: boolean;
  canApproveSubmissions: boolean;
  canPublishNotices: boolean;
  canViewReports: boolean;
  canViewAuditLogs: boolean;
  canManageEquipment: boolean;
  canVerifyTemperature: boolean;
  canUseGroupChat: boolean;
  canManagePersonalAlarms: boolean;
}

export function getRolePermissions(role: UserRole): RolePermissions {
  switch (role) {
    case 'super_admin':
      return {
        canAccessSuperAdmin: true,
        canManageCompanies: true,
        canCreateEmployees: true,
        canViewAllEmployees: true,
        canManageChecklists: true,
        canManageSections: true,
        canApproveSubmissions: true,
        canPublishNotices: true,
        canViewReports: true,
        canViewAuditLogs: true,
        canManageEquipment: true,
        canVerifyTemperature: true,
        canUseGroupChat: true,
        canManagePersonalAlarms: true,
      };
    case 'admin':
      return {
        canAccessSuperAdmin: false,
        canManageCompanies: false,
        canCreateEmployees: false, // Privileged provisioning controlled by Super Admin
        canViewAllEmployees: true,
        canManageChecklists: false,
        canManageSections: false,
        canApproveSubmissions: true,
        canPublishNotices: true,
        canViewReports: true,
        canViewAuditLogs: true,
        canManageEquipment: false,
        canVerifyTemperature: true,
        canUseGroupChat: true,
        canManagePersonalAlarms: true,
      };
    case 'manager':
      return {
        canAccessSuperAdmin: false,
        canManageCompanies: false,
        canCreateEmployees: false,
        canViewAllEmployees: true,
        canManageChecklists: true,
        canManageSections: true,
        canApproveSubmissions: true,
        canPublishNotices: true,
        canViewReports: true,
        canViewAuditLogs: false,
        canManageEquipment: true,
        canVerifyTemperature: true,
        canUseGroupChat: true,
        canManagePersonalAlarms: true,
      };
    case 'supervisor':
      return {
        canAccessSuperAdmin: false,
        canManageCompanies: false,
        canCreateEmployees: false,
        canViewAllEmployees: false,
        canManageChecklists: false,
        canManageSections: false,
        canApproveSubmissions: true,
        canPublishNotices: true,
        canViewReports: false,
        canViewAuditLogs: false,
        canManageEquipment: false,
        canVerifyTemperature: true,
        canUseGroupChat: true,
        canManagePersonalAlarms: true,
      };
    case 'staff':
    default:
      return {
        canAccessSuperAdmin: false,
        canManageCompanies: false,
        canCreateEmployees: false,
        canViewAllEmployees: false,
        canManageChecklists: false,
        canManageSections: false,
        canApproveSubmissions: false,
        canPublishNotices: false,
        canViewReports: false,
        canViewAuditLogs: false,
        canManageEquipment: false,
        canVerifyTemperature: false,
        canUseGroupChat: true,
        canManagePersonalAlarms: true,
      };
  }
}

const VALID_TRANSITIONS: Record<SubmissionStatus, SubmissionStatus[]> = {
  pending: ['in_progress', 'submitted'],
  in_progress: ['submitted'],
  submitted: ['under_review', 'approved', 'rejected'],
  under_review: ['approved', 'rejected'],
  rejected: ['in_progress', 'submitted'],
  approved: [], // Terminal immutable state
};

export function canTransitionSubmission(params: {
  current: ChecklistSubmission;
  nextStatus: SubmissionStatus;
  actorId: string;
  actorRole: UserRole;
  actorCompanyId: string | null;
  rejectionReason?: string;
}): { allowed: boolean; reason?: string } {
  const { current, nextStatus, actorId, actorRole, actorCompanyId, rejectionReason } = params;

  if (!canAccessCompany({ role: actorRole, companyId: actorCompanyId }, current.companyId)) {
    return { allowed: false, reason: 'Cross-tenant access denied' };
  }

  if (!VALID_TRANSITIONS[current.status].includes(nextStatus)) {
    return { allowed: false, reason: `Invalid workflow transition from ${current.status} to ${nextStatus}` };
  }

  // Submitting / working on task
  if (nextStatus === 'in_progress' || nextStatus === 'submitted') {
    if (actorRole === 'staff' && current.employeeId !== actorId && current.assignedEmployeeId !== actorId) {
      return { allowed: false, reason: 'Staff can only submit their own assigned tasks' };
    }
    return { allowed: true };
  }

  // Reviewing / Approving / Rejecting
  const perms = getRolePermissions(actorRole);
  if (!perms.canApproveSubmissions) {
    return { allowed: false, reason: 'Insufficient permission to approve or reject submissions' };
  }

  // CRITICAL: Supervisor must NEVER approve their own submission
  if (actorRole === 'supervisor' && current.employeeId === actorId) {
    return { allowed: false, reason: 'Supervisors cannot approve or reject their own submissions' };
  }

  if (nextStatus === 'rejected' && (!rejectionReason || rejectionReason.trim().length < 3)) {
    return { allowed: false, reason: 'Rejection reason is mandatory' };
  }

  return { allowed: true };
}

export function evaluateTemperature(
  equipment: Pick<Equipment, 'minTemp' | 'maxTemp'>,
  reading: number
): { isAlert: boolean; severity: 'normal' | 'warning' | 'critical'; delta: number } {
  if (!Number.isFinite(reading)) {
    return { isAlert: true, severity: 'critical', delta: 0 };
  }
  if (reading < equipment.minTemp) {
    const delta = Number((equipment.minTemp - reading).toFixed(1));
    return { isAlert: true, severity: delta > 2 ? 'critical' : 'warning', delta: -delta };
  }
  if (reading > equipment.maxTemp) {
    const delta = Number((reading - equipment.maxTemp).toFixed(1));
    return { isAlert: true, severity: delta > 2 ? 'critical' : 'warning', delta };
  }
  return { isAlert: false, severity: 'normal', delta: 0 };
}

export function evaluatePasswordStrength(password: string): {
  score: number; // 0..4
  valid: boolean;
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasDigit: boolean;
    hasSymbol: boolean;
  };
} {
  const checks = {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasDigit: /\d/.test(password),
    hasSymbol: /[^A-Za-z0-9]/.test(password),
  };
  const score = [
    checks.minLength,
    checks.hasUpper && checks.hasLower,
    checks.hasDigit,
    checks.hasSymbol,
  ].filter(Boolean).length;

  return {
    score,
    valid: checks.minLength && checks.hasUpper && checks.hasLower && checks.hasDigit,
    checks,
  };
}

export interface EmployeeFormInput {
  companyId: string;
  fullName: string;
  employeeCode: string;
  role: CompanyRole;
  mobile: string;
  email: string;
  country: string;
  department: string;
  username: string;
  password: string;
  confirmPassword: string;
}

export function validateNewEmployee(
  input: EmployeeFormInput,
  existingEmployees: Array<{ companyId: string; employeeCode: string; username: string }>
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.companyId) errors.companyId = 'Company is required';
  if (input.fullName.trim().length < 2) errors.fullName = 'Full name must be at least 2 characters';
  if (!/^\d{4}$/.test(input.employeeCode.trim())) {
    errors.employeeCode = 'Employee ID must be exactly 4 digits';
  }
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(input.username.trim())) {
    errors.username = 'Username must be 3-40 alphanumeric characters';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Valid email address is required';
  }
  if (!/^\+?[0-9\s-]{7,20}$/.test(input.mobile.trim())) {
    errors.mobile = 'Valid mobile number is required';
  }
  if (!input.department.trim()) errors.department = 'Department is required';
  if (!input.country.trim()) errors.country = 'Country is required';

  const strength = evaluatePasswordStrength(input.password);
  if (!strength.valid) {
    errors.password = 'Password needs 8+ chars, uppercase, lowercase, and a number';
  }
  if (input.password !== input.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match';
  }

  const companyPeers = existingEmployees.filter((e) => e.companyId === input.companyId);
  if (companyPeers.some((e) => e.employeeCode === input.employeeCode.trim())) {
    errors.employeeCode = 'Employee ID already exists in this company';
  }
  if (
    companyPeers.some(
      (e) => e.username.toLowerCase() === input.username.trim().toLowerCase()
    )
  ) {
    errors.username = 'Username already exists in this company';
  }

  return errors;
}

export function validateImageFile(file: { type: string; size: number }): {
  valid: boolean;
  error?: string;
} {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return { valid: false, error: 'Only JPG, PNG, and WebP images are allowed' };
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return { valid: false, error: 'Image exceeds 2 MB limit' };
  }
  return { valid: true };
}

export function isSessionRestorable(
  session:
    | {
        userId?: string;
        role?: UserRole;
        companyId?: string | null;
        expiresAt?: string;
        totpVerified?: boolean;
        isFirebaseAuth?: boolean;
      }
    | null
    | undefined,
  companies: Array<{ id: string; status: string; requireStaff2FA?: boolean }>,
  employees: Array<{ id: string; companyId: string; status: string; role: string }>,
  nowMs: number = Date.now()
): boolean {
  if (!session || !session.userId || !session.role || !session.expiresAt) {
    return false;
  }
  const expiresMs = new Date(session.expiresAt).getTime();
  if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) {
    return false;
  }
  if (session.role === 'super_admin') {
    return Boolean(session.totpVerified || session.isFirebaseAuth);
  }
  if (!session.companyId) {
    return false;
  }
  const company = companies.find((c) => c.id === session.companyId);
  if (!company || company.status !== 'active') {
    return false;
  }
  const employee = employees.find(
    (e) => e.id === session.userId && e.companyId === session.companyId
  );
  if (!employee || employee.status !== 'active') {
    return false;
  }
  if (
    requiresTwoFactor(session.role, { requireStaff2FA: Boolean(company.requireStaff2FA) }) &&
    !session.totpVerified &&
    !session.isFirebaseAuth
  ) {
    return false;
  }
  return true;
}

