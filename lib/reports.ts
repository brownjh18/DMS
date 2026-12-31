import type { ExportSheet } from "@/lib/excel";
import type { PdfBlock, PdfColumn } from "@/lib/pdf";

export type ReportDocument = {
  title: string;
  subtitle: string;
  filenameBase: string;
  blocks: PdfBlock[];
  sheets: ExportSheet[];
};

export type DepartmentReportRow = {
  id: string;
  name: string;
  description: string | null;
  vision: string | null;
  location: string | null;
  color: string;
  isActive: boolean;
  createdAt: string;
  meetings: { day: string; startTime: string; endTime: string | null; label: string | null; location: string | null }[];
  memberCount: number;
  leaderCount: number;
  programCount: number;
  publishedPrograms: number;
};

export type ProgramReportRow = {
  id: string;
  title: string;
  department: string | null;
  status: "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "PUBLISHED" | "ARCHIVED";
  serviceDate: string;
  startTime: string;
  location: string | null;
  createdBy: string;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
};

export type UserReportRow = {
  id: string;
  name: string;
  email: string;
  role: "CHURCH_ADMIN" | "DEPARTMENT_LEADER" | "MEMBER";
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  departments: { name: string; role: "LEADER" | "CO_LEADER" | "MEMBER"; isActive: boolean; permissions: string[] }[];
};

const GENDER_LABELS: Record<string, string> = { MALE: "Male", FEMALE: "Female", OTHER: "Other" };
export const PROGRAM_STATUS_LABELS: Record<ProgramReportRow["status"], string> = {
  DRAFT: "Draft",
  PENDING_APPROVAL: "Pending approval",
  APPROVED: "Approved",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
};
const ACCOUNT_ROLE_LABELS: Record<string, string> = {
  CHURCH_ADMIN: "Church administrator",
  DEPARTMENT_LEADER: "Department leader",
  MEMBER: "Member",
};
const DEPARTMENT_ROLE_LABELS: Record<string, string> = { LEADER: "Leader", CO_LEADER: "Co-leader", MEMBER: "Member" };

function dateOnly(value: string | Date | null | undefined) {
  if (!value) return "-";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "-";
  return date.toISOString().slice(0, 10);
}

function dateTime(value: string | Date | null | undefined) {
  if (!value) return "-";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "-";
  return `${date.toISOString().slice(0, 10)} ${date.toISOString().slice(11, 16)} UTC`;
}

function percent(part: number, total: number) {
  if (!total) return "0%";
  return `${Math.round((part / total) * 1000) / 10}%`;
}

function permissionLabel(permission: string) {
  return permission.replaceAll("_", " ").toLowerCase().replace(/^./, (char) => char.toUpperCase());
}

function meetingsLabel(meetings: DepartmentReportRow["meetings"]) {
  if (!meetings.length) return "Not scheduled";
  return meetings.map((meeting) => `${meeting.day.slice(0, 3)} ${meeting.startTime}${meeting.endTime ? `-${meeting.endTime}` : ""}`).join("; ");
}

function tableColumns(columns: (PdfColumn & { width: number })[]): PdfColumn[] {
  return columns;
}

