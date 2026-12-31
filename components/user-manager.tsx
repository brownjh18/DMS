"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound, Plus, ShieldCheck, Trash2, UserCheck, UserX } from "lucide-react";
import { Modal, SecretReveal } from "@/components/modal";
import { formatDateTime } from "@/components/ui";
import {
  DepartmentAssignmentsEditor,
  emptyAssignment,
  initialAssignmentDrafts,
  toAssignmentPayload,
  type AssignmentDraft,
} from "@/components/department-assignments";
import { resolvePermissions } from "@/lib/permissions";
import { DEPARTMENT_ROLE_LABELS, resolveAccountRole } from "@/lib/user-departments";
import type { DepartmentChoice, PermissionValue, UserDepartmentView } from "@/lib/types";

type AccountRole = "CHURCH_ADMIN" | "DEPARTMENT_LEADER" | "MEMBER";
type Account = {
  id: string;
  name: string;
  email: string;
  role: AccountRole;
  isActive: boolean;
  lastLoginAt: string | null;
  mustChangePassword: boolean;
  departments: UserDepartmentView[];
};

const roleLabels: Record<AccountRole, string> = {
  CHURCH_ADMIN: "Church administrator",
  DEPARTMENT_LEADER: "Department leader",
  MEMBER: "Member",
};

