import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessCompany,
  canTransitionSubmission,
  evaluatePasswordStrength,
  evaluateTemperature,
  findTenantCompany,
  getRolePermissions,
  isSessionRestorable,
  normalizeDigits,
  requiresTwoFactor,
  resolveSubdomainFromLocation,
  SESSION_TTL_MS,
  validateImageFile,
  validateNewEmployee,
} from './securityCore';
import {
  base32Decode,
  base32Encode,
  buildOtpAuthUri,
  generateRecoveryCodes,
  generateTotpCode,
  generateTotpSecret,
  hashPassword,
  verifyPassword,
  verifyTotpCode,
} from './cryptoTotp';
import type { ChecklistSubmission, Company } from '../types';

const companies: Company[] = [
  {
    id: 'comp_a',
    name: 'Company A Kitchen',
    subdomain: 'a',
    companyCode: '1001',
    status: 'active',
    plan: 'enterprise',
    country: 'UAE',
    brandColor: '#2563EB',
    requireStaff2FA: false,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'comp_b',
    name: 'Company B Kitchen',
    subdomain: 'b',
    companyCode: '2002',
    status: 'active',
    plan: 'enterprise',
    country: 'BD',
    brandColor: '#D97706',
    requireStaff2FA: true,
    createdAt: '2026-01-01T00:00:00Z',
  },
];

test('Company A cannot access Company B and vice versa', () => {
  assert.equal(canAccessCompany({ role: 'admin', companyId: 'comp_a' }, 'comp_a'), true);
  assert.equal(canAccessCompany({ role: 'admin', companyId: 'comp_a' }, 'comp_b'), false);
  assert.equal(canAccessCompany({ role: 'staff', companyId: 'comp_b' }, 'comp_a'), false);
  assert.equal(canAccessCompany({ role: 'super_admin', companyId: null }, 'comp_a'), true);
  assert.equal(canAccessCompany({ role: 'super_admin', companyId: null }, 'comp_b'), true);
});

test('Subdomain tenant resolver extracts tenant correctly', () => {
  assert.equal(resolveSubdomainFromLocation('aurora.kitchen.com'), 'aurora');
  assert.equal(resolveSubdomainFromLocation('localhost', '?tenant=saffron'), 'saffron');
  assert.equal(resolveSubdomainFromLocation('www.kitchen.com'), null);
  assert.equal(findTenantCompany(companies, 'a', '1001')?.id, 'comp_a');
  assert.equal(findTenantCompany(companies, 'a', '9999'), null);
});

test('RBAC prevents Staff approvals and Supervisor Super Admin access', () => {
  assert.equal(getRolePermissions('staff').canApproveSubmissions, false);
  assert.equal(getRolePermissions('staff').canManageChecklists, false);
  assert.equal(getRolePermissions('supervisor').canAccessSuperAdmin, false);
  assert.equal(getRolePermissions('manager').canManageChecklists, true);
  assert.equal(getRolePermissions('admin').canViewAuditLogs, true);
  assert.equal(getRolePermissions('super_admin').canCreateEmployees, true);
});

test('Mandatory 2FA rules apply to Admin, Manager, Supervisor, and policy-gated Staff', () => {
  assert.equal(requiresTwoFactor('admin', companies[0]), true);
  assert.equal(requiresTwoFactor('manager', companies[0]), true);
  assert.equal(requiresTwoFactor('supervisor', companies[0]), true);
  assert.equal(requiresTwoFactor('staff', companies[0]), false);
  assert.equal(requiresTwoFactor('staff', companies[1]), true);
});