export function buildDepartmentsReport(rows: DepartmentReportRow[]): ReportDocument {
  const total = rows.length;
  const active = rows.filter((row) => row.isActive).length;
  const archived = total - active;
  const people = rows.reduce((sum, row) => sum + row.memberCount, 0);
  const leaders = rows.reduce((sum, row) => sum + row.leaderCount, 0);
  const meetings = rows.reduce((sum, row) => sum + row.meetings.length, 0);
  const programs = rows.reduce((sum, row) => sum + row.programCount, 0);
  const published = rows.reduce((sum, row) => sum + row.publishedPrograms, 0);
  const busiest = [...rows].sort((a, b) => b.memberCount - a.memberCount)[0];
  const withoutLeaders = rows.filter((row) => row.isActive && row.leaderCount === 0);
  const noMeetings = rows.filter((row) => row.isActive && row.meetings.length === 0);
  const average = total ? (people / total).toFixed(1) : "0";

  const analysis = [
    `There are ${total} department${total === 1 ? "" : "s"} on record: ${active} active and ${archived} archived (${percent(active, total)} active).`,
    `${people} people are assigned across departments (average ${average} per department), including ${leaders} leaders and co-leaders.`,
    busiest && busiest.memberCount > 0 ? `The largest team is ${busiest.name} with ${busiest.memberCount} member${busiest.memberCount === 1 ? "" : "s"}.` : "No department has assigned personnel yet.",
    `${meetings} weekly meeting time${meetings === 1 ? "" : "s"} are scheduled across all departments; ${noMeetings.length} active department${noMeetings.length === 1 ? " has" : "s have"} no timetable yet.`,
    `${programs} program${programs === 1 ? "" : "s"} belong to departments, of which ${published} (${percent(published, programs)}) are published.`,
    withoutLeaders.length ? `${withoutLeaders.length} active department${withoutLeaders.length === 1 ? " has" : "s have"} no leader or co-leader: ${withoutLeaders.map((row) => row.name).join(", ")}.` : "Every active department has at least one leader or co-leader.",
  ].join("\n\n");

  const blocks: PdfBlock[] = [
    { type: "keyValues", items: [
      { label: "Departments", value: `${total} (${active} active)` },
      { label: "People assigned", value: String(people) },
      { label: "Leaders & co-leaders", value: String(leaders) },
      { label: "Programs", value: `${programs} (${published} published)` },
      { label: "Meeting times", value: String(meetings) },
      { label: "Average team size", value: average },
    ] },
    { type: "heading", text: "Analysis" },
    { type: "paragraph", text: analysis },
    { type: "heading", text: "Department overview" },
    { type: "table", columns: tableColumns([
      { header: "Department", width: 125 },
      { header: "Location", width: 80 },
      { header: "Meeting timetable", width: 140 },
      { header: "Members", width: 48, align: "right" },
      { header: "Leaders", width: 46, align: "right" },
      { header: "Programs", width: 50, align: "right" },
      { header: "Status", width: 50 },
    ]), rows: rows.map((row) => [
      row.name, row.location || "-", meetingsLabel(row.meetings), String(row.memberCount), String(row.leaderCount), String(row.programCount), row.isActive ? "Active" : "Archived",
    ]) },
    { type: "heading", text: "People and programs by department" },
    { type: "table", columns: tableColumns([
      { header: "Department", width: 190 },
      { header: "Members", width: 70, align: "right" },
      { header: "Share of people", width: 90, align: "right" },
      { header: "Programs", width: 70, align: "right" },
      { header: "Published", width: 70, align: "right" },
    ]), rows: rows.map((row) => [
      row.name, String(row.memberCount), percent(row.memberCount, people), String(row.programCount), String(row.publishedPrograms),
    ]) },
  ];

  const sheets: ExportSheet[] = [
    { name: "Summary", columns: [{ key: "metric", header: "Metric" }, { key: "value", header: "Value" }], rows: [
      { metric: "Report", value: "Departments report" },
      { metric: "Departments", value: total },
      { metric: "Active departments", value: active },
      { metric: "Archived departments", value: archived },
      { metric: "People assigned", value: people },
      { metric: "Leaders and co-leaders", value: leaders },
      { metric: "Meeting times", value: meetings },
      { metric: "Programs", value: programs },
      { metric: "Published programs", value: published },
      { metric: "Average team size", value: average },
    ] },
    { name: "Departments", columns: [
      { key: "name", header: "Department" }, { key: "status", header: "Status" }, { key: "location", header: "Location" },
      { key: "description", header: "Description", width: 36 }, { key: "vision", header: "Vision / purpose", width: 36 },
      { key: "meetings", header: "Meeting timetable", width: 32 }, { key: "members", header: "Members" },
      { key: "leaders", header: "Leaders" }, { key: "programs", header: "Programs" }, { key: "published", header: "Published programs" },
      { key: "created", header: "Created" },
    ], rows: rows.map((row) => ({
      name: row.name, status: row.isActive ? "Active" : "Archived", location: row.location || "", description: row.description || "",
      vision: row.vision || "", meetings: meetingsLabel(row.meetings), members: row.memberCount, leaders: row.leaderCount,
      programs: row.programCount, published: row.publishedPrograms, created: dateOnly(row.createdAt),
    })) },
    { name: "Meetings", columns: [
      { key: "department", header: "Department" }, { key: "day", header: "Day" }, { key: "start", header: "Start" },
      { key: "end", header: "End" }, { key: "label", header: "Label" }, { key: "location", header: "Location" },
    ], rows: rows.flatMap((row) => row.meetings.map((meeting) => ({
      department: row.name, day: meeting.day, start: meeting.startTime, end: meeting.endTime || "", label: meeting.label || "", location: meeting.location || "",
    }))) },
    { name: "Analysis", columns: [{ key: "metric", header: "Metric" }, { key: "value", header: "Value" }], rows: [
      { metric: "Active share", value: percent(active, total) },
      { metric: "Largest department", value: busiest && busiest.memberCount > 0 ? `${busiest.name} (${busiest.memberCount} members)` : "None" },
      { metric: "Departments without leadership", value: withoutLeaders.map((row) => row.name).join(", ") || "None" },
      { metric: "Active departments without timetable", value: noMeetings.map((row) => row.name).join(", ") || "None" },
    ] },
  ];

  return { title: "Departments report", subtitle: "Church structure, personnel, timetables, and program overview", filenameBase: "departments-report", blocks, sheets };
}

