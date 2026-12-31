# DMS Version 1 Architecture

## 1. Architectural decision

DMS is a **modular monolithic Next.js application** backed by PostgreSQL. The browser, server-side rendering, authorization, APIs, and business rules ship as one deployable unit. This reduces operational complexity while preserving clear module boundaries for future extraction.

```text
Responsive web / PWA
        |
        | HTTPS + secure session cookie
        v
Next.js App Router (UI + server route handlers)
        |
        +-- Auth / sessions / account management
        +-- Departments / personnel / permission grants
        +-- Programs / run sheets / approval workflow
        +-- Bridge device and command coordination
        +-- Audit and program events
        |
        | Prisma Client + PostgreSQL driver adapter
        v
PostgreSQL

Windows FreeShow computer
  DMS Bridge (Node.js, outbound polling)
        |
        +-- Bearer device token --> DMS bridge API
        `----> FreeShow local REST API at 127.0.0.1:5506
```

The Windows bridge is intentionally separate. The cloud never initiates a connection to the church network.

## 2. Technology

- **Runtime:** Node.js 22 LTS recommended; minimum 20.19.
- **Application:** Next.js 16 App Router, React 19, TypeScript.
- **Data:** PostgreSQL, Prisma 7, `@prisma/adapter-pg`.
- **Validation:** Zod on every API request body.
- **UI:** responsive server-rendered dashboard, client editors, `@dnd-kit`.
- **PWA:** web manifest and a conservative static-asset service worker.

## 3. Source boundaries

```text
app/
  (app)/                 authenticated UI route group
    account/             password and security
    dashboard/           operational overview
    departments/         directory and department profile
    freeshow/            bridge devices and sync commands
    programs/            program list and editor
    users/               administrator account management
  api/
    auth/                login, logout, password change
    bridge/              device authentication, commands, acknowledgements
    departments/         profiles, personnel, hierarchy, grants
    programs/            drafts, items, transitions
    users/               account administration
components/              reusable UI and client editors
lib/
  api.ts                 API errors, CSRF origin checks, role gates
  audit.ts               transactional audit writer
  auth.ts                sessions and server page authorization
  bridge.ts              device-token authentication
  db.ts                  pooled PostgreSQL client
  permissions.ts         pure role/department capability rules
  program-visibility.ts  shared list/detail visibility filter
  programs.ts            relation includes and server-side guards
  validation.ts          request schemas
  workflow.ts            allowed program state transitions
