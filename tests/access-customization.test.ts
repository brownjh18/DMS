import { describe, expect, it } from "vitest";
import {
  buildAccess,
  canApproveProgram,
  canAssignPersonnel,
  canEditProgram,
  canManageDepartment,
  canPublishProgram,
  defaultPermissions,
  resolvePermissions,
} from "@/lib/permissions";
import { membershipPermissions } from "@/lib/user-departments";

const asPermissionRows = (permissions: ReturnType<typeof resolvePermissions>) => permissions.map((permission) => ({ permission }));

describe("customisable department permissions", () => {
  it("always includes the mandatory view grant", () => {
    expect(resolvePermissions("MEMBER", []).sort()).toEqual(["VIEW_DEPARTMENT"]);
    expect(resolvePermissions("LEADER", [])).toEqual(["VIEW_DEPARTMENT"]);
    expect(resolvePermissions("MEMBER", ["EDIT_PROGRAM"])).toEqual(["VIEW_DEPARTMENT", "EDIT_PROGRAM"]);
  });

  it("de-duplicates explicit grants", () => {
    expect(resolvePermissions("MEMBER", ["EDIT_PROGRAM", "EDIT_PROGRAM", "VIEW_DEPARTMENT"])).toEqual([
      "VIEW_DEPARTMENT",
      "EDIT_PROGRAM",
    ]);
  });

  it("falls back to role defaults when no explicit list is supplied", () => {
    expect(resolvePermissions("LEADER", null)).toEqual(defaultPermissions("LEADER"));
    expect(resolvePermissions("CO_LEADER", undefined)).toEqual(defaultPermissions("CO_LEADER"));
    expect(resolvePermissions("MEMBER")).toEqual(["VIEW_DEPARTMENT"]);
  });

  it("honours membershipPermissions explicit grants and defaults", () => {
    expect(membershipPermissions("LEADER", ["PUBLISH_PROGRAM"])).toEqual(["VIEW_DEPARTMENT", "PUBLISH_PROGRAM"]);
    expect(membershipPermissions("LEADER")).toEqual(defaultPermissions("LEADER"));
  });

  it("lets an administrator strip leadership capabilities from a leader", () => {
    const leader = buildAccess(
      "leader",
      "DEPARTMENT_LEADER",
      [{ departmentId: "d1", role: "LEADER", permissions: asPermissionRows(resolvePermissions("LEADER", [])) }],
      ["d1"],
    );
    expect(canEditProgram(leader, "d1")).toBe(false);
    expect(canApproveProgram(leader, "d1")).toBe(false);
    expect(canAssignPersonnel(leader, "d1")).toBe(false);
    expect(canManageDepartment(leader, "d1")).toBe(false);
    expect(canPublishProgram(leader, "d1")).toBe(false);
  });

  it("lets an administrator grant extra capabilities to a member without changing role", () => {
    const member = buildAccess(
      "member",
      "MEMBER",
      [{
        departmentId: "d1",
        role: "MEMBER",
        permissions: asPermissionRows(resolvePermissions("MEMBER", ["EDIT_PROGRAM", "APPROVE_PROGRAM", "PUBLISH_PROGRAM", "MANAGE_DEPARTMENT", "ASSIGN_PERSONNEL"])),
      }],
      ["d1", "d2"],
    );
    expect(member.visibleDepartmentIds.has("d1")).toBe(true);
    expect(member.allDepartments).toBe(false);
    expect(canEditProgram(member, "d1")).toBe(true);
    expect(canApproveProgram(member, "d1")).toBe(true);
    expect(canPublishProgram(member, "d1")).toBe(true);
    expect(canManageDepartment(member, "d1")).toBe(true);
    expect(canAssignPersonnel(member, "d1")).toBe(true);
    expect(canEditProgram(member, "d2")).toBe(false);
  });

  it("grants publishing only when explicitly given or when administrator", () => {
    const leaderWithPublish = buildAccess(
      "leader",
      "DEPARTMENT_LEADER",
      [{
        departmentId: "d1",
        role: "LEADER",
        permissions: asPermissionRows(resolvePermissions("LEADER", [...defaultPermissions("LEADER"), "PUBLISH_PROGRAM"])),
      }],
      ["d1", "d2"],
    );
    expect(canPublishProgram(leaderWithPublish, "d1")).toBe(true);
    expect(canPublishProgram(leaderWithPublish, "d2")).toBe(false);
    expect(canPublishProgram(leaderWithPublish, null)).toBe(false);
  });

  it("keeps department visibility for every membership even without a stored grant row", () => {
    const member = buildAccess("member", "MEMBER", [{ departmentId: "d1", role: "MEMBER", permissions: [] }], ["d1", "d2"]);
    expect(member.visibleDepartmentIds.has("d1")).toBe(true);
    expect(canEditProgram(member, "d1")).toBe(false);
  });
});
