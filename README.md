# Kitchen Management — Enterprise Multi-Tenant Central Kitchen Management System

A multi-tenant enterprise web application designed for independent restaurant and hospitality companies to manage daily central kitchen operations with complete tenant isolation, role-based access control, checklist verification workflows, temperature monitoring, real-time group chat, notices, personal alarms, immutable audit logs, and strict trilingual support (**বাংলা**, **English**, and **العربية** with full RTL layout).

## Architecture Overview

- **Frontend**: React, TypeScript, Vite, Tailwind CSS v4 (Light/Dark dual-theme), Recharts, Lucide Icons, `i18next` / `react-i18next`, `qrcode`.
- **Cloud Database & Auth**: Firebase Firestore (with strict multi-tenant security rules in `firestore.rules` and schema blueprint in `firebase-blueprint.json`) + Firebase Google Authentication.
- **PostgreSQL Enterprise Reference**: See `docs/database-schema.sql` for the complete multi-tenant relational schema with Row-Level Security (RLS) policies, indexes, and foreign key constraints.
- **Security Core**:
  - Salted **PBKDF2-SHA256** password hashing via Web Crypto API (no plaintext passwords).
  - Genuine **RFC 6238 TOTP 2FA** (Base32 secret, `otpauth://` QR code compatible with Google Authenticator and Microsoft Authenticator, ±1 step window verification, and 8 single-use hashed recovery codes).
  - Strict tenant isolation: Company A can never access Company B records.
  - Workflow enforcement: Staff cannot approve checklists; Supervisors cannot approve their own submissions; rejections require a reason; approved records are terminal and immutable.
  - Account lockout protection after repeated failed login attempts.

## Preview Accounts

All preview accounts use password `Kitchen@2026` (hashed with PBKDF2-SHA256 at boot) and are strictly isolated by tenant:

- **Company A (`aurora.kitchen.com` / ID `1042`)**:
  - Admin (2FA required): `admin.aurora`
  - Manager (2FA required): `manager.aurora`
  - Supervisor (2FA required): `sup.aurora`
  - Staff: `staff.aurora`
- **Company B (`saffron.kitchen.com` / ID `2088`)**:
  - Admin (2FA required): `admin.saffron`
  - Staff: `staff.saffron`
- **Super Admin**: Accessible via Google Sign-In with the configured platform owner email or via the preview shortcut on the login screen. Type `"add new employee"` inside the Super Admin command bar to launch the 14-field dynamic employee provisioning form.

## Scripts & Testing

```bash
npm install
npm run dev      # Local dev server on port 3000
npm run build    # Production build to dist/
npm run lint     # TypeScript strict check

# Automated unit tests (security, TOTP, tenant isolation, i18n parity & strict isolation)
npx --yes tsx --test src/lib/security.test.ts
npx --yes tsx --test src/lib/i18n.test.ts

# Firestore security rules lint
npx eslint firestore.rules
```

## Notes on Browser Capabilities

- **Background Alarms**: Personal alarms use the Web Audio API synthesizer (8 built-in ringtones) and browser Notifications while the application tab is open. Guaranteed wake-up when a browser is fully closed requires platform-level push notification infrastructure or a native mobile app.
- **Transactional Emails**: Password reset uses a 6-digit hashed OTP workflow with expiration, attempt limits, and resend cooldown. In sandbox preview mode, the issued code is shown inline for testing; connect an SMTP/transactional email backend (see `.env.example`) for production delivery.
- **Multi-Language Data**: Interface text strictly shows only the selected language (`bn`, `en`, or `ar`). User-authored group chat messages and notices preserve their exact original script without automatic translation.
