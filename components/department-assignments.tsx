"use client";
import { Plus, Trash2 } from "lucide-react";
import { PERMISSION_OPTIONS, resolvePermissions } from "@/lib/permissions";
import { DEPARTMENT_ROLE_LABELS } from "@/lib/user-departments";
import type { DepartmentChoice, DepartmentMemberRoleValue, PermissionValue } from "@/lib/types";

export type AssignmentDraft = {
  key: string;
  departmentId: string;
  role: DepartmentMemberRoleValue;
  permissions: PermissionValue[];
};

let nextKey = 0;
function createKey() {
  nextKey += 1;
  return `department-assignment-${nextKey}`;
}

function defaultsFor(role: DepartmentMemberRoleValue): PermissionValue[] {
  return resolvePermissions(role) as PermissionValue[];
}

export function emptyAssignment(): AssignmentDraft {
  return { key: createKey(), departmentId: "", role: "MEMBER", permissions: defaultsFor("MEMBER") };
}

export function toAssignmentDrafts(
  departments: readonly { departmentId: string; role: DepartmentMemberRoleValue; permissions?: readonly PermissionValue[] }[],
): AssignmentDraft[] {
  return departments.map((department) => ({
    key: department.departmentId,
    departmentId: department.departmentId,
    role: department.role,
    permissions: Array.isArray(department.permissions)
      ? (resolvePermissions(department.role, department.permissions) as PermissionValue[])
      : defaultsFor(department.role),
  }));
}

/** Ready-to-edit drafts: existing memberships, or one blank row when there are none. */
export function initialAssignmentDrafts(
  departments: readonly { departmentId: string; role: DepartmentMemberRoleValue; permissions?: readonly PermissionValue[] }[],
): AssignmentDraft[] {
  const drafts = toAssignmentDrafts(departments);
  return drafts.length ? drafts : [emptyAssignment()];
}

export function toAssignmentPayload(assignments: readonly AssignmentDraft[]) {
  return assignments
    .filter((assignment) => assignment.departmentId !== "")
    .map((assignment) => ({ departmentId: assignment.departmentId, role: assignment.role, permissions: assignment.permissions }));
}

export function DepartmentAssignmentsEditor({ assignments, departments, onChange }: {
  assignments: AssignmentDraft[];
  departments: DepartmentChoice[];
  onChange: (assignments: AssignmentDraft[]) => void;
}) {
  const chosen = new Set(assignments.map((assignment) => assignment.departmentId).filter(Boolean));
  const assignable = departments.filter((department) => department.isActive && !chosen.has(department.id));

  function addAssignment() {
    onChange([...assignments, emptyAssignment()]);
  }
  function updateAssignment(key: string, patch: Partial<Pick<AssignmentDraft, "departmentId" | "role" | "permissions">>) {
    onChange(assignments.map((assignment) => (assignment.key === key ? { ...assignment, ...patch } : assignment)));
  }
  function removeAssignment(key: string) {
    onChange(assignments.filter((assignment) => assignment.key !== key));
  }
  function togglePermission(key: string, permission: PermissionValue) {
    if (permission === "VIEW_DEPARTMENT") return;
    const assignment = assignments.find((item) => item.key === key);
    if (!assignment) return;
    const has = assignment.permissions.includes(permission);
    const next = has
      ? assignment.permissions.filter((item) => item !== permission)
      : [...assignment.permissions, permission];
    updateAssignment(key, { permissions: (resolvePermissions(assignment.role, next) as PermissionValue[]) });
  }

  return (
    <div className="assignments-editor">
      <div className="assignments-editor-header">
        <div>
          <span className="field-label">Department membership</span>
          <p className="field-help">Choose the departments this person belongs to, then fine-tune their privileges in each department. Leader and co-leader roles load default permissions that you can freely change below.</p>
        </div>
        <button type="button" className="button button-secondary button-small" onClick={addAssignment} disabled={assignable.length === 0}>
          <Plus size={14} />Add department
        </button>
      </div>
      {assignments.length === 0 ? (
        <p className="assignments-empty">Not in a department yet. Use “Add department” to place this person in a department.</p>
      ) : (
        <div className="assignment-rows">
          {assignments.map((assignment) => {
            const takenElsewhere = new Set(
              assignments
                .filter((other) => other.key !== assignment.key && other.departmentId !== "")
                .map((other) => other.departmentId),
            );
            const options = departments.filter(
              (department) => !takenElsewhere.has(department.id) && (department.isActive || department.id === assignment.departmentId),
            );
            return (
              <div className="assignment-item" key={assignment.key}>
                <div className="assignment-row">
                  <div className="field">
                    <label htmlFor={`${assignment.key}-department`}>Department</label>
                    <select
                      id={`${assignment.key}-department`}
                      value={assignment.departmentId}
                      onChange={(event) => {
                        const departmentId = event.target.value;
                        updateAssignment(assignment.key, departmentId === ""
                          ? { departmentId, role: "MEMBER", permissions: defaultsFor("MEMBER") }
                          : { departmentId });
                      }}
                    >
                      <option value="">No department</option>
                      {options.map((department) => (
                        <option value={department.id} key={department.id}>{department.name}{!department.isActive ? " (archived)" : ""}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor={`${assignment.key}-role`}>Department role</label>
                    <select
                      id={`${assignment.key}-role`}
                      value={assignment.role}
                      disabled={assignment.departmentId === ""}
                      onChange={(event) => {
                        const role = event.target.value as DepartmentMemberRoleValue;
                        updateAssignment(assignment.key, { role, permissions: defaultsFor(role) });
                      }}
                    >
                      {(["MEMBER", "CO_LEADER", "LEADER"] as const).map((role) => (
                        <option value={role} key={role}>{DEPARTMENT_ROLE_LABELS[role]}</option>
                      ))}
                    </select>
                  </div>
                  <button type="button" className="icon-button assignment-remove" onClick={() => removeAssignment(assignment.key)} aria-label="Remove department">
                    <Trash2 size={15} />
                  </button>
                </div>
                {assignment.departmentId !== "" && (
                  <div className="assignment-permissions">
                    <div className="assignment-permissions-header">
                      <small>Privileges in this department</small>
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => updateAssignment(assignment.key, { permissions: defaultsFor(assignment.role) })}
                      >
                        Reset to role defaults
                      </button>
                    </div>
                    <div className="permission-checks">
                      {PERMISSION_OPTIONS.map((option) => (
                        <label className="permission-check" key={option.value} title={option.help}>
                          <input
                            type="checkbox"
                            checked={assignment.permissions.includes(option.value)}
                            disabled={option.value === "VIEW_DEPARTMENT"}
                            onChange={() => togglePermission(assignment.key, option.value)}
                          />
                          <span>{option.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