export function UserManager({ users, departments, currentUserId }: { users: Account[]; departments: DepartmentChoice[]; currentUserId: string }) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", role: "MEMBER" as AccountRole });
  const [createDepartments, setCreateDepartments] = useState<AssignmentDraft[]>([]);
  const [editForm, setEditForm] = useState({ name: "", role: "MEMBER" as AccountRole });
  const [editDepartments, setEditDepartments] = useState<AssignmentDraft[]>([]);

  function openCreate() {
    setForm({ name: "", email: "", role: "MEMBER" });
    setCreateDepartments([emptyAssignment()]);
    setError("");
    setCreateOpen(true);
  }
  function closeCreate() {
    setCreateOpen(false);
    setError("");
  }
  function changeCreateRole(role: AccountRole) {
    setForm((current) => ({ ...current, role }));
    if (role === "MEMBER") {
      setCreateDepartments((current) => current.map((assignment) => ({
        ...assignment,
        role: "MEMBER" as const,
        permissions: resolvePermissions("MEMBER") as PermissionValue[],
      })));
    }
  }
  function changeCreateDepartments(next: AssignmentDraft[]) {
    setCreateDepartments(next);
    setForm((current) => ({ ...current, role: resolveAccountRole(current.role, next) }));
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, departments: toAssignmentPayload(createDepartments) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to create account");
      setCreateOpen(false);
      setForm({ name: "", email: "", role: "MEMBER" });
      setCreateDepartments([]);
      setSecret(data.temporaryPassword);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to create account");
    } finally {
      setBusy(false);
    }
  }

  function openEdit(user: Account) {
    setEditing(user);
    setEditForm({ name: user.name, role: resolveAccountRole(user.role, user.departments) });
    setEditDepartments(initialAssignmentDrafts(user.departments));
    setError("");
  }
  function closeEdit() {
    setEditing(null);
    setError("");
  }
  function changeEditRole(role: AccountRole) {
    setEditForm((current) => ({ ...current, role }));
    if (role === "MEMBER") {
      setEditDepartments((current) => current.map((assignment) => ({
        ...assignment,
        role: "MEMBER" as const,
        permissions: resolvePermissions("MEMBER") as PermissionValue[],
      })));
    }
  }
  function changeEditDepartments(next: AssignmentDraft[]) {
    setEditDepartments(next);
    setEditForm((current) => ({ ...current, role: resolveAccountRole(current.role, next) }));
  }

  async function update(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/users/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...editForm, departments: toAssignmentPayload(editDepartments) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to update account");
      closeEdit();
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update account");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(user: Account) {
    if (!window.confirm(`${user.isActive ? "Deactivate" : "Activate"} ${user.name}?${user.isActive ? " Their active sessions will be revoked." : ""}`)) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !user.isActive }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to update account");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update account");
    } finally {
      setBusy(false);
    }
  }

  async function removeUser(user: Account) {
    if (!window.confirm(`Permanently delete ${user.name}'s account? Their department memberships and sessions will be removed. This cannot be undone.`)) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/users/${user.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to delete account");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to delete account");
    } finally {
      setBusy(false);
    }
  }

  async function reset(user: Account) {
    if (!window.confirm(`Reset ${user.name}'s password? All their sessions will be signed out.`)) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/users/${user.id}/reset-password`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to reset password");
      setSecret(data.temporaryPassword);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to reset password");
    } finally {
      setBusy(false);
    }
  }

  return <>
    {error && !createOpen && !editing && <div className="notice danger">{error}</div>}
    <section className="card">
      <div className="card-header">
        <div>
          <h2>Church accounts</h2>
          <p>{users.filter((user) => user.isActive).length} active of {users.length} total accounts</p>
        </div>
        <button className="button button-primary" onClick={openCreate}><Plus size={15} />Create account</button>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr><th>Account</th><th>Department</th><th>Access role</th><th>Status</th><th>Last sign-in</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td>
                  <div className="member-cell">
                    <span className="avatar">{user.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span>
                    <span>
                      <strong>{user.name}{user.id === currentUserId && " (you)"}</strong>
                      <div className="item-content"><small>{user.email}</small></div>
                    </span>
                  </div>
                </td>
                <td>
                  <div className="department-chips">
                    {user.departments.length ? user.departments.map((department) => (
                      <Link
                        href={`/departments/${department.departmentId}`}
                        className="user-department-chip"
                        key={department.departmentId}
                        title={department.isActive ? `Open ${department.name}` : `${department.name} (archived)`}
                      >
                        <span className="department-dot" style={{ background: department.color }} />
                        <span>{department.name}{!department.isActive ? " (archived)" : ""}</span>
                        {department.role !== "MEMBER" && <small>{DEPARTMENT_ROLE_LABELS[department.role]}</small>}
                      </Link>
                    )) : <span className="muted-cell">No department</span>}
                  </div>
                </td>
                <td>
                  <span className="badge role-badge">{roleLabels[user.role]}</span>
                  {user.mustChangePassword && <div className="item-content"><small>Password change required</small></div>}
                </td>
                <td>
                  {user.isActive
                    ? <span className="badge badge-published"><span className="badge-dot" />Active</span>
                    : <span className="badge badge-archived"><span className="badge-dot" />Inactive</span>}
                </td>
                <td>{user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Never"}</td>
                <td>
                  <div className="table-actions">
                    <button className="icon-button" onClick={() => openEdit(user)} aria-label={`Edit ${user.name}`}><ShieldCheck size={15} /></button>
                    <button className="icon-button" onClick={() => reset(user)} disabled={busy || !user.isActive} aria-label={`Reset password for ${user.name}`}><KeyRound size={15} /></button>
                    <button className="icon-button" onClick={() => toggleActive(user)} disabled={busy} aria-label={`${user.isActive ? "Deactivate" : "Activate"} ${user.name}`}>{user.isActive ? <UserX size={15} /> : <UserCheck size={15} />}</button>
                    <button className="icon-button icon-button-danger" onClick={() => removeUser(user)} disabled={busy || user.id === currentUserId} aria-label={`Delete ${user.name}`} title={user.id === currentUserId ? "You cannot delete your own account" : "Delete account permanently"}><Trash2 size={15} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>

    <Modal open={createOpen} onClose={closeCreate} title="Create an individual account" description="New accounts start with the default password “password”. The person must choose their own password at first sign-in." wide>
      <form onSubmit={create}>
        {error && <div className="form-error">{error}</div>}
        <div className="form-grid">
          <div className="field"><label>Full name</label><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></div>
          <div className="field"><label>Email address</label><input type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></div>
          <div className="field span-2">
            <label>Account role</label>
            <select value={form.role} onChange={(event) => changeCreateRole(event.target.value as AccountRole)}>
              <option value="MEMBER">Member</option>
              <option value="DEPARTMENT_LEADER">Department leader</option>
              <option value="CHURCH_ADMIN">Church administrator</option>
            </select>
            <p className="field-help">Giving someone a Leader or Co-leader department role upgrades a Member account to Department leader automatically.</p>
          </div>
          <div className="span-2">
            <DepartmentAssignmentsEditor assignments={createDepartments} departments={departments} onChange={changeCreateDepartments} />
          </div>
        </div>
        <div className="form-actions">
          <button type="button" className="button button-secondary" onClick={closeCreate}>Cancel</button>
          <button className="button button-primary" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
        </div>
      </form>
    </Modal>

    <Modal open={Boolean(editing)} onClose={closeEdit} title="Edit account" description="Update profile, department membership, custom department privileges, and church-wide access." wide>
      <form onSubmit={update}>
        {error && <div className="form-error">{error}</div>}
        <div className="form-grid">
          <div className="field"><label>Full name</label><input required value={editForm.name} onChange={(event) => setEditForm({ ...editForm, name: event.target.value })} /></div>
          <div className="field">
            <label>Account role</label>
            <select value={editForm.role} disabled={editing?.id === currentUserId} onChange={(event) => changeEditRole(event.target.value as AccountRole)}>
              <option value="MEMBER">Member</option>
              <option value="DEPARTMENT_LEADER">Department leader</option>
              <option value="CHURCH_ADMIN">Church administrator</option>
            </select>
            {editing?.id === currentUserId
              ? <p className="field-help">You cannot change your own administrator access.</p>
              : <p className="field-help">Setting this to Member also changes their department roles to Member.</p>}
          </div>
          <div className="span-2">
            <DepartmentAssignmentsEditor assignments={editDepartments} departments={departments} onChange={changeEditDepartments} />
          </div>
        </div>
        <div className="form-actions">
          <button type="button" className="button button-secondary" onClick={closeEdit}>Cancel</button>
          <button className="button button-primary" disabled={busy}>{busy ? "Saving…" : "Save account"}</button>
        </div>
      </form>
    </Modal>

    {secret && <SecretReveal value={secret} onClose={() => setSecret("")} />}
  </>;
}