test('Checklist workflow enforces no self-approval, rejection reason, and immutable approved state', () => {
  const baseSub: ChecklistSubmission = {
    id: 'sub_1',
    companyId: 'comp_a',
    templateId: 'tpl_1',
    templateVersion: 1,
    title: 'Check Chiller',
    category: 'temperature',
    sectionId: 'sec_1',
    assignedEmployeeId: 'emp_sup',
    employeeId: 'emp_sup',
    employeeName: 'Supervisor',
    employeeCode: '1003',
    status: 'submitted',
    createdAt: '2026-01-01T00:00:00Z',
  };

  // Staff cannot approve
  assert.equal(
    canTransitionSubmission({
      current: { ...baseSub, employeeId: 'emp_staff' },
      nextStatus: 'approved',
      actorId: 'emp_staff',
      actorRole: 'staff',
      actorCompanyId: 'comp_a',
    }).allowed,
    false
  );

  // Supervisor cannot approve own submission
  assert.equal(
    canTransitionSubmission({
      current: baseSub,
      nextStatus: 'approved',
      actorId: 'emp_sup',
      actorRole: 'supervisor',
      actorCompanyId: 'comp_a',
    }).allowed,
    false
  );

  // Rejection requires mandatory reason
  assert.equal(
    canTransitionSubmission({
      current: { ...baseSub, employeeId: 'emp_staff' },
      nextStatus: 'rejected',
      actorId: 'emp_sup',
      actorRole: 'supervisor',
      actorCompanyId: 'comp_a',
      rejectionReason: '',
    }).allowed,
    false
  );

  // Valid rejection succeeds
  assert.equal(
    canTransitionSubmission({
      current: { ...baseSub, employeeId: 'emp_staff' },
      nextStatus: 'rejected',
      actorId: 'emp_sup',
      actorRole: 'supervisor',
      actorCompanyId: 'comp_a',
      rejectionReason: 'Photo missing',
    }).allowed,
    true
  );

  // Approved is terminal immutable state
  assert.equal(
    canTransitionSubmission({
      current: { ...baseSub, status: 'approved', employeeId: 'emp_staff' },
      nextStatus: 'rejected',
      actorId: 'emp_mgr',
      actorRole: 'manager',
      actorCompanyId: 'comp_a',
      rejectionReason: 'Change later',
    }).allowed,
    false
  );
});

test('Temperature range evaluation flags out-of-range readings', () => {
  assert.equal(evaluateTemperature({ minTemp: 0, maxTemp: 4 }, 2.5).isAlert, false);
  assert.equal(evaluateTemperature({ minTemp: 0, maxTemp: 4 }, 5.0).severity, 'warning');
  assert.equal(evaluateTemperature({ minTemp: 0, maxTemp: 4 }, 7.5).severity, 'critical');
  assert.equal(evaluateTemperature({ minTemp: -22, maxTemp: -18 }, -20).isAlert, false);
});

test('TOTP RFC 6238 generation, verification, Base32 roundtrip, and recovery codes', async () => {
  const secret = generateTotpSecret();
  const decoded = base32Decode(secret);
  assert.equal(base32Encode(decoded), secret);

  const now = 1700000000000;
  const code = await generateTotpCode(secret, now);
  assert.match(code, /^\d{6}$/);
  assert.equal(await verifyTotpCode(secret, code, now), true);
  assert.equal(await verifyTotpCode(secret, code, now + 30_000, 1), true);
  assert.equal(await verifyTotpCode(secret, '000000', now, 0), code === '000000');

  const uri = buildOtpAuthUri({ secret, username: 'admin', companyName: 'aurora' });
  assert.ok(uri.startsWith('otpauth://totp/'));
  assert.ok(uri.includes(`secret=${secret}`));

  const recovery = generateRecoveryCodes(8);
  assert.equal(recovery.length, 8);
});

test('Password hashing and strength validation work securely', async () => {
  assert.equal(evaluatePasswordStrength('weak').valid, false);
  assert.equal(evaluatePasswordStrength('Kitchen@2026').valid, true);

  const hash = await hashPassword('Kitchen@2026');
  assert.ok(hash.startsWith('pbkdf2$'));
  assert.ok(!hash.includes('Kitchen@2026'));
  assert.equal(await verifyPassword('Kitchen@2026', hash), true);
  assert.equal(await verifyPassword('Wrong@2026', hash), false);
});

