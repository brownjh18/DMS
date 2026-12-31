# DMS Version 1

**DMS — Church Management System** is a responsive Next.js application for church organisational structure, personnel assignments, service planning, approvals, and Windows FreeShow integration. It is a **single-church, modular monolithic** application. Finance is intentionally excluded.

## What is implemented

- Secure individual accounts with bcrypt password hashing and revocable database sessions.
- Church administrator, department leader, and member roles.
- Department profiles: a brief read-only profile page for selected departments with a separate edit modal, weekly meeting timetables (one or more meeting times per department), leader/co-leader reporting lines, and fully customizable department-specific permissions.
- Account creation and editing with department membership: place a person in one or more departments and set their department role (member, co-leader, or leader) from the Accounts page. Administrators can freely customize which privileges each leader, co-leader, or member receives in each department, and the accounts table shows each person's departments and grants.
- Deletion controls: administrators can permanently delete departments (their programs are kept as church-wide), delete programs (administrators any status, leaders editable drafts), and delete accounts (history is reassigned safely to the acting administrator), with self-delete and last-admin guards.
- Drag-and-drop program run sheets with item editing and optimistic version checks.
- Draft → pending approval → approved → published workflow, with rejection and return-to-draft notes.
- Approval history, program events, and a searchable administrative Activity Logs page covering logins, accounts, departments, programs, registry changes, registrations, and bridge devices.
- Downloadable PDF reports with analysis and Excel (`.xlsx`) workbooks for departments, programs, and accounts, plus a church registry contact book (name, contact, place of residence, church, gender) with weekly, monthly, quarterly, annual, and all-time PDF analysis reports and Excel exports.
- Public account registration requests at `/register`: visitors send a request that stays pending until a church administrator verifies and approves (creating the account) or rejects it.
- New accounts start with the default temporary password `password` and must choose their own password at first sign-in before using DMS. Administrators can also reset passwords, deactivate accounts, revoke sessions, and delete accounts. Password fields on sign-in, registration, and change-password forms include show/hide eye buttons.
- Windows FreeShow device registration, hashed device tokens, outbound polling, retries, acknowledgements, and revocation.
- Responsive dashboard and PWA manifest/service worker.
- PostgreSQL migrations, seed script, Docker Compose deployment, and unit/integration tests.

**Version 1 scope:** one church per deployment. There is no tenant selector, email delivery service, finance module, or live presentation-control interface. Public registration only submits a request for administrator verification; no account exists until it is approved.

## Requirements

- **Node.js 22 LTS recommended** (minimum supported: Node.js 20.19).
- PostgreSQL 17 or newer.
- FreeShow on the Windows presentation computer for bridge use.

## Run on Windows

1. Install Node.js and PostgreSQL, then extract this project.
2. Open the project folder in VS Code and open its terminal.
3. Install dependencies:

   ```powershell
   npm install
   ```

4. Copy `.env.example` to `.env` and configure PostgreSQL and the initial administrator:

   ```powershell
   Copy-Item .env.example .env
   notepad .env
   ```

5. Generate the client, create the database schema, and seed the administrator:

   ```powershell
   npx prisma generate
   npx prisma migrate dev --name init
   npm run db:seed
   ```

6. Start the application:

   ```powershell
   npm run dev
   ```

7. Open **http://localhost:3000**. Sign in with `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`. The seeded administrator must choose a new password at first sign-in.

For subsequent starts, only `npm run dev` is normally required.

## Environment variables

| Variable | Required | Purpose |
|---|---:|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string used by the driver adapter and Prisma CLI. |
| `APP_URL` | Production | Exact public application origin, used for same-origin mutation checks. |
| `TRUSTED_ORIGINS` | Optional | Comma-separated additional trusted HTTPS origins for reverse-proxy setups. |
| `SEED_ADMIN_EMAIL` | Seed | Initial administrator email. |
| `SEED_ADMIN_PASSWORD` | Seed | Initial password; at least 10 characters. |
| `SEED_ADMIN_NAME` | Seed | Initial administrator display name. |

Use a managed PostgreSQL database with TLS in production, for example `?sslmode=require`. Do not commit `.env`, database dumps, bridge tokens, or temporary passwords.

## Verification

```powershell
npm run lint
npm run typecheck
npm test
npm run bridge:test
npm run build
```

The test suite covers role boundaries, custom department permission resolution, registry period analysis, report builders, validation schemas, PDF/Excel export generation, workflow transitions, bridge command construction, FreeShow project creation, item ordering, and archive deletion. A real FreeShow Windows computer is still required for final device-version and presentation-workflow validation.

