# Enterprise Multi-Tenant Hospital Management System (HMS) — Comprehensive System Documentation

## 1. System Architecture

The Hospital Management System is architected as an **Enterprise Multi-Tenant Next.js (App Router)** healthcare platform utilizing **PostgreSQL** via **Prisma ORM**, styled with Tailwind CSS, and verified against zero cross-tenant leakage.

```
                               ┌──────────────────────────────────────────────┐
                               │            Client Browser / Devices          │
                               │   (Desktop / Tablet Responsive Interface)   │
                               └──────────────────────┬───────────────────────┘
                                                      │ HTTPS / TLS 1.3
                                                      ▼
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                               Next.js App Router (Port 3000)                                │
│                                                                                             │
│  ┌─────────────────────────┐  ┌─────────────────────────┐  ┌──────────────────────────────┐ │
│  │   Edge Middleware       │  │   API Route Handlers    │  │   React Server / Client      │ │
│  │   - Security Headers    │  │   - Auth Guards         │  │   - Role-Tailored Dashboards │ │
│  │   - Rate Limiting       │  │   - Input Validation    │  │   - Fast Search & Tables     │ │
│  │   - Cookie Verification │  │   - Zod Sanitization    │  │   - Modals & PDF Generators  │ │
│  └────────────┬────────────┘  └────────────┬────────────┘  └──────────────┬───────────────┘ │
│               │                            │                              │                 │
│               └────────────────────────────┼──────────────────────────────┘                 │
│                                            ▼                                                │
│                      ┌───────────────────────────────────────────┐                          │
│                      │     Data Access Layer (DAL & Guards)      │                          │
│                      │     - Tenant Boundary Validator           │                          │
│                      │     - RBAC Authorization Engine           │                          │
│                      │     - Immutable Audit Logger              │                          │
│                      └─────────────────────┬─────────────────────┘                          │
└────────────────────────────────────────────┼────────────────────────────────────────────────┘
                                             │ Parameterized SQL Queries (Prisma Engine)
                                             ▼
                               ┌───────────────────────────┐
                               │   PostgreSQL 16 Database  │
                               │   - Multi-Tenant Schema   │
                               │   - Composite Indexes     │
                               │   - Foreign Keys Cascade  │
                               └───────────────────────────┘
```

---

## 2. Database Schema Model

The multi-tenant schema incorporates comprehensive clinical and administrative entities keyed by `hospitalId`:

| Entity | Table Name | Purpose | Primary Relations |
|---|---|---|---|
| **Hospital** | `hospitals` | Master tenant record with branding & billing configs | Has many Users, Staff, Departments, Patients, Visits, Invoices |
| **User** | `users` | Authenticated system login account | Belongs to Hospital, Staff profile, SystemRole |
| **Session** | `sessions` | Active server-side token session tracking | Belongs to User, Hospital |
| **Staff** | `staff` | Professional hospital employee dossier | Belongs to Department, Hospital; linked to User |
| **Department** | `departments` | Clinical/operational department | Belongs to Hospital; has many Staff, Visits |
| **Patient** | `patients` | Patient demographics, emergency contacts, alerts | Belongs to Hospital; has many Visits, Invoices |
| **Visit** | `visits` | Clinical encounter with triage priority & queue ticket | Belongs to Patient, Department, Doctor, Hospital |
| **Consultation**| `consultations` | Permanent clinical record with diagnosis & observations | 1:1 with Visit; has many Labs, Prescriptions |
| **LabRequest** | `lab_requests` | Diagnostic orders, specimens, analyzer findings | Belongs to Consultation, Patient, Hospital, Technicians |
| **Prescription**| `prescriptions`| Pharmacy orders with item-by-item fulfillment | Belongs to Consultation, Patient; has many Items |
| **Invoice** | `invoices` | Multi-item billing ledger, auto-calculated balance | Belongs to Patient, Visit, Hospital; has many Items |
| **Payment** | `payments` | Monetary transactions (Cash, Card, Mobile Money) | Belongs to Invoice, Patient, Hospital; Cashier staff |
| **AuditLog** | `audit_logs` | Immutable audit trail for forensics & compliance | Belongs to Hospital, User |
| **Notification**| `notifications`| Role-targeted real-time alerts & unread badges | Scoped by Hospital, User, Role, Department |

---

## 3. Authentication & Security Architecture

1. **Token Architecture**: Signed JWT (`HS256`) using `jose` with an 8-hour expiration.
2. **Cookie Security**: `hms_session` cookie configured with `httpOnly: true`, `secure: true` (in production), `sameSite: "lax"`, `path: "/"`.
3. **Password Storage**: `bcryptjs` with 12 salt rounds; passwords enforce $\ge 8$ characters, uppercase, lowercase, numbers, and special characters.
4. **Rate Limiting**: Sliding-window rate limiter on `/api/auth/login` allowing max **10 attempts per IP per 15 minutes** with HTTP `429` response and `Retry-After` headers.
5. **Secret Startup Check**: `assertAuthSecretConfigured()` throws a startup error if `AUTH_SECRET` is missing, too short ($< 32$ chars), or uses fallback keys in production.
6. **Error Sanitization**: Production error responses never leak stack traces or internal schema details.

