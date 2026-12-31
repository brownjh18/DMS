"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Archive,
  ArrowLeft,
  Building2,
  CalendarClock,
  CalendarDays,
  Edit3,
  FileDown,
  FileSpreadsheet,
  MapPin,
  Save,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { Modal } from "@/components/modal";
import { StatusBadge, formatDate } from "@/components/ui";
import { TimetableEditor, toMeetingDrafts, toMeetingPayload, type MeetingDraft } from "@/components/meeting-timetable";
import { PERMISSION_OPTIONS, resolvePermissions } from "@/lib/permissions";
import { formatTimeRange, meetingTimeError, sortMeetings } from "@/lib/timetable";
import type { DepartmentMemberRoleValue, DepartmentView, MemberView, PermissionValue, ProgramView } from "@/lib/types";

type Account = { id: string; name: string; email: string };
type MemberForm = {
  userId: string;
  role: DepartmentMemberRoleValue;
  title: string;
  reportsToId: string;
  sortOrder: number;
  permissions: PermissionValue[];
};

function defaultsFor(role: DepartmentMemberRoleValue): PermissionValue[] {
  return resolvePermissions(role) as PermissionValue[];
}

function initials(name: string) {
  return name.split(" ").map((part) => part[0]).slice(0, 2).join("");
}