test('Employee creation validator enforces unique 4-digit ID and username per company', () => {
  const existing = [{ companyId: 'comp_a', employeeCode: '1001', username: 'admin.a' }];
  const dupErrors = validateNewEmployee(
    {
      companyId: 'comp_a',
      fullName: 'Test User',
      employeeCode: '1001',
      role: 'staff',
      mobile: '+971500000000',
      email: 'test@a.com',
      country: 'UAE',
      department: 'Beef Room',
      username: 'admin.a',
      password: 'Password@123',
      confirmPassword: 'Password@123',
    },
    existing
  );
  assert.ok(dupErrors.employeeCode);
  assert.ok(dupErrors.username);

  // Same ID allowed in Company B (isolated tenant!)
  const otherTenantErrors = validateNewEmployee(
    {
      companyId: 'comp_b',
      fullName: 'Test User',
      employeeCode: '1001',
      role: 'staff',
      mobile: '+971500000000',
      email: 'test@b.com',
      country: 'BD',
      department: 'Beef Room',
      username: 'admin.a',
      password: 'Password@123',
      confirmPassword: 'Password@123',
    },
    existing
  );
  assert.equal(Object.keys(otherTenantErrors).length, 0);
});

test('Photo upload validator rejects non-images and oversized payloads', () => {
  assert.equal(validateImageFile({ type: 'image/jpeg', size: 100_000 }).valid, true);
  assert.equal(validateImageFile({ type: 'application/pdf', size: 1000 }).valid, false);
  assert.equal(validateImageFile({ type: 'image/png', size: 3 * 1024 * 1024 }).valid, false);
});

test('normalizeDigits converts Bangla and Arabic-Indic numerals to ASCII digits', () => {
  assert.equal(normalizeDigits('০০০০'), '0000');
  assert.equal(normalizeDigits('১০৪২'), '1042');
  assert.equal(normalizeDigits('٠٥٧١'), '0571');
  assert.equal(normalizeDigits('0000'), '0000');
});

test('isSessionRestorable enforces expiry, active company/employee status, and 2FA rules', () => {
  const now = 1700000000000;
  const future = new Date(now + 60_000).toISOString();
  const past = new Date(now - 60_000).toISOString();
  const emps = [
    { id: 'emp_a1', companyId: 'comp_a', status: 'active', role: 'admin' },
    { id: 'emp_a2', companyId: 'comp_a', status: 'active', role: 'staff' },
    { id: 'emp_a3', companyId: 'comp_a', status: 'suspended', role: 'staff' },
  ];

  // Super Admin with TOTP verified and valid expiry restores
  assert.equal(
    isSessionRestorable(
      { userId: 'sa_1', role: 'super_admin', companyId: null, expiresAt: future, totpVerified: true },
      [],
      [],
      now
    ),
    true
  );
  // Super Admin without TOTP or Firebase auth rejected
  assert.equal(
    isSessionRestorable(
      { userId: 'sa_1', role: 'super_admin', companyId: null, expiresAt: future, totpVerified: false },
      [],
      [],
      now
    ),
    false
  );
  // Expired session rejected
  assert.equal(
    isSessionRestorable(
      { userId: 'sa_1', role: 'super_admin', companyId: null, expiresAt: past, totpVerified: true },
      [],
      [],
      now
    ),
    false
  );
  // Active staff without 2FA when company doesn't require it restores
  assert.equal(
    isSessionRestorable(
      { userId: 'emp_a2', role: 'staff', companyId: 'comp_a', expiresAt: future, totpVerified: false },
      companies,
      emps,
      now
    ),
    true
  );
  // Admin without 2FA rejected
  assert.equal(
    isSessionRestorable(
      { userId: 'emp_a1', role: 'admin', companyId: 'comp_a', expiresAt: future, totpVerified: false },
      companies,
      emps,
      now
    ),
    false
  );
  // Suspended employee rejected
  assert.equal(
    isSessionRestorable(
      { userId: 'emp_a3', role: 'staff', companyId: 'comp_a', expiresAt: future, totpVerified: false },
      companies,
      emps,
      now
    ),
    false
  );
  // Deleted/missing company rejected
  assert.equal(
    isSessionRestorable(
      { userId: 'emp_a2', role: 'staff', companyId: 'comp_deleted', expiresAt: future, totpVerified: false },
      companies,
      emps,
      now
    ),
    false
  );
  assert.equal(SESSION_TTL_MS, 7 * 24 * 60 * 60 * 1000);
});


