export type Language = 'bn' | 'en' | 'ar';

export type CompanyRole = 'admin' | 'manager' | 'supervisor' | 'staff';
export type UserRole = 'super_admin' | CompanyRole;

export type ChecklistCategory =
  | 'opening'
  | 'closing'
  | 'operation'
  | 'cleaning'
  | 'food_safety'
  | 'temperature'
  | 'equipment'
  | 'hygiene'
  | 'maintenance';

export type SubmissionStatus =
  | 'pending'
  | 'in_progress'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected';

export type PriorityLevel = 'low' | 'normal' | 'high' | 'critical';
export type NoticePriority = 'normal' | 'important' | 'urgent' | 'critical';
export type EquipmentType = 'chiller' | 'freezer' | 'prep_cooler' | 'blast_chiller' | 'dry_storage';
export type AlarmScheduleType = 'daily' | 'weekly' | 'custom';
export type AlarmRingtone =
  | 'classic_bell'
  | 'digital_alarm'
  | 'kitchen_timer'
  | 'soft_reminder'
  | 'emergency_alert'
  | 'double_beep'
  | 'morning_bell'
  | 'notification_tone';

export type AppView =
  | 'dashboard'
  | 'super_admin'
  | 'checklists'
  | 'verification'
  | 'temperature'
  | 'chat'
  | 'notices'
  | 'alarms'
  | 'employees'
  | 'audit'
  | 'reports'
  | 'settings';

export interface Company {
  id: string;
  name: string;
  subdomain: string;
  companyCode: string; // 4 digits
  status: 'active' | 'suspended';
  plan: 'enterprise' | 'standard' | 'trial';
  country: string;
  brandColor: string;
  logoUrl?: string;
  requireStaff2FA: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface Employee {
  id: string;
  companyId: string;
  fullName: string;
  employeeCode: string; // 4 digits, unique within company
  username: string; // unique within company
  email: string;
  mobile: string;
  country: string;
  department: string;
  role: CompanyRole;
  status: 'active' | 'suspended';
  language: Language;
  permissions: string[];
  totpEnabled: boolean;
  totpSecretBase32?: string; // Stored encoded for local enrollment demo; real hash in private doc
  recoveryCodeHashes: string[];
  passwordHash: string; // PBKDF2/SHA-256 salted hash — never plaintext
  failedAttempts: number;
  lockedUntil?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface KitchenSection {
  id: string;
  companyId: string;
  name: string;
  category: string;
  status: 'active' | 'archived';
  createdAt: string;
}

export interface ChecklistTemplate {
  id: string;
  companyId: string;
  title: string;
  description: string;
  category: ChecklistCategory;
  sectionId: string;
  assignedEmployeeId: string;
  priority: PriorityLevel;
  deadline: string; // HH:mm
  recurrence: 'daily' | 'weekly' | 'shift' | 'once';
  requirePhoto: boolean;
  requireTemp: boolean;
  tempMin?: number;
  tempMax?: number;
  version: number;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface ChecklistSubmission {
  id: string;
  companyId: string;
  templateId: string;
  templateVersion: number;
  title: string;
  category: ChecklistCategory;
  sectionId: string;
  assignedEmployeeId: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  status: SubmissionStatus;
  temperatureReading?: number;
  photoUrl?: string;
  photoTimestamp?: string;
  employeeComment?: string;
  supervisorComment?: string;
  rejectionReason?: string;
  reviewerId?: string;
  reviewerName?: string;
  submittedAt?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Equipment {
  id: string;
  companyId: string;
  name: string;
  code: string;
  location: string;
  type: EquipmentType;
  minTemp: number;
  maxTemp: number;
  createdAt: string;
}

export interface TemperatureLog {
  id: string;
  companyId: string;
  equipmentId: string;
  equipmentName: string;
  reading: number;
  minTemp: number;
  maxTemp: number;
  isAlert: boolean;
  employeeId: string;
  employeeName: string;
  correctiveAction?: string;
  verifiedById?: string;
  verifiedByName?: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  companyId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  text: string;
  attachmentUrl?: string;
  readBy: string[];
  createdAt: string;
}

export interface Notice {
  id: string;
  companyId: string;
  title: string;
  description: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  priority: NoticePriority;
  pinned: boolean;
  expiresAt?: string;
  attachmentName?: string;
  readBy: string[];
  createdAt: string;
}

export interface Alarm {
  id: string;
  companyId: string;
  ownerId: string;
  title: string;
  description: string;
  time: string; // HH:mm
  scheduleType: AlarmScheduleType;
  days: number[]; // 0..6
  customDate?: string;
  ringtone: AlarmRingtone;
  enabled: boolean;
  snoozeMinutes: number;
  lastTriggeredAt?: string;
  createdAt: string;
}

export interface AlarmHistoryEntry {
  id: string;
  alarmId: string;
  companyId: string;
  ownerId: string;
  title: string;
  action: 'triggered' | 'snoozed' | 'dismissed';
  timestamp: string;
}

export interface AppNotification {
  id: string;
  companyId: string;
  recipientId: string; // employeeId or 'all'
  type:
    | 'assignment'
    | 'submission'
    | 'approval'
    | 'rejection'
    | 'notice'
    | 'message'
    | 'temperature_alert'
    | 'alarm'
    | 'overdue';
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  companyId: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface LoginHistoryEntry {
  id: string;
  companyId: string;
  username: string;
  status: 'success' | 'failed_password' | 'failed_totp' | 'locked' | 'suspicious';
  device: string;
  timestamp: string;
}

export interface AuthSession {
  userId: string;
  companyId: string | null; // null only for platform super_admin viewing global panel
  activeViewCompanyId?: string | null;
  role: UserRole;
  fullName: string;
  username: string;
  employeeCode: string;
  email: string;
  language: Language;
  totpVerified: boolean;
  isFirebaseAuth: boolean;
  expiresAt: string;
}

export interface TenantWorkspaceData {
  sections: KitchenSection[];
  checklists: ChecklistTemplate[];
  submissions: ChecklistSubmission[];
  equipment: Equipment[];
  temperatureLogs: TemperatureLog[];
  messages: ChatMessage[];
  notices: Notice[];
  alarms: Alarm[];
  alarmHistory: AlarmHistoryEntry[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
  loginHistory: LoginHistoryEntry[];
}

export interface PlatformBackupSnapshot {
  id: string;
  createdAt: string;
  createdBy: string;
  companyCount: number;
  employeeCount: number;
  note: string;
}
