"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CalendarDays, ChevronRight, Plus, Search } from "lucide-react";
import { Modal } from "@/components/modal";
import { EmptyState, formatDate } from "@/components/ui";
import { StatusBadge } from "@/components/ui";
import { STATUS_LABELS, type DepartmentOption, type ProgramView } from "@/lib/types";

const statuses = ["ALL", "DRAFT", "PENDING_APPROVAL", "APPROVED", "PUBLISHED", "ARCHIVED"] as const;

export function ProgramsView({ programs, departments, canCreate, initialNew }: { programs: ProgramView[]; departments: DepartmentOption[]; canCreate: boolean; initialNew: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<(typeof statuses)[number]>("ALL");
  const [createOpen, setCreateOpen] = useState(initialNew);
  const filtered = useMemo(() => programs.filter((program) => (status === "ALL" || program.status === status) && `${program.title} ${program.department?.name || ""}`.toLowerCase().includes(query.toLowerCase())), [programs, query, status]);
  return <>
    <div className="filters-bar"><div className="search-box"><Search size={16} /><input className="input" aria-label="Search programs" placeholder="Search by title or department…" value={query} onChange={(event) => setQuery(event.target.value)} /></div><select className="select select-compact" aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>{statuses.map((value) => <option value={value} key={value}>{value === "ALL" ? "All statuses" : STATUS_LABELS[value]}</option>)}</select>{canCreate && <button className="button button-primary" onClick={() => setCreateOpen(true)}><Plus size={16} />New program</button>}</div>
    <section className="card">{filtered.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>Program</th><th>Service</th><th>Status</th><th>Run sheet</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{filtered.map((program) => <tr key={program.id}><td><Link className="cell-title" href={`/programs/${program.id}`}><span className="date-tile"><strong>{program.serviceDate.slice(8, 10)}</strong><small>{new Date(`${program.serviceDate}T00:00:00Z`).toLocaleString("en-GB", { month: "short", timeZone: "UTC" })}</small></span><span><strong>{program.title}</strong><small>{program.department?.name || "Church-wide"} · by {program.createdBy.name}</small></span></Link></td><td><strong>{formatDate(program.serviceDate)}</strong><div className="item-content"><small>{program.startTime}{program.location ? ` · ${program.location}` : ""}</small></div></td><td><StatusBadge status={program.status} /></td><td><span className="item-duration">{program.items.length} items</span><div className="item-content"><small>{program.items.reduce((total, item) => total + item.durationMinutes, 0)} min total</small></div></td><td><Link className="icon-button" href={`/programs/${program.id}`} aria-label={`Open ${program.title}`}><ChevronRight size={17} /></Link></td></tr>)}</tbody></table></div> : <EmptyState icon={<CalendarDays size={23} />} title={query || status !== "ALL" ? "No matching programs" : "Start your first program"} description={query || status !== "ALL" ? "Try a different search or status filter." : "Build an ordered service plan, submit it for approval, and publish it to your team."} action={canCreate ? <button className="button button-primary" onClick={() => setCreateOpen(true)}><Plus size={16} />New program</button> : undefined} />}</section>
    {canCreate && <NewProgramModal open={createOpen} onClose={() => setCreateOpen(false)} departments={departments} onCreated={(id) => router.push(`/programs/${id}`)} />}
  </>;
}

function NewProgramModal({ open, onClose, departments, onCreated }: { open: boolean; onClose: () => void; departments: DepartmentOption[]; onCreated: (id: string) => void }) {
  const today = new Date(); today.setDate(today.getDate() + 7);
  const [form, setForm] = useState({ title: "", serviceDate: today.toISOString().slice(0, 10), startTime: "09:00", location: "", departmentId: departments[0]?.id || "", description: "" });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/programs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, departmentId: form.departmentId || null }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Unable to create program"); onCreated(data.program.id);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to create program"); setBusy(false); }
  }
  return <Modal open={open} onClose={onClose} title="Create a program" description="Start with the service details. You can build the run sheet next." wide><form onSubmit={submit}>{error && <div className="form-error">{error}</div>}<div className="form-grid"><div className="field span-2"><label htmlFor="program-title">Program title</label><input id="program-title" required minLength={2} placeholder="e.g. Sunday Celebration Service" value={form.title} onChange={(event) => update("title", event.target.value)} /></div><div className="field"><label htmlFor="service-date">Service date</label><input id="service-date" type="date" required value={form.serviceDate} onChange={(event) => update("serviceDate", event.target.value)} /></div><div className="field"><label htmlFor="start-time">Start time</label><input id="start-time" type="time" required value={form.startTime} onChange={(event) => update("startTime", event.target.value)} /></div><div className="field"><label htmlFor="department">Department</label><select id="department" value={form.departmentId} onChange={(event) => update("departmentId", event.target.value)}><option value="">Church-wide / no department</option>{departments.map((department) => <option value={department.id} key={department.id}>{department.name}</option>)}</select></div><div className="field"><label htmlFor="location">Location</label><input id="location" placeholder="Main sanctuary" value={form.location} onChange={(event) => update("location", event.target.value)} /></div><div className="field span-2"><label htmlFor="description">Description</label><textarea id="description" rows={3} placeholder="Optional service theme or notes" value={form.description} onChange={(event) => update("description", event.target.value)} /></div></div><div className="form-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? "Creating…" : "Create program"}</button></div></form></Modal>;
}