export function buildProgramsReport(rows: ProgramReportRow[], generatedAt: Date): ReportDocument {
  const total = rows.length;
  const byStatus = { DRAFT: 0, PENDING_APPROVAL: 0, APPROVED: 0, PUBLISHED: 0, ARCHIVED: 0 } satisfies Record<ProgramReportRow["status"], number>;
  for (const row of rows) byStatus[row.status] += 1;
  const items = rows.reduce((sum, row) => sum + row.itemCount, 0);
  const active = total - byStatus.ARCHIVED;
  const today = generatedAt.toISOString().slice(0, 10);
  const upcoming = rows.filter((row) => row.serviceDate >= today && row.status !== "ARCHIVED").length;
  const departments = new Map<string, { total: number; published: number; pending: number; draft: number; archived: number }>();
  for (const row of rows) {
    const key = row.department || "Church-wide";
    const entry = departments.get(key) ?? { total: 0, published: 0, pending: 0, draft: 0, archived: 0 };
    entry.total += 1;
    if (row.status === "PUBLISHED") entry.published += 1;
    if (row.status === "PENDING_APPROVAL") entry.pending += 1;
    if (row.status === "DRAFT") entry.draft += 1;
    if (row.status === "ARCHIVED") entry.archived += 1;
    departments.set(key, entry);
  }
  const departmentRows = [...departments.entries()].sort((a, b) => b[1].total - a[1].total);
  const topDepartment = departmentRows[0];

  const analysis = [
    `${total} program${total === 1 ? "" : "s"} are recorded: ${byStatus.PUBLISHED} published, ${byStatus.PENDING_APPROVAL} awaiting approval, ${byStatus.APPROVED} approved, ${byStatus.DRAFT} draft, and ${byStatus.ARCHIVED} archived.`,
    `${active} program${active === 1 ? " is" : "s are"} active in the workflow, with a ${percent(byStatus.PUBLISHED, total)} publication rate and ${percent(byStatus.PENDING_APPROVAL, total)} awaiting review.`,
    `${upcoming} active program${upcoming === 1 ? "" : "s"} have a service date on or after ${today}.`,
    topDepartment ? `The most active unit is ${topDepartment[0]} with ${topDepartment[1].total} program${topDepartment[1].total === 1 ? "" : "s"}.` : "No programs have been created yet.",
    `Run sheets contain ${items} item${items === 1 ? "" : "s"} in total (average ${total ? (items / total).toFixed(1) : "0"} per program).`,
  ].join("\n\n");

  const blocks: PdfBlock[] = [
    { type: "keyValues", items: [
      { label: "Total programs", value: String(total) },
      { label: "Published", value: `${byStatus.PUBLISHED} (${percent(byStatus.PUBLISHED, total)})` },
      { label: "Awaiting approval", value: String(byStatus.PENDING_APPROVAL) },
      { label: "Approved", value: String(byStatus.APPROVED) },
      { label: "Drafts", value: String(byStatus.DRAFT) },
      { label: "Archived", value: String(byStatus.ARCHIVED) },
    ] },
    { type: "heading", text: "Analysis" },
    { type: "paragraph", text: analysis },
    { type: "heading", text: "Workflow status breakdown" },
    { type: "table", columns: tableColumns([
      { header: "Status", width: 200 },
      { header: "Programs", width: 80, align: "right" },
      { header: "Share", width: 80, align: "right" },
    ]), rows: (Object.keys(byStatus) as ProgramReportRow["status"][]).map((status) => [PROGRAM_STATUS_LABELS[status], String(byStatus[status]), percent(byStatus[status], total)]) },
    { type: "heading", text: "Programs by department" },
    { type: "table", columns: tableColumns([
      { header: "Department", width: 180 },
      { header: "Total", width: 60, align: "right" },
      { header: "Published", width: 65, align: "right" },
      { header: "Pending", width: 60, align: "right" },
      { header: "Draft", width: 60, align: "right" },
      { header: "Archived", width: 60, align: "right" },
    ]), rows: departmentRows.map(([name, entry]) => [name, String(entry.total), String(entry.published), String(entry.pending), String(entry.draft), String(entry.archived)]) },
    { type: "heading", text: "Program register" },
    { type: "table", columns: tableColumns([
      { header: "Title", width: 130 },
      { header: "Department", width: 82 },
      { header: "Service date", width: 62 },
      { header: "Start", width: 40 },
      { header: "Status", width: 66 },
      { header: "Items", width: 36, align: "right" },
      { header: "Created by", width: 83 },
    ]), rows: rows.map((row) => [row.title, row.department || "Church-wide", row.serviceDate, row.startTime, PROGRAM_STATUS_LABELS[row.status], String(row.itemCount), row.createdBy]) },
  ];

  const sheets: ExportSheet[] = [
    { name: "Summary", columns: [{ key: "metric", header: "Metric" }, { key: "value", header: "Value" }], rows: [
      { metric: "Report", value: "Programs report" },
      { metric: "Total programs", value: total },
      { metric: "Active programs", value: active },
      { metric: "Published", value: byStatus.PUBLISHED },
      { metric: "Awaiting approval", value: byStatus.PENDING_APPROVAL },
      { metric: "Approved", value: byStatus.APPROVED },
      { metric: "Drafts", value: byStatus.DRAFT },
      { metric: "Archived", value: byStatus.ARCHIVED },
      { metric: "Upcoming (on or after report date)", value: upcoming },
      { metric: "Total run-sheet items", value: items },
    ] },
    { name: "Programs", columns: [
      { key: "title", header: "Title", width: 34 }, { key: "department", header: "Department" }, { key: "status", header: "Status" },
      { key: "serviceDate", header: "Service date" }, { key: "startTime", header: "Start time" }, { key: "location", header: "Location" },
      { key: "items", header: "Items" }, { key: "createdBy", header: "Created by" }, { key: "createdAt", header: "Created" }, { key: "updatedAt", header: "Updated" },
    ], rows: rows.map((row) => ({
      title: row.title, department: row.department || "Church-wide", status: PROGRAM_STATUS_LABELS[row.status], serviceDate: row.serviceDate,
      startTime: row.startTime, location: row.location || "", items: row.itemCount, createdBy: row.createdBy,
      createdAt: dateTime(row.createdAt), updatedAt: dateTime(row.updatedAt),
    })) },
    { name: "Status analysis", columns: [{ key: "status", header: "Status" }, { key: "count", header: "Programs" }, { key: "share", header: "Share" }], rows: (Object.keys(byStatus) as ProgramReportRow["status"][]).map((status) => ({
      status: PROGRAM_STATUS_LABELS[status], count: byStatus[status], share: percent(byStatus[status], total),
    })) },
    { name: "Department analysis", columns: [
      { key: "department", header: "Department" }, { key: "total", header: "Total" }, { key: "published", header: "Published" },
      { key: "pending", header: "Pending" }, { key: "draft", header: "Draft" }, { key: "archived", header: "Archived" },
    ], rows: departmentRows.map(([name, entry]) => ({ department: name, total: entry.total, published: entry.published, pending: entry.pending, draft: entry.draft, archived: entry.archived })) },
  ];

  return { title: "Programs report", subtitle: "Service plans, workflow status, and schedule overview", filenameBase: "programs-report", blocks, sheets };
}