---

## 4. Role-Based Access Control (RBAC) & Permissions

| Role | Core Functional Permissions |
|---|---|
| **HOSPITAL_ADMIN** | Full administrative control: `hospital.manage`, `staff.manage`, `departments.manage`, `audit.view`, `reports.view`, `reports.export` |
| **RECEPTIONIST** | `patients.view`, `patients.create`, `patients.update`, `visits.view`, `visits.create`, `visits.update` |
| **DOCTOR** / **SURGEON** | `patients.view`, `visits.view`, `consultation.view`, `consultation.create`, `consultation.update`, `consultation.sign`, `orders.lab`, `orders.radiology`, `prescriptions.create` |
| **NURSE** | `patients.view`, `visits.view`, `visits.update`, `consultation.view` |
| **LAB_TECHNICIAN** | `patients.view`, `laboratory.view`, `laboratory.update`, `orders.lab` |
| **PHARMACIST** | `patients.view`, `pharmacy.view`, `pharmacy.dispense`, `prescriptions.view` |
| **ACCOUNTANT** / **CASHIER** | `patients.view` (clinical notes restricted), `billing.view`, `billing.create`, `billing.update`, `payments.view`, `payments.create`, `reports.view` |

---

## 5. API Structure

All APIs enforce authentication and multi-tenant scoping:

### Authentication Endpoints
- `POST /api/auth/login` — Authenticate user and issue secure cookie (Rate limited)
- `POST /api/auth/logout` — Invalidate session in DB and clear cookie
- `GET /api/auth/me` — Retrieve active authenticated session payload

### Operational Core (`/api/v1`)
- `/api/v1/patients` — List/create patients (supports bounded pagination & search)
- `/api/v1/patients/[id]` — Patient details, timeline, medical history, clinical restriction
- `/api/v1/visits` — Clinical encounters & triage queue
- `/api/v1/visits/[id]/start` — Doctor calls patient
- `/api/v1/visits/[id]/complete` — Seal encounter
- `/api/v1/consultations` — Active and historical consultation encounters
- `/api/v1/consultations/[id]/draft` — Autosave clinical draft
- `/api/v1/consultations/[id]/complete` — Sign off consultation
- `/api/v1/laboratory/requests` — Diagnostic laboratory workbench queue
- `/api/v1/laboratory/requests/[id]/accept` — Technician accepts order
- `/api/v1/laboratory/requests/[id]/collect-sample` — Record specimen collection
- `/api/v1/laboratory/requests/[id]/process` — Start analyzer processing
- `/api/v1/laboratory/requests/[id]/complete` — Enter findings and panic flags
- `/api/v1/pharmacy/prescriptions` — Pharmacy fulfillment queue
- `/api/v1/pharmacy/prescriptions/[id]/accept` — Pharmacist claims Rx
- `/api/v1/pharmacy/prescriptions/[id]/dispense` — Record dispensed batches & quantities
- `/api/v1/billing/invoices` — Multi-service invoicing ledger
- `/api/v1/billing/payments` — Cashier transaction ledger & balance settlement
- `/api/v1/documents/[type]/[id]` — Branded PDF/Print generation (Receipt, Invoice, Statement, History, Lab)
- `/api/v1/documents/[type]` — Aggregate reports (Payment report, Debt report, Hospital operational report)
- `/api/v1/dashboard/stats` — Executive analytics KPIs and Recharts chart datasets
- `/api/v1/notifications` — Role-targeted notifications and unread counter
- `/api/v1/search` — Universal global cross-entity search index
- `/api/health` — System uptime, DB connection latency, and memory probe

---

## 6. Testing & Quality Assurance

Run the unified master test suite:

```bash
npx tsx tests/run-all-tests.ts
```

All 6 automated test suites pass with 100% compliance:
- **E2E Patient Lifecycle & Journey** (`tests/e2e-patient-journey.test.ts`)
- **Security Hardening & Multi-Tenant Isolation** (`tests/security-hardening.test.ts`)
- **Executive Dashboards & Reports** (`tests/dashboard-and-reports.test.ts`)
- **Notifications & Global Search Engine** (`tests/notifications-and-search.test.ts`)
- **Billing & Multi-Item Payments** (`tests/billing-and-payments.test.ts`)
- **PDF Documents & Formatted Exports** (`tests/documents-and-reports.test.ts`)

---

## 7. Deployment & Operations

### Docker Quickstart
```bash
# 1. Configure environment
cp .env.example .env

# 2. Build and start services
docker-compose up -d --build

# 3. Apply database migrations
docker-compose exec hms-app npx prisma migrate deploy
```

### Production Checklist
1. Enable HTTPS / TLS 1.3 with automated certificate renewal.
2. Set high-entropy `AUTH_SECRET` ($\ge 64$ hex characters).
3. Configure PostgreSQL connection pooling (PgBouncer).
4. Set automated daily GPG-encrypted database backups.