export function DepartmentProfile({
  department,
  members,
  accounts,
  programs,
  canManage,
  canAssign,
  canArchive,
}: {
  department: DepartmentView;
  members: MemberView[];
  accounts: Account[];
  programs: ProgramView[];
  canManage: boolean;
  canAssign: boolean;
  canArchive: boolean;
}) {
  const router = useRouter();
  const sortedMeetings = useMemo(() => sortMeetings(department.meetings), [department.meetings]);
  const leaders = useMemo(() => members.filter((member) => member.role !== "MEMBER"), [members]);

  // Brief profile / edit modal state
  const [editOpen, setEditOpen] = useState(false);
  const [details, setDetails] = useState(department);
  const [meetingDrafts, setMeetingDrafts] = useState<MeetingDraft[]>(() => toMeetingDrafts(department.meetings));
  const [detailError, setDetailError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dangerBusy, setDangerBusy] = useState("");

  // Personnel modal state
  const [memberOpen, setMemberOpen] = useState(false);
  const [editing, setEditing] = useState<MemberView | null>(null);
  const [form, setForm] = useState<MemberForm>({ userId: "", role: "MEMBER", title: "", reportsToId: "", sortOrder: 0, permissions: defaultsFor("MEMBER") });
  const [memberError, setMemberError] = useState("");
  const [memberBusy, setMemberBusy] = useState(false);

  const assignedIds = new Set(members.map((member) => member.userId));
  const available = accounts.filter((account) => !assignedIds.has(account.id) || account.id === editing?.userId);

  function openEdit() {
    setDetails(department);
    setMeetingDrafts(toMeetingDrafts(department.meetings));
    setDetailError("");
    setEditOpen(true);
  }
  function closeEdit() {
    setEditOpen(false);
    setDetailError("");
    setSaved(false);
  }

  async function saveDetails(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setDetailError("");
    const timeError = meetingTimeError(meetingDrafts);
    if (timeError) { setDetailError(timeError); setSaving(false); return; }
    setSaved(false);
    try {
      const response = await fetch(`/api/departments/${department.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...details, meetings: toMeetingPayload(meetingDrafts) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save department");
      setDetails(data.department);
      if (data.department.meetings) setMeetingDrafts(toMeetingDrafts(data.department.meetings));
      setEditOpen(false);
      setSaved(true);
      router.refresh();
    } catch (reason) {
      setDetailError(reason instanceof Error ? reason.message : "Unable to save department");
    } finally {
      setSaving(false);
    }
  }

  function openAdd() {
    setEditing(null);
    setForm({ userId: "", role: "MEMBER", title: "", reportsToId: "", sortOrder: members.length, permissions: defaultsFor("MEMBER") });
    setMemberError("");
    setMemberOpen(true);
  }
  function openEditMember(member: MemberView) {
    setEditing(member);
    setForm({
      userId: member.userId,
      role: member.role,
      title: member.title || "",
      reportsToId: member.reportsToId || "",
      sortOrder: member.sortOrder,
      permissions: member.permissions.map((item) => item.permission as PermissionValue),
    });
    setMemberError("");
    setMemberOpen(true);
  }
  function setRole(role: DepartmentMemberRoleValue) {
    setForm((current) => ({ ...current, role, permissions: editing ? current.permissions : defaultsFor(role) }));
  }
  function resetPermissions() {
    setForm((current) => ({ ...current, permissions: defaultsFor(current.role) }));
  }
  function togglePermission(permission: PermissionValue) {
    if (permission === "VIEW_DEPARTMENT") return;
    setForm((current) => ({
      ...current,
      permissions: current.permissions.includes(permission)
        ? current.permissions.filter((item) => item !== permission)
        : [...current.permissions, permission],
    }));
  }
  async function saveMember(event: React.FormEvent) {
    event.preventDefault();
    setMemberBusy(true);
    setMemberError("");
    try {
      const url = editing ? `/api/departments/${department.id}/members/${editing.id}` : `/api/departments/${department.id}/members`;
      const response = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, title: form.title || null, reportsToId: form.reportsToId || null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save assignment");
      setMemberOpen(false);
      router.refresh();
    } catch (reason) {
      setMemberError(reason instanceof Error ? reason.message : "Unable to save assignment");
    } finally {
      setMemberBusy(false);
    }
  }
  async function removeMember(member: MemberView) {
    if (!window.confirm(`Remove ${member.user.name} from ${department.name}?`)) return;
    setMemberError("");
    const response = await fetch(`/api/departments/${department.id}/members/${member.id}`, { method: "DELETE" });
    const data = await response.json();
    if (!response.ok) { setMemberError(data.error || "Unable to remove member"); return; }
    router.refresh();
  }

  async function archiveDepartment() {
    if (!window.confirm("Archive this department? It will be hidden from active views, and existing programs are retained.")) return;
    setDangerBusy("archive");
    setDetailError("");
    try {
      const response = await fetch(`/api/departments/${department.id}?archive=1`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to archive department");
      router.push("/departments");
      router.refresh();
    } catch (reason) {
      setDetailError(reason instanceof Error ? reason.message : "Unable to archive department");
    } finally {
      setDangerBusy("");
    }
  }
  async function deleteDepartment() {
    if (!window.confirm(`Permanently delete "${department.name}"? Its timetable and memberships will be removed. Programs will be kept as church-wide. This cannot be undone.`)) return;
    setDangerBusy("delete");
    setDetailError("");
    try {
      const response = await fetch(`/api/departments/${department.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to delete department");
      router.push("/departments");
      router.refresh();
    } catch (reason) {
      setDetailError(reason instanceof Error ? reason.message : "Unable to delete department");
    } finally {
      setDangerBusy("");
    }
  }

  return <>
    <div className="page-header">
      <div>
        <Link className="text-link" href="/departments" style={{ marginBottom: 10 }}><ArrowLeft size={13} />All departments</Link>
      </div>
      <div className="header-actions">
        {canArchive && <>
          <a className="button button-secondary button-small" href={`/api/reports/departments?format=pdf&departmentId=${department.id}`}><FileDown size={14} />PDF report</a>
          <a className="button button-secondary button-small" href={`/api/reports/departments?format=xlsx&departmentId=${department.id}`}><FileSpreadsheet size={14} />Excel</a>
        </>}
        {canAssign && <button className="button button-primary" onClick={openAdd}><UserPlus size={15} />Assign person</button>}
      </div>
    </div>

    <section className="card profile-banner" style={{ marginBottom: 20 }}>
      <span className="department-icon" style={{ background: department.color }}><Building2 size={25} /></span>
      <div style={{ flex: 1 }}>
        <h1>{department.name}</h1>
        <p>{department.description || "Church department"}</p>
      </div>
      {!department.isActive && <span className="badge badge-archived">Archived</span>}
    </section>
    {saved && <div className="notice success">Department profile saved.</div>}
    {detailError && !editOpen && <div className="notice danger">{detailError}</div>}

    <div className="profile-columns">
      <div className="stack">
        <section className="card">
          <div className="card-header">
            <div><h2>Department profile</h2><p>A brief overview - edit to update the details or timetable</p></div>
            {canManage && <button className="button button-secondary button-small" onClick={openEdit}><Edit3 size={14} />Edit</button>}
          </div>
          <div className="card-body">
            {!department.isActive && <div className="notice warning" style={{ marginBottom: 16 }}>This department is archived. It is hidden from active lists and cannot receive new members until reactivated.</div>}
            <div className="brief-grid">
              <div className="brief-item">
                <small><MapPin size={12} /> Location</small>
                <strong>{department.location || "Not set"}</strong>
              </div>
              <div className="brief-item">
                <small><CalendarClock size={12} /> Weekly meetings</small>
                <strong>{sortedMeetings.length ? `${sortedMeetings.length} scheduled` : "Not set"}</strong>
              </div>
              <div className="brief-item">
                <small><Users size={12} /> People assigned</small>
                <strong>{members.length} {members.length === 1 ? "person" : "people"} · {leaders.length} {leaders.length === 1 ? "leader" : "leaders"}</strong>
              </div>
              <div className="brief-item">
                <small>Department colour</small>
                <strong><span className="department-dot" style={{ background: department.color }} />{department.color}</strong>
              </div>
            </div>
            <div className="brief-section">
              <h3>Description</h3>
              <p>{department.description || "No description has been added yet."}</p>
            </div>
            <div className="brief-section">
              <h3>Vision & purpose</h3>
              <p>{department.vision || "No vision or purpose statement has been added yet."}</p>
            </div>
            {canManage && <div className="form-actions" style={{ justifyContent: "flex-start" }}>
              <button className="button button-secondary button-small" onClick={openEdit}><Edit3 size={14} />Edit department</button>
            </div>}
          </div>
        </section>

        <section className="card">
          <div className="card-header"><div><h2>Personnel & leadership</h2><p>{members.length} assigned {members.length === 1 ? "person" : "people"}</p></div><Users size={17} /></div>
          {memberError && !memberOpen && <div className="card-body" style={{ paddingBottom: 0 }}><div className="notice danger">{memberError}</div></div>}
          {members.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Person</th><th>Department role</th><th>Reports to</th><th>Permissions</th>{canAssign && <th />}</tr></thead>
                <tbody>
                  {members.map((member) => {
                    const leader = members.find((item) => item.id === member.reportsToId);
                    return (
                      <tr key={member.id}>
                        <td><div className="member-cell"><span className="avatar">{initials(member.user.name)}</span><span className="cell-title"><span><strong>{member.user.name}</strong><small>{member.user.email}</small></span></span></div></td>
                        <td><strong>{member.role.replaceAll("_", " ")}</strong>{member.title && <div className="item-content"><small>{member.title}</small></div>}</td>
                        <td>{leader?.user.name || "Department lead"}</td>
                        <td><div className="permission-list">{member.permissions.map((permission) => <span className="permission-chip" key={permission.permission}>{PERMISSION_OPTIONS.find((option) => option.value === permission.permission)?.label || permission.permission}</span>)}</div></td>
                        {canAssign && <td><div className="table-actions"><button className="icon-button" onClick={() => openEditMember(member)} aria-label={`Edit ${member.user.name}`}><Edit3 size={14} /></button><button className="icon-button" onClick={() => removeMember(member)} aria-label={`Remove ${member.user.name}`}><Trash2 size={14} /></button></div></td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state"><Users size={23} /><h3>No personnel assigned</h3><p>Assign an existing church account to this department.</p>{canAssign && <button className="button button-primary" onClick={openAdd}><UserPlus size={15} />Assign first person</button>}</div>
          )}
        </section>

        <section className="card">
          <div className="card-header"><div><h2>Department programs</h2><p>Recent and upcoming service plans</p></div><Link className="text-link" href="/programs">View all</Link></div>
          {programs.map((program) => <Link className="list-row" href={`/programs/${program.id}`} key={program.id}><CalendarDays size={17} /><div className="list-main"><strong>{program.title}</strong><span>{formatDate(program.serviceDate)} · {program.startTime}</span></div><StatusBadge status={program.status} /></Link>)}
          {!programs.length && <div className="empty-state"><CalendarDays size={23} /><h3>No programs yet</h3><p>Programs assigned to this department will appear here.</p></div>}
        </section>
      </div>

      <aside className="stack">
        <section className="card"><div className="card-header"><div><h2>At a glance</h2></div></div><div className="card-body info-list"><div className="info-item"><small>Weekly meetings</small><strong>{department.meetings.length ? `${department.meetings.length} scheduled` : "Not set"}</strong></div><div className="info-item"><small>Location</small><strong>{department.location || "Not set"}</strong></div><div className="info-item"><small>Leadership</small><strong>{leaders.length} assigned</strong></div></div></section>
        <section className="card"><div className="card-header"><div><h2>Weekly timetable</h2><p>Days and times this department meets</p></div><CalendarClock size={17} /></div><div className="card-body">{sortedMeetings.length ? <div className="timetable-list">{sortedMeetings.map((meeting) => <div className="timetable-entry" key={meeting.id}><span className="timetable-day-pill">{meeting.day.slice(0, 3)}</span><div><strong>{formatTimeRange(meeting.startTime, meeting.endTime)}</strong>{(meeting.label || meeting.location) && <small>{[meeting.label, meeting.location].filter(Boolean).join(" · ")}</small>}</div></div>)}</div> : <p style={{ color: "var(--muted)", fontSize: 11, margin: 0 }}>No meeting times added yet.</p>}</div></section>
        <section className="card"><div className="card-header"><div><h2>Leadership</h2><p>Department leads and co-leads</p></div></div><div className="card-body">{leaders.map((leader) => <div className="member-cell" key={leader.id} style={{ marginBottom: 13 }}><span className="avatar">{initials(leader.user.name)}</span><div><strong style={{ fontSize: 12 }}>{leader.user.name}</strong><div className="item-content"><small>{leader.title || leader.role.replaceAll("_", " ")}</small></div></div></div>)}{!leaders.length && <p style={{ color: "var(--muted)", fontSize: 11 }}>No leaders assigned yet.</p>}</div></section>
        {canArchive && <section className="card">
          <div className="card-header"><div><h2>Department administration</h2><p>Archive or permanently remove this department</p></div></div>
          <div className="card-body">
            <p className="field-help" style={{ marginBottom: 12 }}>Archiving hides the department while keeping its history. Deleting removes its timetable and memberships permanently; programs are kept as church-wide.</p>
            <div className="danger-actions">
              {department.isActive && <button className="button button-secondary button-small" onClick={archiveDepartment} disabled={Boolean(dangerBusy)}><Archive size={13} />{dangerBusy === "archive" ? "Archiving…" : "Archive department"}</button>}
              <button className="button button-danger button-small" onClick={deleteDepartment} disabled={Boolean(dangerBusy)}><Trash2 size={13} />{dangerBusy === "delete" ? "Deleting…" : "Delete permanently"}</button>
            </div>
          </div>
        </section>}
      </aside>
    </div>

    <Modal open={editOpen} onClose={closeEdit} title="Edit department" description="Update the profile, vision, colour, and weekly meeting timetable." wide>
      <form onSubmit={saveDetails}>
        {detailError && <div className="form-error">{detailError}</div>}
        <div className="form-grid">
          <div className="field"><label>Name</label><input required value={details.name} onChange={(event) => setDetails({ ...details, name: event.target.value })} /></div>
          <div className="field"><label>Location</label><input value={details.location || ""} onChange={(event) => setDetails({ ...details, location: event.target.value })} /></div>
          <div className="field span-2"><label>Description</label><textarea rows={2} value={details.description || ""} onChange={(event) => setDetails({ ...details, description: event.target.value })} /></div>
          <div className="field span-2"><label>Vision or purpose</label><textarea rows={4} value={details.vision || ""} onChange={(event) => setDetails({ ...details, vision: event.target.value })} /></div>
          <div className="span-2"><TimetableEditor meetings={meetingDrafts} onChange={(next) => { setMeetingDrafts(next); }} /></div>
          <div className="field"><label>Colour</label><input type="color" value={details.color} onChange={(event) => setDetails({ ...details, color: event.target.value })} /></div>
        </div>
        <div className="form-actions">
          <button type="button" className="button button-secondary" onClick={closeEdit}>Cancel</button>
          <button className="button button-primary" disabled={saving}><Save size={14} />{saving ? "Saving…" : "Save profile"}</button>
        </div>
      </form>
    </Modal>

    <Modal open={memberOpen} onClose={() => setMemberOpen(false)} title={editing ? "Edit personnel assignment" : "Assign a person"} description="Department permissions apply only within this department." wide>
      <form onSubmit={saveMember}>
        {memberError && <div className="form-error">{memberError}</div>}
        <div className="form-grid">
          <div className="field span-2"><label>Church account</label><select required value={form.userId} disabled={Boolean(editing)} onChange={(event) => setForm({ ...form, userId: event.target.value })}><option value="">Select an account</option>{available.map((account) => <option value={account.id} key={account.id}>{account.name} — {account.email}</option>)}</select></div>
          <div className="field"><label>Department role</label><select value={form.role} onChange={(event) => setRole(event.target.value as DepartmentMemberRoleValue)}><option value="MEMBER">Member</option><option value="CO_LEADER">Co-leader</option><option value="LEADER">Leader</option></select></div>
          <div className="field"><label>Position / title</label><input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Music Director" /></div>
          <div className="field"><label>Reports to</label><select value={form.reportsToId} onChange={(event) => setForm({ ...form, reportsToId: event.target.value })}><option value="">Department lead</option>{leaders.filter((leader) => leader.id !== editing?.id).map((leader) => <option value={leader.id} key={leader.id}>{leader.user.name} · {leader.role.replaceAll("_", " ")}</option>)}</select></div>
          <div className="field"><label>Display order</label><input type="number" min={0} value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: Number(event.target.value) })} /></div>
          <div className="span-2">
            <div className="permissions-header">
              <span className="field-label">Department-specific permissions</span>
              <button type="button" className="button button-ghost button-small" onClick={resetPermissions}>Reset to role defaults</button>
            </div>
            <div className="checkbox-grid" style={{ marginTop: 7 }}>
              {PERMISSION_OPTIONS.map((permission) => (
                <label className="check-card" key={permission.value}>
                  <input type="checkbox" checked={form.permissions.includes(permission.value)} disabled={permission.value === "VIEW_DEPARTMENT"} onChange={() => togglePermission(permission.value)} />
                  <span>{permission.label}<small>{permission.help}</small></span>
                </label>
              ))}
            </div>
          </div>
        </div>
        <div className="form-actions">
          <button type="button" className="button button-secondary" onClick={() => setMemberOpen(false)}>Cancel</button>
          <button className="button button-primary" disabled={memberBusy}>{memberBusy ? "Saving…" : editing ? "Save assignment" : "Assign person"}</button>
        </div>
      </form>
    </Modal>
  </>;
}
