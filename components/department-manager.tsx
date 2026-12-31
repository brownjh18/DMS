"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Building2, Clock3, Plus, Users } from "lucide-react";
import { Modal } from "@/components/modal";
import { TimetableEditor, toMeetingPayload, type MeetingDraft } from "@/components/meeting-timetable";
import { meetingTimeError, shortDay, sortMeetings } from "@/lib/timetable";
import type { DepartmentView } from "@/lib/types";

type DepartmentCard = DepartmentView & { _count: { members: number; programs: number } };

export function DepartmentManager({ departments, canCreate }: { departments: DepartmentCard[]; canCreate: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return <>
    {canCreate && departments.length > 0 && <div className="header-actions" style={{ justifyContent: "flex-end", marginBottom: 16 }}><button className="button button-primary" onClick={() => setOpen(true)}><Plus size={15} />Create department</button></div>}
    <div className="department-grid">
      {departments.map((department) => {
        const meetings = sortMeetings(department.meetings);
        return (
          <Link className="card department-card" href={`/departments/${department.id}`} key={department.id}>
            <div className="department-card-top"><span className="department-icon" style={{ background: department.color }}><Building2 size={20} /></span>{!department.isActive && <span className="badge badge-archived">Archived</span>}</div>
            <h2>{department.name}</h2>
            <p>{department.description || "No department description yet."}</p>
            <div className="department-card-timetable" aria-label="Meeting timetable">
              {meetings.length ? meetings.slice(0, 4).map((meeting) => (
                <span className="timetable-chip" key={meeting.id}><Clock3 size={11} />{shortDay(meeting.day)} {meeting.startTime}{meeting.endTime ? `–${meeting.endTime}` : ""}</span>
              )) : <span className="timetable-chip timetable-chip-muted"><Clock3 size={11} />No meeting times</span>}
              {meetings.length > 4 && <span className="timetable-chip">+{meetings.length - 4} more</span>}
            </div>
            <div className="department-card-footer"><span><Users size={13} /> {department._count.members} members</span><span>{department._count.programs} programs <ArrowRight size={12} /></span></div>
          </Link>
        );
      })}
      {!departments.length && (
        <div className="card department-card" style={{ gridColumn: "1/-1" }}>
          <div className="empty-state">
            <Building2 size={25} />
            <h3>No departments yet</h3>
            <p>Create your first department to organise people, permissions, and programs.</p>
            {canCreate && <button className="button button-primary" onClick={() => setOpen(true)}><Plus size={15} />Create department</button>}
          </div>
        </div>
      )}
    </div>
    <NewDepartment open={open} onClose={() => setOpen(false)} onCreated={() => { setOpen(false); router.refresh(); }} />
  </>;
}

function NewDepartment({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const emptyForm = { name: "", description: "", vision: "", location: "", color: "#4f46e5" };
  const [form, setForm] = useState(emptyForm);
  const [meetings, setMeetings] = useState<MeetingDraft[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const timeError = meetingTimeError(meetings);
    if (timeError) { setError(timeError); return; }
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, meetings: toMeetingPayload(meetings) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to create department");
      setForm(emptyForm);
      setMeetings([]);
      onCreated();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to create department");
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Create a department" description="Add a church team and define its basic profile and meeting timetable." wide>
      <form onSubmit={submit}>
        {error && <div className="form-error">{error}</div>}
        <div className="form-grid">
          <div className="field span-2"><label>Department name</label><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Worship Ministry" /></div>
          <div className="field span-2"><label>Description</label><textarea rows={2} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></div>
          <div className="field span-2"><label>Vision or purpose</label><textarea rows={3} value={form.vision} onChange={(event) => setForm({ ...form, vision: event.target.value })} /></div>
          <div className="field"><label>Location</label><input value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="e.g. Main sanctuary" /></div>
          <div className="field"><label>Colour</label><input type="color" value={form.color} onChange={(event) => setForm({ ...form, color: event.target.value })} /></div>
          <div className="span-2"><TimetableEditor meetings={meetings} onChange={setMeetings} /></div>
        </div>
        <div className="form-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? "Creating…" : "Create department"}</button></div>
      </form>
    </Modal>
  );
}
