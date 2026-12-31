import "server-only";
import { db } from "@/lib/db";
import { assert } from "@/lib/api";
import type { DepartmentMemberRole, Permission } from "@/generated/prisma/client";
import type { UserDepartmentView } from "@/lib/types";

/** Include clause that loads each account's department memberships for account views. */
export const accountWithDepartments = {
  memberships: {
    include: {
      department: { select: { id: true, name: true, color: true, isActive: true } },
      permissions: { select: { permission: true } },
    },
    orderBy: { createdAt: "asc" },
  },
} as const;

type MembershipWithDepartment = {
  role: DepartmentMemberRole;
  department: { id: string; name: string; color: string; isActive: boolean };
  permissions: { permission: Permission }[];
};

export function toUserDepartments(memberships: readonly MembershipWithDepartment[]): UserDepartmentView[] {
  return memberships.map((membership) => ({
    departmentId: membership.department.id,
    name: membership.department.name,
    color: membership.department.color,
    isActive: membership.department.isActive,
    role: membership.role,
    permissions: membership.permissions.map((item) => item.permission),
  }));
}

/**
 * Ensures every selected department exists and that any newly added membership
 * belongs to an active department. Existing memberships may stay in an archived
 * department (for example while a role is being changed or the person is removed).
 */
export async function assertAssignableDepartments(
  departments: readonly { departmentId: string }[],
  alreadyAssignedIds: ReadonlySet<string> = new Set(),
) {
  if (departments.length === 0) return;
  const ids = departments.map((department) => department.departmentId);
  const found = await db.department.findMany({ where: { id: { in: ids } }, select: { id: true, isActive: true } });
  assert(found.length === ids.length, "One or more selected departments were not found.", 404, "DEPARTMENT_NOT_FOUND");
  const archived = found.find((department) => !department.isActive && !alreadyAssignedIds.has(department.id));
  assert(!archived, "Archived departments cannot be newly assigned. Choose an active department or remove it.", 409, "DEPARTMENT_ARCHIVED");
}
