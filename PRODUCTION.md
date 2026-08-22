# Hospital Management System (HMS) — Production Deployment & Operations Guide

This comprehensive document covers all configuration, migration, security, backup, and operational guidelines for deploying the multi-tenant Hospital Management System to a production environment.

---

## 1. Environment Variables

Create a `.env.production` file with the following variables. Never commit this file to source control.

```bash
# ------------------------------------------------------------------------------
# Database Connection (PostgreSQL)
# Use a production-grade PostgreSQL connection string with SSL and connection pooling
# ------------------------------------------------------------------------------
DATABASE_URL="postgresql://hms_admin:StrongPasswordHere@prod-db.example.com:5432/hms_prod?sslmode=require&pgbouncer=true&connection_limit=20"
DIRECT_URL="postgresql://hms_admin:StrongPasswordHere@prod-db.example.com:5432/hms_prod?sslmode=require"

# ------------------------------------------------------------------------------
# Authentication & Cryptography
# Generate a cryptographically secure 64-byte random string: `openssl rand -hex 64`
# ------------------------------------------------------------------------------
AUTH_SECRET="your-64-character-cryptographically-secure-random-secret-key-here"

# ------------------------------------------------------------------------------
# Application Environment
# ------------------------------------------------------------------------------
NODE_ENV="production"
PORT=3000
NEXT_PUBLIC_APP_URL="https://hms.yourdomain.com"

# ------------------------------------------------------------------------------
# Optional External Integrations
# ------------------------------------------------------------------------------
# SMTP_HOST="smtp.sendgrid.net"
# SMTP_PORT=587
# SMTP_USER="apikey"
# SMTP_PASS="SG.xxxxxxxxxxxx"
# S3_BUCKET_NAME="hms-medical-records-prod"
# AWS_REGION="us-east-1"
# AWS_ACCESS_KEY_ID="AKIAxxxxxxxx"
# AWS_SECRET_ACCESS_KEY="xxxxxxxx"
```

---

## 2. Database Migration Strategy

### 2.1 Applying Migrations in CI/CD
Never run `prisma db push` in production. Always apply committed Prisma migrations:

```bash
# Deploy pending database migrations safely
npx prisma migrate deploy
```

### 2.2 Seeding Production Reference Data
To initialize standard administrative accounts, departments, and services:

```bash
# Execute production seed script
npx prisma db seed
```

---

## 3. Production Deployment Steps

### Option A: Standalone Docker Container (Recommended)

#### 1. Dockerfile
```dockerfile
FROM node:20-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN npm run build

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

CMD ["node", "server.js"]
```

#### 2. Run with Docker Compose
```yaml
version: "3.8"
services:
  hms-app:
    image: hms-app:latest
    restart: always
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=postgresql://hms_user:SecretPassword@postgres:5432/hms_prod?sslmode=disable
      - AUTH_SECRET=your-64-character-cryptographically-secure-random-secret-key-here
      - NODE_ENV=production
    depends_on:
      - postgres

  postgres:
    image: postgres:16-alpine
    restart: always
    environment:
      POSTGRES_DB: hms_prod
      POSTGRES_USER: hms_user
      POSTGRES_PASSWORD: SecretPassword
    volumes:
      - pgdata:/var/lib/postgresql/data
    ports:
      - "5432:5432"

volumes:
  pgdata:
```

### Option B: Node.js Bare Metal / PM2 Deployment

```bash
# 1. Clone repository
git clone https://github.com/your-org/hms.git /var/www/hms
cd /var/www/hms

# 2. Install dependencies
npm ci --production=false

# 3. Generate Prisma client & run migrations
npx prisma generate
npx prisma migrate deploy

# 4. Build Next.js production bundle
npm run build

# 5. Start cluster with PM2
pm2 start npm --name "hms-production" -- run start -- -p 3000 -H 0.0.0.0
pm2 save
pm2 startup
```

---

## 4. Backup & Disaster Recovery Strategy

### 4.1 Daily Automated PostgreSQL Backups
Run this script via daily cron (`0 2 * * *`):

```bash
#!/bin/bash
BACKUP_DIR="/var/backups/hms"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/hms_backup_${TIMESTAMP}.sql.gz"

mkdir -p ${BACKUP_DIR}

# Dump and compress database
pg_dump -h prod-db.example.com -U hms_admin hms_prod | gzip > ${BACKUP_FILE}

# Encrypt backup with GPG
gpg --symmetric --batch --passphrase-file /etc/hms/backup_key.txt ${BACKUP_FILE}
rm ${BACKUP_FILE}

# Upload to S3 Glacier for offsite retention
aws s3 cp ${BACKUP_FILE}.gpg s3://hms-backups-archive/daily/

# Keep local backups for 14 days
find ${BACKUP_DIR} -name "*.gpg" -mtime +14 -delete
```

### 4.2 Point-in-Time Recovery (PITR)
- Enable PostgreSQL WAL Archiving with `archive_mode = on` and `archive_command = 'test ! -f /mnt/wal_archive/%f && cp %p /mnt/wal_archive/%f'`.
- Retain continuous WAL archives for 30 days.

---

## 5. Security & Production Configuration Checklist

- [x] **HTTPS / TLS 1.3**: Terminate TLS at load balancer / Nginx reverse proxy with valid certificates.
- [x] **Content-Security-Policy (CSP)**: Configured in [`next.config.ts`](file:///c:/Users/pc/Downloads/HMS/next.config.ts).
- [x] **SameSite & HttpOnly Session Cookies**: Session tokens cannot be accessed via JavaScript.
- [x] **Sliding Window Rate Limiting**: Max 10 login attempts per IP per 15 minutes.
- [x] **Multi-Tenant Isolation**: Verified by automated test suites. Zero data leakage across hospital boundaries.
- [x] **Audit Trails**: All clinical, financial, and authentication operations write immutable audit logs.
- [x] **Input Sanitization**: HTML and script tags stripped on all free-text fields.

---

## 6. Known Limitations & Future Roadmap

1. **In-Memory Rate Limiter**: The built-in rate limiter uses an in-process sliding-window Map suitable for single-instance or sticky-session deployments. For horizontally scaled multi-pod Kubernetes clusters, back the rate limiter with a Redis cluster.
2. **Real-Time WebSockets**: Notifications currently poll using short intervals with counter queries. Future releases can implement WebSockets / Server-Sent Events (SSE) via a Redis pub/sub layer.
3. **PACS / DICOM Image Viewer**: Radiology orders support structured study types and metadata; direct DICOM binary image viewing can be added in a future PACS integration phase.