## FreeShow bridge

See **[bridge-windows/README.md](bridge-windows/README.md)** for Windows setup, FreeShow Connections settings, token configuration, and Task Scheduler operation. The bridge uses outbound polling and does not require inbound access to the church network.

## Cloud deployment

### Vercel

1. Create a managed PostgreSQL database (Neon, Supabase, or Vercel Marketplace Postgres) and use its pooled, TLS-enabled connection string as `DATABASE_URL` (for example with `?sslmode=require`).
2. Import the GitHub repository into Vercel, or link and deploy from the CLI with `npx vercel link` and `npx vercel --prod`.
3. Set the Vercel environment variables:
   - `DATABASE_URL` — hosted PostgreSQL connection string (Production, and Preview if preview deployments need a database).
   - `APP_URL` — exact production origin, e.g. `https://dms.your-church.org` or `https://<project>.vercel.app`.
   - `TRUSTED_ORIGINS` — optional comma-separated extra origins.
4. Vercel automatically runs `npm run vercel-build`, which generates Prisma Client, applies pending migrations with `prisma migrate deploy`, and builds Next.js. `output: "standalone"` is skipped on Vercel because Vercel packages the Next.js server itself.
5. Seed the initial administrator once against the hosted database from your machine:

   ```powershell
   $env:DATABASE_URL='postgresql://...'
   $env:SEED_ADMIN_EMAIL='admin@your-church.org'
   $env:SEED_ADMIN_PASSWORD='a-long-unique-initial-password'
   npm run db:seed
   ```

Vercel preview and deployment domains (`VERCEL_URL`, `VERCEL_BRANCH_URL`, `VERCEL_PROJECT_PRODUCTION_URL`, and the request's forwarded host) are automatically accepted for same-origin mutation checks, so preview deployments work without changing `APP_URL`. The Windows FreeShow bridge works unchanged against the HTTPS Vercel URL.

### Docker Compose

The included Compose file runs PostgreSQL, applies migrations, seeds the administrator once, and starts DMS:

```bash
export SEED_ADMIN_EMAIL='admin@your-church.org'
export SEED_ADMIN_PASSWORD='a-long-unique-initial-password'
export APP_URL='https://dms.your-church.org'
docker compose up --build -d
```

For a real deployment, replace the Compose database password, keep PostgreSQL private, terminate HTTPS at a trusted reverse proxy, and configure `TRUSTED_ORIGINS` only if the public origin differs from `APP_URL`. The included Compose setup is suitable for a small self-hosted installation; a managed PostgreSQL service and container platform are recommended for easier backup and recovery.

### Application-only deployment

`npm run build` produces Next.js standalone output. Deploy `.next/standalone`, `.next/static`, and `public`, then run `node server.js`. Generate Prisma Client and apply migrations during the release process. The production runtime needs the generated client and `@prisma/adapter-pg`; do not delete either during packaging.

## Operations and recovery

- Apply migrations with `npm run db:deploy`; never run `prisma migrate reset` against production.
- Take and periodically test encrypted PostgreSQL backups. Bridge tokens are hashes and cannot be recovered; revoke and re-register a device if its token is lost.
- Deactivate or delete a user and revoke their sessions when access changes. Newly created accounts begin with the default temporary password `password` and must replace it at first sign-in. Administrator-triggered password resets generate a random one-time password that is displayed only once. Deleting an account reassigns its created programs, program events, and bridge devices to the acting administrator and keeps audit history with a null actor.
- Registration requests are verified from **Accounts → Registration requests**. Approving creates the account with the applicant's chosen password; rejecting prevents sign-in with a clear message.
- Department deletion is permanent and keeps programs as church-wide; archiving remains available for hiding a department while retaining its memberships and timetable.
- Activity Logs (**/logs**) are administrator-only. Registry contacts are visible to all signed-in users with a completed password change, while only administrators can add, edit, or delete contacts.
- Monitor failed bridge commands in **FreeShow → Recent sync commands**. Failed commands retry with backoff for up to ten delivery attempts.
- Put DMS behind TLS and a trusted proxy. Same-origin checks supplement, but do not replace, session and role authorization.
- Review `ARCHITECTURE.md` before adding modules or changing permissions.

## Current delivery boundary

This repository has been compiled, migrated, seeded, and smoke-tested against PostgreSQL. It has **not** been deployed to your cloud server, and the bridge has not been validated on your physical Windows/FreeShow installation. Those are deployment tasks, not hidden completed work.
