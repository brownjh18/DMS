import type { DepartmentMemberRole, Permission, ProgramStatus, Role } from "@/generated/prisma/client";

export type AccessContext = {
  userId: string;
  role: Role;
  allDepartments: boolean;
  visibleDepartmentIds: Set<string>;
  managedDepartmentIds: Set<string>;
  personnelDepartmentIds: Set<string>;
  editableDepartmentIds: Set<string>;
  approvableDepartmentIds: Set<string>;
  publishableDepartmentIds: Set<string>;
};

export type MembershipForAccess = {
  departmentId: string;
  role: DepartmentMemberRole;
  permissions: { permission: Permission }[];
};

export type ProgramVisibility = {
  createdById: string;
  departmentId: string | null;
  status: ProgramStatus;
};

export const PERMISSION_OPTIONS = [
  { value: "VIEW_DEPARTMENT", label: "View department", help: "See the profile and related programs" },
  { value: "MANAGE_DEPARTMENT", label: "Manage profile", help: "Edit department details" },
  { value: "ASSIGN_PERSONNEL", label: "Assign personnel", help: "Add, edit, and remove members" },
  { value: "EDIT_PROGRAM", label: "Edit programs", help: "Create and edit drafts" },
  { value: "APPROVE_PROGRAM", label: "Approve programs", help: "Approve, reject, and return programs" },
  { value: "PUBLISH_PROGRAM", label: "Publish programs", help: "Publish approved programs" },
] as const satisfies readonly { value: Permission; label: string; help: string }[];

export const ALL_PERMISSIONS: Permission[] = PERMISSION_OPTIONS.map((option) => option.value);

export function defaultPermissions(role: DepartmentMemberRole): Permission[] {
  const base: Permission[] = ["VIEW_DEPARTMENT"];
  if (role === "LEADER" || role === "CO_LEADER") {
    return [...base, "MANAGE_DEPARTMENT", "ASSIGN_PERSONNEL", "EDIT_PROGRAM", "APPROVE_PROGRAM"];
  }
  return base;
}

/**
 * Resolves the exact grants for a department membership. An explicit grant list
 * wins (so administrators can tailor leader and member privileges freely);
 * otherwise the role's default grants apply. Viewing the department is always
 * included because membership itself makes the department visible.
 */
export function resolvePermissions(role: DepartmentMemberRole, permissions?: readonly Permission[] | null): Permission[] {
  const base = permissions ?? defaultPermissions(role);
  return [...new Set<Permission>(["VIEW_DEPARTMENT", ...base])];
}

export function buildAccess(
  userId: string,
  role: Role,
  memberships: MembershipForAccess[],
  allDepartmentIds: string[] = [],
): AccessContext {
  const admin = role === "CHURCH_ADMIN";
  const all = new Set(admin ? allDepartmentIds : []);
  const visible = new Set<string>(all);
  const managed = new Set<string>(all);
  const personnel = new Set<string>(all);
  const editable = new Set<string>(all);
  const approvable = new Set<string>(all);
  const publishable = new Set<string>(all);

  for (const membership of memberships) {
    visible.add(membership.departmentId);
    for (const { permission } of membership.permissions) {
      if (permission === "MANAGE_DEPARTMENT") managed.add(membership.departmentId);
      if (permission === "ASSIGN_PERSONNEL") personnel.add(membership.departmentId);
      if (permission === "EDIT_PROGRAM") editable.add(membership.departmentId);
      if (permission === "APPROVE_PROGRAM") approvable.add(membership.departmentId);
      if (permission === "PUBLISH_PROGRAM") publishable.add(membership.departmentId);
    }
  }

  return {
    userId,
    role,
    allDepartments: admin,
    visibleDepartmentIds: visible,
    managedDepartmentIds: managed,
    personnelDepartmentIds: personnel,
    editableDepartmentIds: editable,
    approvableDepartmentIds: approvable,
    publishableDepartmentIds: publishable,
  };
}

export function canManageDepartment(access: AccessContext, departmentId: string) {
  return access.managedDepartmentIds.has(departmentId);
}

export function canAssignPersonnel(access: AccessContext, departmentId: string) {
  return access.personnelDepartmentIds.has(departmentId);
}

export function canEditProgram(access: AccessContext, departmentId: string | null) {
  return access.allDepartments || (departmentId !== null && access.editableDepartmentIds.has(departmentId));
}

export function canApproveProgram(access: AccessContext, departmentId: string | null) {
  return access.allDepartments || (departmentId !== null && access.approvableDepartmentIds.has(departmentId));
}

export function canPublishProgram(access: AccessContext, departmentId: string | null) {
  return access.allDepartments || (departmentId !== null && access.publishableDepartmentIds.has(departmentId));
}

export function canViewProgram(access: AccessContext, program: ProgramVisibility) {
  if (program.status === "PUBLISHED" || program.status === "ARCHIVED" || access.allDepartments) return true;
  if (program.createdById === access.userId) return true;
  return program.departmentId !== null && access.visibleDepartmentIds.has(program.departmentId);
}
