import { describe, expect, it } from "vitest";
import {
  buildDepartmentsReport,
  buildProgramsReport,
  buildUsersReport,
  type DepartmentReportRow,
  type ProgramReportRow,
  type UserReportRow,
} from "@/lib/reports";

const departments: DepartmentReportRow[] = [
  {
    id: "d1",
    name: "Worship",
    description: "Music and liturgy",
    vision: "Lead the church in worship",
    location: "Main hall",
    color: "#5146D8",
    isActive: true,
    createdAt: "2024-01-01T00:00:00.000Z",
    meetings: [
      { day: "Friday", startTime: "09:00", endTime: "12:00", label: "Rehearsal", location: "Main hall" },
      { day: "Sunday", startTime: "08:00", endTime: null, label: "Service", location: null },
    ],
    memberCount: 6,
    leaderCount: 2,
    programCount: 4,
    publishedPrograms: 3,
  },
  {
    id: "d2",
    name: "Ushering",
    description: null,
    vision: null,
    location: null,
    color: "#16855B",
    isActive: true,
    createdAt: "2024-02-01T00:00:00.000Z",
    meetings: [],
    memberCount: 0,
    leaderCount: 0,
    programCount: 0,
    publishedPrograms: 0,
  },
  {
    id: "d3",
    name: "Old choir",
    description: null,
    vision: null,
    location: null,
    color: "#A85D08",
    isActive: false,
    createdAt: "2023-01-01T00:00:00.000Z",
    meetings: [],
    memberCount: 2,
    leaderCount: 1,
    programCount: 1,
    publishedPrograms: 1,
  },
];

describe("buildDepartmentsReport", () => {
  it("summarises departments, people, meetings, and programs", () => {
    const report = buildDepartmentsReport(departments);
    expect(report.title).toBe("Departments report");
    expect(report.filenameBase).toBe("departments-report");
    const summary = report.sheets[0].rows;
    const lookup = (metric: string) => summary.find((row) => row.metric === metric)?.value;
    expect(lookup("Departments")).toBe(3);
    expect(lookup("Active departments")).toBe(2);
    expect(lookup("Archived departments")).toBe(1);
    expect(lookup("People assigned")).toBe(8);
    expect(lookup("Leaders and co-leaders")).toBe(3);
    expect(lookup("Meeting times")).toBe(2);
    expect(lookup("Programs")).toBe(5);
    expect(lookup("Published programs")).toBe(4);
  });

  it("lists meetings, analysis, and governance gaps", () => {
    const report = buildDepartmentsReport(departments);
    expect(report.sheets.map((sheet) => sheet.name)).toEqual(["Summary", "Departments", "Meetings", "Analysis"]);
    expect(report.sheets[2].rows).toHaveLength(2);
    expect(report.sheets[2].rows[0]).toMatchObject({ department: "Worship", day: "Friday", start: "09:00", end: "12:00" });
    const analysis = report.sheets[3].rows;
    expect(analysis.find((row) => row.metric === "Largest department")?.value).toBe("Worship (6 members)");
    expect(analysis.find((row) => row.metric === "Departments without leadership")?.value).toBe("Ushering");
    expect(analysis.find((row) => row.metric === "Active departments without timetable")?.value).toBe("Ushering");
    const analysisBlock = report.blocks.find((block) => block.type === "paragraph");
    expect(analysisBlock?.type === "paragraph" ? analysisBlock.text : "").toContain("Ushering");
    expect(analysisBlock?.type === "paragraph" ? analysisBlock.text : "").toContain("largest team is Worship with 6 members");
  });
});

const programs: ProgramReportRow[] = [
  {
    id: "p1",
    title: "Sunday service",
    department: "Worship",
    status: "PUBLISHED",
    serviceDate: "2024-02-04",
    startTime: "09:00",
    location: "Main hall",
    createdBy: "Admin",
    itemCount: 5,
    createdAt: "2024-02-01T10:00:00.000Z",
    updatedAt: "2024-02-02T10:00:00.000Z",
  },
  {
    id: "p2",
    title: "Midweek prayer",
    department: null,
    status: "PENDING_APPROVAL",
    serviceDate: "2024-02-07",
    startTime: "18:00",
    location: null,
    createdBy: "Leader",
    itemCount: 3,
    createdAt: "2024-02-05T10:00:00.000Z",
    updatedAt: "2024-02-05T10:00:00.000Z",
  },
  {
    id: "p3",
    title: "Old service",
    department: "Worship",
    status: "ARCHIVED",
    serviceDate: "2023-12-24",
    startTime: "09:00",
    location: null,
    createdBy: "Admin",
    itemCount: 2,
    createdAt: "2023-12-20T10:00:00.000Z",
    updatedAt: "2023-12-26T10:00:00.000Z",
  },
];

