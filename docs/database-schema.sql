-- Kitchen Management — Enterprise Multi-Tenant PostgreSQL Schema with Row-Level Security (RLS)
-- Reference production SQL migration matching the active tenant-isolated Firestore blueprint.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  subdomain VARCHAR(64) UNIQUE NOT NULL CHECK (subdomain ~ '^[a-z0-9-]+$'),
  company_code CHAR(4) UNIQUE NOT NULL CHECK (company_code ~ '^[0-9]{4}$'),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  plan VARCHAR(20) NOT NULL DEFAULT 'enterprise' CHECK (plan IN ('enterprise', 'standard', 'trial')),
  country VARCHAR(80),
  brand_color VARCHAR(16) DEFAULT '#2563EB',
  logo_url TEXT,
  require_staff_2fa BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  full_name VARCHAR(120) NOT NULL,
  employee_code CHAR(4) NOT NULL CHECK (employee_code ~ '^[0-9]{4}$'),
  username VARCHAR(64) NOT NULL,
  email VARCHAR(160) NOT NULL,
  mobile VARCHAR(40) NOT NULL,
  country VARCHAR(80),
  department VARCHAR(100),
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'manager', 'supervisor', 'staff')),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  language CHAR(2) NOT NULL DEFAULT 'en' CHECK (language IN ('bn', 'en', 'ar')),
  password_hash TEXT NOT NULL, -- Argon2id hash
  totp_secret_encrypted TEXT,
  totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  recovery_code_hashes TEXT[] DEFAULT '{}',
  failed_login_attempts INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, employee_code),
  UNIQUE (company_id, username)
);

CREATE TABLE kitchen_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  name VARCHAR(100) NOT NULL,
  category VARCHAR(60),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE checklist_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  section_id UUID NOT NULL REFERENCES kitchen_sections(id),
  title VARCHAR(160) NOT NULL,
  description TEXT,
  category VARCHAR(30) NOT NULL CHECK (category IN (
    'opening', 'closing', 'operation', 'cleaning',
    'food_safety', 'temperature', 'equipment', 'hygiene', 'maintenance'
  )),
  assigned_employee_id UUID REFERENCES employees(id),
  priority VARCHAR(20) NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'critical')),
  deadline VARCHAR(40),
  recurrence VARCHAR(20) DEFAULT 'daily',
  require_photo BOOLEAN NOT NULL DEFAULT FALSE,
  require_temp BOOLEAN NOT NULL DEFAULT FALSE,
  temp_min NUMERIC(5,2),
  temp_max NUMERIC(5,2),
  version INT NOT NULL DEFAULT 1,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE checklist_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  template_id UUID NOT NULL REFERENCES checklist_templates(id),
  template_version INT NOT NULL,
  employee_id UUID NOT NULL REFERENCES employees(id),
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'in_progress', 'submitted', 'under_review', 'approved', 'rejected')),
  temperature_reading NUMERIC(5,2),
  photo_object_key TEXT,
  employee_comment TEXT,
  supervisor_comment TEXT,
  rejection_reason TEXT,
  reviewer_id UUID REFERENCES employees(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT no_self_approval CHECK (reviewer_id IS NULL OR reviewer_id <> employee_id)
);

CREATE TABLE equipment (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  name VARCHAR(120) NOT NULL,
  code VARCHAR(40) NOT NULL,
  location VARCHAR(120),
  type VARCHAR(30) NOT NULL,
  min_temp NUMERIC(5,2) NOT NULL,
  max_temp NUMERIC(5,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (min_temp <= max_temp)
);

CREATE TABLE temperature_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  equipment_id UUID NOT NULL REFERENCES equipment(id),
  employee_id UUID NOT NULL REFERENCES employees(id),
  reading NUMERIC(5,2) NOT NULL,
  is_alert BOOLEAN NOT NULL,
  corrective_action TEXT,
  verified_by_id UUID REFERENCES employees(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  sender_id UUID NOT NULL REFERENCES employees(id),
  body TEXT NOT NULL,
  attachment_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE notices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  author_id UUID NOT NULL REFERENCES employees(id),
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  priority VARCHAR(20) NOT NULL CHECK (priority IN ('normal', 'important', 'urgent', 'critical')),
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE alarms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  owner_id UUID NOT NULL REFERENCES employees(id),
  title VARCHAR(120) NOT NULL,
  description TEXT,
  alarm_time CHAR(5) NOT NULL,
  schedule_type VARCHAR(20) NOT NULL CHECK (schedule_type IN ('daily', 'weekly', 'custom')),
  days INT[] DEFAULT '{}',
  ringtone VARCHAR(40) NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  snooze_minutes INT NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  actor_id UUID NOT NULL,
  action VARCHAR(100) NOT NULL,
  target_type VARCHAR(60) NOT NULL,
  target_id VARCHAR(128),
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enforce Row-Level Security (RLS) on every tenant table
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE kitchen_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE checklist_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE checklist_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE temperature_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE alarms ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Tenant isolation policies driven by app.current_company_id session setting
CREATE POLICY tenant_iso_employees ON employees
  USING (company_id = current_setting('app.current_company_id', true)::uuid);
CREATE POLICY tenant_iso_sections ON kitchen_sections
  USING (company_id = current_setting('app.current_company_id', true)::uuid);
CREATE POLICY tenant_iso_checklists ON checklist_templates
  USING (company_id = current_setting('app.current_company_id', true)::uuid);
CREATE POLICY tenant_iso_submissions ON checklist_submissions
  USING (company_id = current_setting('app.current_company_id', true)::uuid);
CREATE POLICY tenant_iso_equipment ON equipment
  USING (company_id = current_setting('app.current_company_id', true)::uuid);
CREATE POLICY tenant_iso_temp_logs ON temperature_logs
  USING (company_id = current_setting('app.current_company_id', true)::uuid);
CREATE POLICY tenant_iso_messages ON messages
  USING (company_id = current_setting('app.current_company_id', true)::uuid);
CREATE POLICY tenant_iso_notices ON notices
  USING (company_id = current_setting('app.current_company_id', true)::uuid);
CREATE POLICY tenant_iso_alarms ON alarms
  USING (company_id = current_setting('app.current_company_id', true)::uuid
    AND owner_id = current_setting('app.current_employee_id', true)::uuid);
CREATE POLICY tenant_iso_audit_logs ON audit_logs
  USING (company_id = current_setting('app.current_company_id', true)::uuid);

-- Performance indexes
CREATE INDEX idx_employees_company ON employees(company_id);
CREATE INDEX idx_submissions_company_status ON checklist_submissions(company_id, status);
CREATE INDEX idx_temp_logs_company_created ON temperature_logs(company_id, created_at DESC);
CREATE INDEX idx_messages_company_created ON messages(company_id, created_at DESC);
CREATE INDEX idx_audit_company_created ON audit_logs(company_id, created_at DESC);
