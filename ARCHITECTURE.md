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
        +-- Auth / sessions / account management / registration requests
        +-- Departments / personnel / custom permission grants
        +-- Programs / run sheets / approval workflow
        +-- Church registry contact book / PDF and Excel reports
        +-- Bridge device and command coordination
        +-- Audit, activity logs, and program events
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
    logs/                administrator activity log viewer
    programs/            program list and editor
    registry/            church registry contact book and report downloads
    reports/             administrator PDF/Excel report centre
    users/               account management and registration approvals
  register/              public account registration request page
  api/
    auth/                login, logout, password change
    bridge/              device authentication, commands, acknowledgements
    departments/         profiles, personnel, hierarchy, grants, delete
    programs/            drafts, items, transitions
    register/            public registration request intake
    registration-requests/ administrator approval/rejection
    registry/            registry contact read/create/update/delete
    reports/             PDF and Excel exports for departments, programs, users, registry
    users/               account administration and deletion
components/              reusable UI and client editors
lib/
  api.ts                 API errors, CSRF origin checks, role gates
  audit.ts               transactional audit writer
  auth.ts                sessions and server page authorization
  bridge.ts              device-token authentication
  db.ts                  pooled PostgreSQL client
  download.ts            attachment response helper
  excel.ts               ExcelJS workbook builder
  pdf.ts                 pdf-lib report renderer
  permissions.ts         pure role/department capability rules and custom grant resolution
  program-visibility.ts  shared list/detail visibility filter
  programs.ts            relation includes and server-side guards
  rate-limit.ts          login throttling and registration rate limiting
  registration.ts        registration request include/view helpers
  registry-analysis.ts   registry period ranges, analysis, and report document builder
  reports.ts             department, program, and user report builders
  user-accounts.ts       account membership query and department assertions
  user-departments.ts    department role labels and permission persistence helpers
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
- Failed logins are throttled per IP and account in PostgreSQL for 15 minutes after 12 failures. Successful logins write a `USER_LOGIN` audit entry.
- Public registration at `/api/register` is rate-limited per client IP, rejects existing accounts and duplicate pending requests, and stores the chosen password only as a bcrypt hash on the pending `RegistrationRequest`. While a request is pending or rejected, signing in with that email and password returns a specific `403 REGISTRATION_PENDING` or `403 REGISTRATION_REJECTED` message. Approval creates the account with the stored hash and `mustChangePassword=false`; rejection leaves no account.
- Cookie-authenticated mutations require a trusted `Origin`. Bridge requests instead use device bearer tokens and are exempt from browser-origin checks.
- A user cannot demote/deactivate/delete their own administrator account, and the last active administrator cannot be removed or deactivated. Deleting an account also requires reassigning its authored programs, program events, and bridge devices to the acting administrator; `AuditLog.actorId` becomes null (`onDelete: SetNull`) so history is preserved.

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
| Download full reports / view activity logs | Yes | No | No |
| View registry contacts and registry reports | Yes | Yes | Yes |
| Add/edit/delete registry contacts | Yes | No | No |

Explicit grants are `VIEW_DEPARTMENT`, `MANAGE_DEPARTMENT`, `ASSIGN_PERSONNEL`, `EDIT_PROGRAM`, `APPROVE_PROGRAM`, and `PUBLISH_PROGRAM`. `VIEW_DEPARTMENT` is mandatory for every membership and is always resolved in. Grants are **fully authoritative**: `buildAccess` no longer infers edit capability from the leader/co-leader role. An administrator can, from either the Accounts page or a department's personnel editor, remove privileges from a leader or grant any subset to a member; role defaults are only applied when a membership is created or its role changes without an explicit list. Explicit grants are de-duplicated and stored in `DepartmentMemberPermission`. Church-wide programs without a department are administrator-only for creation and workflow decisions.

Published and archived programs are visible to authenticated users. Drafts and pending programs are limited to administrators, the creator, and users with visibility into the owning department.

Deletion rules: department `DELETE` permanently removes the department (timeline and memberships cascade, programs keep their history with `departmentId=null`); `DELETE ?archive=1` preserves the old archive-only behaviour. Program `DELETE` lets administrators remove any status while leaders remain limited to editable drafts. Only church administrators can delete departments, programs owned by others, or accounts.

## 6. Department leadership

A department owns a weekly meeting timetable: one or more `DepartmentMeeting` rows, each with a weekday, start time, optional end time, optional session label, and optional location. The department page shows a brief read-only profile (location, meeting count, people/leader count, colour, description, vision, timetable, leadership) so members can read it without opening the editor; managers click **Edit** to open a modal containing the profile fields and timetable editor. The timetable is also shown on the department directory and dashboard.