prisma/                  schema, migrations, idempotent seed
bridge-windows/          dependency-free Windows bridge and tests
generated/prisma/        generated client; ignored by Git and generated at build
proxy.ts                 early unauthenticated-request redirect
```

Route handlers and server pages must both enforce access. The proxy is only a navigation convenience, not the authorization boundary.

## 4. Identity and session security

- Passwords use bcrypt with cost 12 and are never selected into UI DTOs.
- Login creates a cryptographically random 256-bit session token. Only its SHA-256 hash is stored.
- The cookie is `HttpOnly`, `SameSite=Lax`, host-only, and `Secure` in production.
- Sessions expire after seven days. Password resets and account deactivation delete all user sessions.
- Newly created accounts start with the default temporary password `password`, stored only as a bcrypt hash, with `mustChangePassword` set. The person signs in with that password and must choose their own password (at least 10 characters, different from the current one) before any other authenticated API request is allowed. The login screen directs them to `/account/password`.
- Administrator-triggered password resets generate a random one-time password with `crypto.randomInt`, return it once, and again require a password change at the next sign-in.
- Failed logins are throttled per IP and account in PostgreSQL for 15 minutes after 12 failures.
- Cookie-authenticated mutations require a trusted `Origin`. Bridge requests instead use device bearer tokens and are exempt from browser-origin checks.
- A user cannot demote/deactivate their own administrator account; the last active administrator cannot be removed.

Production must use HTTPS. Login rate limiting depends on a trusted reverse proxy when `X-Forwarded-For` is used.

## 5. Authorization model

Authorization is role-based **and** department-scoped. Hiding a control is only a UI convenience; the same rule is enforced in the API.

| Capability | Church administrator | Department leader/co-leader default | Member default |
|---|---|---|---|
| Manage church accounts | Yes | No | No |
| Create departments | Yes | No | No |
| Manage assigned department profile | All | Granted department | No |
| Assign personnel | All | Granted department | No |
| Create/edit program drafts | All | Granted department | No |
| Approve/reject/return | All | Granted department | No |
| Publish approved programs | All | Only with explicit `PUBLISH_PROGRAM` | Only with explicit grant |
| Register/revoke bridge devices | Yes | No | No |

Explicit grants are `VIEW_DEPARTMENT`, `MANAGE_DEPARTMENT`, `ASSIGN_PERSONNEL`, `EDIT_PROGRAM`, `APPROVE_PROGRAM`, and `PUBLISH_PROGRAM`. A leader's defaults do **not** include publishing. Church-wide programs without a department are administrator-only for creation and workflow decisions.

Published and archived programs are visible to authenticated users. Drafts and pending programs are limited to administrators, the creator, and users with visibility into the owning department.

## 6. Department leadership

A department owns a weekly meeting timetable: one or more `DepartmentMeeting` rows, each with a weekday, start time, optional end time, optional session label, and optional location. The timetable is edited inline on the department profile and shown on the department directory, profile sidebar, and dashboard.

A department membership connects one active account to one department. It has:

- `LEADER`, `CO_LEADER`, or `MEMBER` department role.
- An optional position/title and display order.
- An optional `reportsToId` leadership edge within the same department.
- A set of department-specific permission grants.

A person can be placed in their department(s) while their account is created or edited on the Accounts page. Each selected department carries a `MEMBER`, `CO_LEADER`, or `LEADER` department role; new memberships and role changes receive the role's default permission grants, and removing the membership removes access to that department. Holding a co-leader or leader department role always keeps the account at least at the `DEPARTMENT_LEADER` role. The accounts table lists each person's departments and department roles.

The update API rejects self-reporting and cycles in the reporting graph.

## 7. Program domain and concurrency

A program belongs to an optional department and contains an ordered list of typed items. Items support title, content, team notes, assignee, duration, and an optional existing FreeShow show ID.

```text
DRAFT --submit--> PENDING_APPROVAL --approve--> APPROVED --publish--> PUBLISHED --archive--> ARCHIVED
  ^                     |                            |
  |                     `--reject with note----------'
  `---------------------------return to draft---------'
```

- Empty drafts cannot be submitted.
- Only drafts can be edited. Approved/published content is not silently changed.
- Publishing queues a sync command for every active bridge device.
- Archiving queues an archive command.
- Every mutation checks an integer `version`. A stale client receives `409 VERSION_CONFLICT` instead of overwriting newer work.
- Program events retain who performed each transition and any review note.
- Audit records cover account, department, program, and bridge administration.

## 8. FreeShow protocol

DMS stores a snapshot in each command:

```text
programId, projectId, title, serviceDate, startTime, location, items[]
```

The bridge polls `/api/bridge/commands` with a device token. Commands are claimed as `DELIVERED`, processed sequentially, and acknowledged as `COMPLETED` or `FAILED`. Undelivered or unacknowledged commands can be retried; ten attempts are allowed.

For `SYNC_PROGRAM`, the bridge:

1. Calls FreeShow `create_project` with deterministic ID `dms-<programId>`.
2. Uses an item's existing show ID when supplied.
3. Otherwise calls `create_show` for text content and reads the returned show ID.
4. Calls `add_to_project` in DMS item order.

For `ARCHIVE_PROGRAM`, it calls `delete_project`. The bridge does not start shows or change live output.

Delivery is at least once. Network failure after FreeShow changes but before acknowledgement can require manual inspection before retrying. Deterministic project IDs and local operational logs reduce ambiguity; a future production enhancement can add a durable bridge journal for exactly-once recovery.

## 9. Data and audit retention

Core records include users, sessions, departments, memberships, grants, programs, items, events, audit logs, bridge devices, commands, and rate limits. Program deletion is restricted to editable drafts; published history is archived instead.

Production policy should define retention for expired sessions, old audit events, completed bridge commands, and database backups. DMS does not automatically purge these records.

## 10. Deployment and growth

Use one Next.js deployment and one PostgreSQL database per church for Version 1. Run migrations as a release step, seed only on a new installation, and keep `APP_URL` aligned with the exact HTTPS origin.

Likely future extraction points are notification delivery, media processing, and bridge-command workers. Keep the shared domain rules and database transactions until a measured scaling or isolation requirement justifies separate services.