export function buildUsersReport(rows: UserReportRow[]): ReportDocument {
  const total = rows.length;
  const active = rows.filter((row) => row.isActive).length;
  const admins = rows.filter((row) => row.role === "CHURCH_ADMIN").length;
  const leaders = rows.filter((row) => row.role === "DEPARTMENT_LEADER").length;
  const members = rows.filter((row) => row.role === "MEMBER").length;
  const neverSignedIn = rows.filter((row) => !row.lastLoginAt).length;
  const mustChange = rows.filter((row) => row.mustChangePassword).length;
  const withoutDepartment = rows.filter((row) => row.departments.length === 0).length;
  const departmentMap = new Map<string, { members: number; leaders: number; coLeaders: number; accounts: number }>();
  for (const row of rows) {
    for (const department of row.departments) {
      const entry = departmentMap.get(department.name) ?? { members: 0, leaders: 0, coLeaders: 0, accounts: 0 };
      entry.accounts += 1;
      if (department.role === "LEADER") entry.leaders += 1;
      else if (department.role === "CO_LEADER") entry.coLeaders += 1;
      else entry.members += 1;
      departmentMap.set(department.name, entry);
    }
  }
  const departmentRows = [...departmentMap.entries()].sort((a, b) => b[1].accounts - a[1].accounts);
  const biggest = departmentRows[0];

  const analysis = [
    `${total} account${total === 1 ? "" : "s"} exist: ${active} active (${percent(active, total)}) and ${total - active} inactive.`,
    `Church-wide roles: ${admins} administrator${admins === 1 ? "" : "s"}, ${leaders} department leader${leaders === 1 ? "" : "s"}, and ${members} member${members === 1 ? "" : "s"}.`,
    `${withoutDepartment} account${withoutDepartment === 1 ? " is" : "s are"} not placed in a department; ${departmentMap.size} department${departmentMap.size === 1 ? " has" : "s have"} at least one account assignment.`,
    biggest ? `${biggest[0]} has the largest account footprint with ${biggest[1].accounts} account${biggest[1].accounts === 1 ? "" : "s"}.` : "No department memberships have been assigned yet.",
    `${neverSignedIn} account${neverSignedIn === 1 ? " has" : "s have"} never signed in, and ${mustChange} account${mustChange === 1 ? " is" : "s are"} still required to change a temporary password.`,
  ].join("\n\n");

  const blocks: PdfBlock[] = [
    { type: "keyValues", items: [
      { label: "Total accounts", value: String(total) },
      { label: "Active accounts", value: `${active} (${percent(active, total)})` },
      { label: "Administrators", value: String(admins) },
      { label: "Department leaders", value: String(leaders) },
      { label: "Members", value: String(members) },
      { label: "Never signed in", value: String(neverSignedIn) },
    ] },
    { type: "heading", text: "Analysis" },
    { type: "paragraph", text: analysis },
    { type: "heading", text: "Account register" },
    { type: "table", columns: tableColumns([
      { header: "Name", width: 100 },
      { header: "Email", width: 145 },
      { header: "Access role", width: 80 },
      { header: "Status", width: 45 },
      { header: "Departments", width: 115 },
      { header: "Last sign-in", width: 70 },
    ]), rows: rows.map((row) => [
      row.name, row.email, ACCOUNT_ROLE_LABELS[row.role], row.isActive ? "Active" : "Inactive",
      row.departments.map((department) => `${department.name}${department.role !== "MEMBER" ? ` (${DEPARTMENT_ROLE_LABELS[department.role]})` : ""}`).join(", ") || "None",
      row.lastLoginAt ? dateTime(row.lastLoginAt) : "Never",
    ]) },
    { type: "heading", text: "Accounts by department" },
    { type: "table", columns: tableColumns([
      { header: "Department", width: 190 },
      { header: "Accounts", width: 70, align: "right" },
      { header: "Leaders", width: 65, align: "right" },
      { header: "Co-leaders", width: 70, align: "right" },
      { header: "Members", width: 70, align: "right" },
    ]), rows: departmentRows.map(([name, entry]) => [name, String(entry.accounts), String(entry.leaders), String(entry.coLeaders), String(entry.members)]) },
    { type: "heading", text: "Department privileges" },
    { type: "table", columns: tableColumns([
      { header: "Account", width: 110 },
      { header: "Department", width: 110 },
      { header: "Department role", width: 70 },
      { header: "Grants", width: 230 },
    ]), rows: rows.flatMap((row) => row.departments.map((department) => [
      row.name, department.name, DEPARTMENT_ROLE_LABELS[department.role], department.permissions.map(permissionLabel).join(", ") || "View department",
    ])) },
  ];

  const sheets: ExportSheet[] = [
    { name: "Summary", columns: [{ key: "metric", header: "Metric" }, { key: "value", header: "Value" }], rows: [
      { metric: "Report", value: "Users report" },
      { metric: "Total accounts", value: total },
      { metric: "Active accounts", value: active },
      { metric: "Inactive accounts", value: total - active },
      { metric: "Administrators", value: admins },
      { metric: "Department leaders", value: leaders },
      { metric: "Members", value: members },
      { metric: "Accounts without a department", value: withoutDepartment },
      { metric: "Never signed in", value: neverSignedIn },
      { metric: "Must change password", value: mustChange },
    ] },
    { name: "Users", columns: [
      { key: "name", header: "Name" }, { key: "email", header: "Email" }, { key: "role", header: "Access role" },
      { key: "status", header: "Status" }, { key: "departments", header: "Departments", width: 36 },
      { key: "lastLogin", header: "Last sign-in" }, { key: "mustChange", header: "Must change password" }, { key: "created", header: "Created" },
    ], rows: rows.map((row) => ({
      name: row.name, email: row.email, role: ACCOUNT_ROLE_LABELS[row.role], status: row.isActive ? "Active" : "Inactive",
      departments: row.departments.map((department) => `${department.name} (${DEPARTMENT_ROLE_LABELS[department.role]})`).join("; "),
      lastLogin: row.lastLoginAt ? dateTime(row.lastLoginAt) : "Never", mustChange: row.mustChangePassword ? "Yes" : "No", created: dateTime(row.createdAt),
    })) },
    { name: "Department analysis", columns: [
      { key: "department", header: "Department" }, { key: "accounts", header: "Accounts" }, { key: "leaders", header: "Leaders" },
      { key: "coLeaders", header: "Co-leaders" }, { key: "members", header: "Members" },
    ], rows: departmentRows.map(([name, entry]) => ({ department: name, accounts: entry.accounts, leaders: entry.leaders, coLeaders: entry.coLeaders, members: entry.members })) },
    { name: "Access grants", columns: [
      { key: "user", header: "Account" }, { key: "email", header: "Email" }, { key: "department", header: "Department" },
      { key: "role", header: "Department role" }, { key: "grants", header: "Grants", width: 52 }, { key: "departmentStatus", header: "Department status" },
    ], rows: rows.flatMap((row) => row.departments.map((department) => ({
      user: row.name, email: row.email, department: department.name, role: DEPARTMENT_ROLE_LABELS[department.role],
      grants: department.permissions.map(permissionLabel).join(", "), departmentStatus: department.isActive ? "Active" : "Archived",
    }))) },
  ];

  return { title: "Users report", subtitle: "Accounts, roles, and department access overview", filenameBase: "users-report", blocks, sheets };
}

export const reportLabels = { GENDER_LABELS };
