import { describe, expect, it } from "vitest";
import { buildAccess, canApproveProgram, canAssignPersonnel, canEditProgram, canPublishProgram, canViewProgram, defaultPermissions } from "@/lib/permissions";

const admin = buildAccess("admin", "CHURCH_ADMIN", [], ["d1", "d2"]);
const leader = buildAccess("leader", "DEPARTMENT_LEADER", [{ departmentId: "d1", role: "LEADER", permissions: defaultPermissions("LEADER").map((permission) => ({ permission })) }], ["d1", "d2"]);
const member = buildAccess("member", "MEMBER", [{ departmentId: "d2", role: "MEMBER", permissions: defaultPermissions("MEMBER").map((permission) => ({ permission })) }], ["d1", "d2"]);

describe("department permissions", () => {
  it("gives church administrators all current and future department capabilities", () => {
    expect(canEditProgram(admin, "d2")).toBe(true);
    expect(canAssignPersonnel(admin, "d2")).toBe(true);
    expect(canPublishProgram(admin, null)).toBe(true);
  });
  it("limits leaders to their assigned departments and does not grant publishing by default", () => {
    expect(canEditProgram(leader, "d1")).toBe(true);
    expect(canApproveProgram(leader, "d1")).toBe(true);
    expect(canEditProgram(leader, "d2")).toBe(false);
    expect(canPublishProgram(leader, "d1")).toBe(false);
  });
  it("keeps members in read-only department scope", () => {
    expect(canAssignPersonnel(member, "d2")).toBe(false);
    expect(canEditProgram(member, "d2")).toBe(false);
  });
  it("shows published programs but hides unrelated drafts", () => {
    expect(canViewProgram(member, { createdById: "other", departmentId: "d1", status: "PUBLISHED" })).toBe(true);
    expect(canViewProgram(member, { createdById: "other", departmentId: "d1", status: "DRAFT" })).toBe(false);
    expect(canViewProgram(member, { createdById: "member", departmentId: "d1", status: "DRAFT" })).toBe(true);
  });
});
