# DMS Version 1

**DMS — Church Management System** is a responsive Next.js application for church organisational structure, personnel assignments, service planning, approvals, and Windows FreeShow integration. It is a **single-church, modular monolithic** application. Finance is intentionally excluded.

## What is implemented

- Secure individual accounts with bcrypt password hashing and revocable database sessions.
- Church administrator, department leader, and member roles.
- Department profiles, weekly meeting timetables (one or more meeting times per department), leader/co-leader reporting lines, and department-specific grants.
- Account creation and editing with department membership: place a person in one or more departments and set their department role (member, co-leader, or leader) from the Accounts page. The accounts table shows each person's departments.
- Drag-and-drop program run sheets with item editing and optimistic version checks.
- Draft → pending approval → approved → published workflow, with rejection and return-to-draft notes.
- Approval history, program events, and administrative audit logs.
- New accounts start with the default temporary password `password` and must choose their own password at first sign-in before using DMS. Administrators can also reset passwords, deactivate accounts, and revoke sessions.
- Windows FreeShow device registration, hashed device tokens, outbound polling, retries, acknowledgements, and revocation.
- Responsive dashboard and PWA manifest/service worker.
- PostgreSQL migrations, seed script, Docker Compose deployment, and unit/integration tests.

**Version 1 scope:** one church per deployment. There is no tenant selector, public member portal, email delivery service, finance module, or live presentation-control interface.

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

The test suite covers role boundaries, workflow transitions, bridge command construction, FreeShow project creation, item ordering, and archive deletion. A real FreeShow Windows computer is still required for final device-version and presentation-workflow validation.

## FreeShow bridge

See **[bridge-windows/README.md](bridge-windows/README.md)** for Windows setup, FreeShow Connections settings, token configuration, and Task Scheduler operation. The bridge uses outbound polling and does not require inbound access to the church network.

## Cloud deployment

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
- Deactivate a user and revoke their sessions when access changes. Newly created accounts begin with the default temporary password `password` and must replace it at first sign-in. Administrator-triggered password resets generate a random one-time password that is displayed only once.
- Monitor failed bridge commands in **FreeShow → Recent sync commands**. Failed commands retry with backoff for up to ten delivery attempts.
- Put DMS behind TLS and a trusted proxy. Same-origin checks supplement, but do not replace, session and role authorization.
- Review `ARCHITECTURE.md` before adding modules or changing permissions.

## Current delivery boundary

This repository has been compiled, migrated, seeded, and smoke-tested against PostgreSQL. It has **not** been deployed to your cloud server, and the bridge has not been validated on your physical Windows/FreeShow installation. Those are deployment tasks, not hidden completed work.
