import type { DepartmentMemberRole, Permission, Role } from "@/generated/prisma/client";
import { defaultPermissions, resolvePermissions } from "@/lib/permissions";

export const DEPARTMENT_ROLE_LABELS: Record<DepartmentMemberRole, string> = {
  MEMBER: "Member",
  CO_LEADER: "Co-leader",
  LEADER: "Leader",
};

export function isDepartmentLeadership(role: DepartmentMemberRole) {
  return role === "LEADER" || role === "CO_LEADER";
}

export function hasLeadershipAssignment(assignments: readonly { role: DepartmentMemberRole }[]) {
  return assignments.some((assignment) => isDepartmentLeadership(assignment.role));
}

/** Default grants applied whenever a department membership is created or its role changes. */
export function membershipDefaultPermissions(role: DepartmentMemberRole): Permission[] {
  return defaultPermissions(role);
}

/**
 * Grants to persist for a department membership. When an administrator supplies
 * an explicit list it is used verbatim (with the mandatory view grant), giving
 * full flexibility to tailor leader and member privileges per department.
 */
export function membershipPermissions(role: DepartmentMemberRole, permissions?: readonly Permission[] | null): Permission[] {
  return resolvePermissions(role, permissions ?? undefined);
}

/**
 * A person serving as a department leader or co-leader always holds at least
 * the department leader account role.
 */
export function resolveAccountRole(requested: Role, assignments: readonly { role: DepartmentMemberRole }[]): Role {
  return requested === "MEMBER" && hasLeadershipAssignment(assignments) ? "DEPARTMENT_LEADER" : requested;
}
