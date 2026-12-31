import { describe, expect, it } from "vitest";
import { createUserSchema, updateUserSchema } from "@/lib/validation";
import {
  DEPARTMENT_ROLE_LABELS,
  hasLeadershipAssignment,
  isDepartmentLeadership,
  membershipDefaultPermissions,
  resolveAccountRole,
} from "@/lib/user-departments";

const departmentId = "11111111-1111-4111-8111-111111111111";
const otherDepartmentId = "22222222-2222-4222-8222-222222222222";

describe("account department membership", () => {
  it("accepts departments with roles when creating an account", () => {
    const parsed = createUserSchema.parse({
      name: "Ada",
      email: "Ada@Example.com",
      role: "MEMBER",
      departments: [{ departmentId }, { departmentId: otherDepartmentId, role: "LEADER" }],
    });
    expect(parsed.email).toBe("ada@example.com");
    expect(parsed.departments).toEqual([
      { departmentId, role: "MEMBER" },
      { departmentId: otherDepartmentId, role: "LEADER" },
    ]);
  });

  it("allows creating an account without a department", () => {
    const parsed = createUserSchema.parse({ name: "Ada", email: "ada@example.com" });
    expect(parsed.departments).toBeUndefined();
    expect(parsed.role).toBe("MEMBER");
  });

  it("rejects duplicate departments, unknown roles, and bad department ids", () => {
    expect(() => createUserSchema.parse({
      name: "Ada",
      email: "ada@example.com",
      departments: [{ departmentId, role: "MEMBER" }, { departmentId, role: "LEADER" }],
    })).toThrow(/once/);
    expect(() => createUserSchema.parse({
      name: "Ada",
      email: "ada@example.com",
      departments: [{ departmentId, role: "OWNER" }],
    })).toThrow();
    expect(() => createUserSchema.parse({
      name: "Ada",
      email: "ada@example.com",
      departments: [{ departmentId: "not-a-uuid", role: "MEMBER" }],
    })).toThrow();
  });

  it("supports replacing and clearing departments when editing an account", () => {
    expect(updateUserSchema.parse({ departments: [] }).departments).toEqual([]);
    expect(updateUserSchema.parse({ departments: [{ departmentId, role: "CO_LEADER" }] }).departments)
      .toEqual([{ departmentId, role: "CO_LEADER" }]);
    expect(updateUserSchema.parse({ isActive: false })).toEqual({ isActive: false });
  });

  it("upgrades a member account to department leader only for leadership roles", () => {
    expect(resolveAccountRole("MEMBER", [{ role: "LEADER" }])).toBe("DEPARTMENT_LEADER");
    expect(resolveAccountRole("MEMBER", [{ role: "CO_LEADER" }])).toBe("DEPARTMENT_LEADER");
    expect(resolveAccountRole("MEMBER", [{ role: "MEMBER" }])).toBe("MEMBER");
    expect(resolveAccountRole("MEMBER", [])).toBe("MEMBER");
    expect(resolveAccountRole("CHURCH_ADMIN", [{ role: "LEADER" }])).toBe("CHURCH_ADMIN");
    expect(resolveAccountRole("DEPARTMENT_LEADER", [{ role: "MEMBER" }])).toBe("DEPARTMENT_LEADER");
  });

  it("grants default department permissions by membership role", () => {
    expect(membershipDefaultPermissions("MEMBER")).toEqual(["VIEW_DEPARTMENT"]);
    expect(membershipDefaultPermissions("LEADER")).toEqual(["VIEW_DEPARTMENT", "MANAGE_DEPARTMENT", "ASSIGN_PERSONNEL", "EDIT_PROGRAM", "APPROVE_PROGRAM"]);
    expect(membershipDefaultPermissions("CO_LEADER")).toContain("EDIT_PROGRAM");
    expect(isDepartmentLeadership("LEADER")).toBe(true);
    expect(isDepartmentLeadership("CO_LEADER")).toBe(true);
    expect(isDepartmentLeadership("MEMBER")).toBe(false);
    expect(hasLeadershipAssignment([{ role: "MEMBER" }, { role: "CO_LEADER" }])).toBe(true);
    expect(hasLeadershipAssignment([{ role: "MEMBER" }])).toBe(false);
    expect(DEPARTMENT_ROLE_LABELS).toEqual({ MEMBER: "Member", CO_LEADER: "Co-leader", LEADER: "Leader" });
  });
});
