"use client";
import { Plus, Trash2 } from "lucide-react";
import { DEPARTMENT_ROLE_LABELS } from "@/lib/user-departments";
import type { DepartmentChoice, DepartmentMemberRoleValue } from "@/lib/types";

export type AssignmentDraft = {
  key: string;
  departmentId: string;
  role: DepartmentMemberRoleValue;
};

let nextKey = 0;
function createKey() {
  nextKey += 1;
  return `department-assignment-${nextKey}`;
}

export function emptyAssignment(): AssignmentDraft {
  return { key: createKey(), departmentId: "", role: "MEMBER" };
}

export function toAssignmentDrafts(departments: readonly { departmentId: string; role: DepartmentMemberRoleValue }[]): AssignmentDraft[] {
  return departments.map((department) => ({ key: department.departmentId, departmentId: department.departmentId, role: department.role }));
}

/** Ready-to-edit drafts: existing memberships, or one blank row when there are none. */
export function initialAssignmentDrafts(departments: readonly { departmentId: string; role: DepartmentMemberRoleValue }[]): AssignmentDraft[] {
  const drafts = toAssignmentDrafts(departments);
  return drafts.length ? drafts : [emptyAssignment()];
}

export function toAssignmentPayload(assignments: readonly AssignmentDraft[]) {
  return assignments
    .filter((assignment) => assignment.departmentId !== "")
    .map((assignment) => ({ departmentId: assignment.departmentId, role: assignment.role }));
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
  function updateAssignment(key: string, patch: Partial<Omit<AssignmentDraft, "key">>) {
    onChange(assignments.map((assignment) => (assignment.key === key ? { ...assignment, ...patch } : assignment)));
  }
  function removeAssignment(key: string) {
    onChange(assignments.filter((assignment) => assignment.key !== key));
  }

  return (
    <div className="assignments-editor">
      <div className="assignments-editor-header">
        <div>
          <span className="field-label">Department membership</span>
          <p className="field-help">Choose the department this person belongs to, and add more if they serve on several teams. Leader and co-leader roles receive default department permissions.</p>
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
              <div className="assignment-row" key={assignment.key}>
                <div className="field">
                  <label htmlFor={`${assignment.key}-department`}>Department</label>
                  <select
                    id={`${assignment.key}-department`}
                    value={assignment.departmentId}
                    onChange={(event) => updateAssignment(assignment.key, { departmentId: event.target.value, ...(event.target.value === "" ? { role: "MEMBER" as const } : {}) })}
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
                    onChange={(event) => updateAssignment(assignment.key, { role: event.target.value as DepartmentMemberRoleValue })}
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
            );
          })}
        </div>
      )}
    </div>
  );
}