describe("buildProgramsReport", () => {
  it("summarises workflow status, upcoming services, and department groups", () => {
    const report = buildProgramsReport(programs, new Date("2024-02-04T12:00:00.000Z"));
    expect(report.title).toBe("Programs report");
    const summary = report.sheets[0].rows;
    const lookup = (metric: string) => summary.find((row) => row.metric === metric)?.value;
    expect(lookup("Total programs")).toBe(3);
    expect(lookup("Active programs")).toBe(2);
    expect(lookup("Published")).toBe(1);
    expect(lookup("Awaiting approval")).toBe(1);
    expect(lookup("Archived")).toBe(1);
    expect(lookup("Upcoming (on or after report date)")).toBe(2);
    expect(lookup("Total run-sheet items")).toBe(10);
    expect(report.sheets.map((sheet) => sheet.name)).toEqual(["Summary", "Programs", "Status analysis", "Department analysis"]);
    const departmentRows = report.sheets[3].rows;
    expect(departmentRows[0]).toEqual({ department: "Worship", total: 2, published: 1, pending: 0, draft: 0, archived: 1 });
    expect(departmentRows[1]).toEqual({ department: "Church-wide", total: 1, published: 0, pending: 1, draft: 0, archived: 0 });
    expect(report.sheets[1].rows[0]).toMatchObject({ status: "Published", items: 5, createdBy: "Admin" });
  });
});

const users: UserReportRow[] = [
  {
    id: "u1",
    name: "Admin",
    email: "admin@example.com",
    role: "CHURCH_ADMIN",
    isActive: true,
    mustChangePassword: false,
    lastLoginAt: "2024-02-05T08:00:00.000Z",
    createdAt: "2024-01-01T00:00:00.000Z",
    departments: [],
  },
  {
    id: "u2",
    name: "Leader",
    email: "leader@example.com",
    role: "DEPARTMENT_LEADER",
    isActive: true,
    mustChangePassword: true,
    lastLoginAt: null,
    createdAt: "2024-01-02T00:00:00.000Z",
    departments: [{ name: "Worship", role: "LEADER", isActive: true, permissions: ["VIEW_DEPARTMENT", "EDIT_PROGRAM", "PUBLISH_PROGRAM"] }],
  },
  {
    id: "u3",
    name: "Member",
    email: "member@example.com",
    role: "MEMBER",
    isActive: false,
    mustChangePassword: false,
    lastLoginAt: "2024-01-10T09:00:00.000Z",
    createdAt: "2024-01-03T00:00:00.000Z",
    departments: [{ name: "Worship", role: "MEMBER", isActive: true, permissions: ["VIEW_DEPARTMENT"] }],
  },
];

describe("buildUsersReport", () => {
  it("summarises accounts, roles, and department access grants", () => {
    const report = buildUsersReport(users);
    expect(report.title).toBe("Users report");
    expect(report.sheets.map((sheet) => sheet.name)).toEqual(["Summary", "Users", "Department analysis", "Access grants"]);
    const summary = report.sheets[0].rows;
    const lookup = (metric: string) => summary.find((row) => row.metric === metric)?.value;
    expect(lookup("Total accounts")).toBe(3);
    expect(lookup("Active accounts")).toBe(2);
    expect(lookup("Inactive accounts")).toBe(1);
    expect(lookup("Administrators")).toBe(1);
    expect(lookup("Department leaders")).toBe(1);
    expect(lookup("Members")).toBe(1);
    expect(lookup("Accounts without a department")).toBe(1);
    expect(lookup("Never signed in")).toBe(1);
    expect(lookup("Must change password")).toBe(1);
    expect(report.sheets[2].rows).toEqual([{ department: "Worship", accounts: 2, leaders: 1, coLeaders: 0, members: 1 }]);
    expect(report.sheets[3].rows).toHaveLength(2);
    expect(report.sheets[3].rows[0]).toMatchObject({
      user: "Leader",
      department: "Worship",
      role: "Leader",
      grants: "View department, Edit program, Publish program",
    });
  });
});