A department membership connects one active account to one department. It has:

- `LEADER`, `CO_LEADER`, or `MEMBER` department role.
- An optional position/title and display order.
- An optional `reportsToId` leadership edge within the same department.
- A set of department-specific permission grants.

A person can be placed in their department(s) while their account is created or edited on the Accounts page. Each selected department carries a `MEMBER`, `CO_LEADER`, or `LEADER` department role and a customizable permission checkbox list with a "Reset to role defaults" action. New memberships receive the role's default permission grants, role changes without an explicit list reload the new role's defaults, and an explicit list is persisted verbatim (plus mandatory `VIEW_DEPARTMENT`). Removing the membership removes access to that department. Holding a co-leader or leader department role always keeps the account at least at the `DEPARTMENT_LEADER` role. The accounts table lists each person's departments and department roles.

The department personnel editor applies the same custom permission model per member with a Reset-to-defaults action. The update API rejects self-reporting and cycles in the reporting graph.

## 7. Registry, reports, and activity logs

The **church registry contact book** (`RegistryContact`) stores name, contact, place of residence, church, gender (`MALE`, `FEMALE`, `OTHER`), and optional notes, with the creator and timestamps. All signed-in users with a completed password change can view/search/filter contacts and download registry reports; only church administrators can add, edit, or delete contacts. Registry report downloads (`/api/reports/registry`) support weekly, monthly, quarterly, annual, and all-time periods with an optional report date (`YYYY-MM-DD`, UTC). `lib/registry-analysis.ts` computes calendar period ranges, previous-period comparison, growth, gender split, church/residence groupings, and interval timelines (daily for weekly, weekly for monthly, monthly for quarterly/annual, yearly for all-time). PDFs include a summary, written analysis, activity timeline, gender analysis, church/residence tables, and the full contact list; Excel workbooks contain separate Summary, Period analysis, Gender analysis, By church, By residence, and Contacts sheets.

The **reports centre** (`/reports`, administrator-only) downloads PDF and Excel reports for departments, programs, and accounts:

- `GET /api/reports/departments?format=pdf|xlsx` — administrator-only without filters; when `departmentId` is supplied, an administrator or a manager with `MANAGE_DEPARTMENT` for that department may download that department's report.
- `GET /api/reports/programs?format=pdf|xlsx` — administrator-only, optional `departmentId` filter.
- `GET /api/reports/users?format=pdf|xlsx` — administrator-only, includes each account's custom department grants.
- `GET /api/reports/registry?format=pdf|xlsx&period=...&date=...` — any user passing `apiAccess`.

PDFs are rendered server-side with `pdf-lib` using standard Helvetica fonts (Unicode characters outside WinAnsi are transliterated or replaced safely); Excel workbooks are produced with `exceljs` (listed in `serverExternalPackages`). Department pages also expose PDF/Excel download buttons for their managers.

The **Activity Logs** page (`/logs`, administrator-only) reads `AuditLog` with search across action, entity type/id, and actor name/email, entity-type filtering, and paginated results (25 per page). Audit entries are written transactionally wherever state changes; system login events are recorded on successful sign-in.

## 8. Program domain and concurrency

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
- Audit records cover account, department, program, registry, registration, login, and bridge administration.
- Administrators may permanently delete a program of any status; department leaders may delete only editable drafts (and only for departments where they hold `EDIT_PROGRAM`).

## 9. FreeShow protocol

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

## 10. Data and audit retention

Core records include users, sessions, departments, meetings, memberships, custom grant rows, programs, items, events, audit logs, bridge devices, commands, rate limits, registry contacts, and registration requests. Deleting a department permanently removes its timetable and memberships while keeping its programs (detached as church-wide); archiving hides it instead. Deleting an account reassigns authored history to the acting administrator, and audit logs retain entries with a null actor so removals remain traceable. Registration requests remain as reviewed records after approval or rejection.

Production policy should define retention for expired sessions, old audit events, completed bridge commands, reviewed registration requests, and database backups. DMS does not automatically purge these records.

## 11. Deployment and growth

Use one Next.js deployment and one PostgreSQL database per church for Version 1. Run migrations as a release step, seed only on a new installation, and keep `APP_URL` aligned with the exact HTTPS origin.

Likely future extraction points are notification delivery, media processing, and bridge-command workers. Keep the shared domain rules and database transactions until a measured scaling or isolation requirement justifies separate services.
