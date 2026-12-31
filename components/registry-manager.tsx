"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { BookUser, Download, Edit3, FileDown, FileSpreadsheet, Plus, Search, Trash2, Users } from "lucide-react";
import { Modal } from "@/components/modal";
import { formatDate } from "@/components/ui";
import { REGISTRY_PERIODS, REGISTRY_PERIOD_LABELS, type RegistryPeriod } from "@/lib/registry-analysis";
import type { RegistryContactView, RegistryGender } from "@/lib/types";

const GENDER_LABELS: Record<RegistryGender, string> = { MALE: "Male", FEMALE: "Female", OTHER: "Other" };
type ContactForm = { name: string; contact: string; residence: string; church: string; gender: RegistryGender; notes: string };
const emptyForm: ContactForm = { name: "", contact: "", residence: "", church: "", gender: "MALE", notes: "" };

export function RegistryManager({ contacts, canManage }: { contacts: RegistryContactView[]; canManage: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [genderFilter, setGenderFilter] = useState<"ALL" | RegistryGender>("ALL");
  const [period, setPeriod] = useState<RegistryPeriod>("monthly");
  const [reportDate, setReportDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RegistryContactView | null>(null);
  const [form, setForm] = useState<ContactForm>(emptyForm);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const stats = useMemo(() => {
    const male = contacts.filter((contact) => contact.gender === "MALE").length;
    const female = contacts.filter((contact) => contact.gender === "FEMALE").length;
    const other = contacts.length - male - female;
    const churches = new Set(contacts.map((contact) => contact.church.trim().toLowerCase())).size;
    const residences = new Set(contacts.map((contact) => contact.residence.trim().toLowerCase())).size;
    return { male, female, other, churches, residences };
  }, [contacts]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return contacts.filter((contact) => {
      if (genderFilter !== "ALL" && contact.gender !== genderFilter) return false;
      if (!needle) return true;
      return `${contact.name} ${contact.contact} ${contact.residence} ${contact.church}`.toLowerCase().includes(needle);
    });
  }, [contacts, query, genderFilter]);

  const reportBase = `/api/reports/registry?period=${period}${reportDate ? `&date=${reportDate}` : ""}`;

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setError("");
    setModalOpen(true);
  }
  function openEdit(contact: RegistryContactView) {
    setEditing(contact);
    setForm({ name: contact.name, contact: contact.contact, residence: contact.residence, church: contact.church, gender: contact.gender, notes: contact.notes || "" });
    setError("");
    setModalOpen(true);
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(editing ? `/api/registry/${editing.id}` : "/api/registry", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, notes: form.notes || null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save contact");
      setModalOpen(false);
      setMessage(editing ? "Registry contact updated." : "Registry contact added.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save contact");
    } finally {
      setBusy(false);
    }
  }
  async function remove(contact: RegistryContactView) {
    if (!window.confirm(`Delete ${contact.name} from the church registry contact book? This cannot be undone.`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/registry/${contact.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to delete contact");
      setMessage(`${contact.name} was removed from the registry.`);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to delete contact");
    } finally {
      setBusy(false);
    }
  }

  return <>
    {message && <div className="notice success" style={{ marginBottom: 16 }}>{message}</div>}
    {error && !modalOpen && <div className="notice danger" style={{ marginBottom: 16 }}>{error}</div>}

    <div className="stats-grid" style={{ marginBottom: 20 }}>
      <div className="stat-card"><div className="stat-card-top"><span>Total contacts</span><BookUser size={16} /></div><div className="stat-value">{contacts.length}</div><p>Names in the contact book</p></div>
      <div className="stat-card"><div className="stat-card-top"><span>Male</span><Users size={16} /></div><div className="stat-value">{stats.male}</div><p>Male contacts</p></div>
      <div className="stat-card"><div className="stat-card-top"><span>Female</span><Users size={16} /></div><div className="stat-value">{stats.female}</div><p>Female contacts</p></div>
      <div className="stat-card"><div className="stat-card-top"><span>Churches / places</span><Users size={16} /></div><div className="stat-value">{stats.churches} / {stats.residences}</div><p>{stats.other} other gender record{stats.other === 1 ? "" : "s"}</p></div>
    </div>

    <section className="card" style={{ marginBottom: 20 }}>
      <div className="card-header">
        <div><h2>Download registry reports</h2><p>PDF report with period analysis (weekly, monthly, quarterly, annual, or all time) and Excel workbook with the full database.</p></div>
        <Download size={18} />
      </div>
      <div className="card-body">
        <div className="filters-bar registry-report-bar">
          <div className="field">
            <label htmlFor="registry-period">Analysis period</label>
            <select id="registry-period" value={period} onChange={(event) => setPeriod(event.target.value as RegistryPeriod)}>
              {REGISTRY_PERIODS.map((value) => <option value={value} key={value}>{REGISTRY_PERIOD_LABELS[value]}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="registry-report-date">Report date</label>
            <input id="registry-report-date" type="date" value={reportDate} onChange={(event) => setReportDate(event.target.value)} />
          </div>
          <div className="registry-report-buttons">
            <a className="button button-primary" href={`${reportBase}&format=pdf`}><FileDown size={15} />Download PDF report</a>
            <a className="button button-secondary" href={`${reportBase}&format=xlsx`}><FileSpreadsheet size={15} />Download Excel</a>
          </div>
        </div>
        <p className="field-help" style={{ marginTop: 10 }}>The PDF includes a period summary, growth analysis, gender and residence breakdowns, activity by interval, and the full contact list. Excel includes separate analysis and contact sheets.</p>
      </div>
    </section>

    <section className="card">
      <div className="card-header">
        <div><h2>Church registry contact book</h2><p>{filtered.length} of {contacts.length} contacts shown{canManage ? "" : " · view only"}</p></div>
        {canManage && <button className="button button-primary" onClick={openCreate}><Plus size={15} />Add contact</button>}
      </div>
      <div className="card-body" style={{ paddingBottom: 0 }}>
        <div className="filters-bar" style={{ marginBottom: 16 }}>
          <div className="search-box"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, contact, residence, or church" aria-label="Search registry contacts" /></div>
          <select className="select-compact" value={genderFilter} onChange={(event) => setGenderFilter(event.target.value as "ALL" | RegistryGender)} aria-label="Filter by gender">
            <option value="ALL">All genders</option>
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
            <option value="OTHER">Other</option>
          </select>
        </div>
      </div>
      {filtered.length ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Contact</th><th>Place of residence</th><th>Church</th><th>Gender</th><th>Registered</th>{canManage && <th />}</tr></thead>
            <tbody>
              {filtered.map((contact) => (
                <tr key={contact.id}>
                  <td><strong>{contact.name}</strong>{contact.notes && <div className="item-content"><small>{contact.notes}</small></div>}</td>
                  <td>{contact.contact}</td>
                  <td>{contact.residence}</td>
                  <td>{contact.church}</td>
                  <td><span className="badge">{GENDER_LABELS[contact.gender]}</span></td>
                  <td>{formatDate(contact.createdAt)}</td>
                  {canManage && <td><div className="table-actions"><button className="icon-button" onClick={() => openEdit(contact)} aria-label={`Edit ${contact.name}`}><Edit3 size={14} /></button><button className="icon-button" onClick={() => remove(contact)} disabled={busy} aria-label={`Delete ${contact.name}`}><Trash2 size={14} /></button></div></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <BookUser size={24} />
          <h3>{contacts.length ? "No contacts match your search" : "The contact book is empty"}</h3>
          <p>{contacts.length ? "Clear the search or choose a different gender filter." : "Add the first registry contact to begin building the church contact book."}</p>
          {canManage && !contacts.length && <button className="button button-primary" onClick={openCreate}><Plus size={15} />Add first contact</button>}
        </div>
      )}
    </section>

    <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit registry contact" : "Add registry contact"} description="Store a member or visitor's contact details in the church registry contact book." wide>
      <form onSubmit={save}>
        {error && <div className="form-error">{error}</div>}
        <div className="form-grid">
          <div className="field"><label>Full name</label><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Grace Namutebi" /></div>
          <div className="field"><label>Contact</label><input required value={form.contact} onChange={(event) => setForm({ ...form, contact: event.target.value })} placeholder="Phone number or email address" /></div>
          <div className="field"><label>Place of residence</label><input required value={form.residence} onChange={(event) => setForm({ ...form, residence: event.target.value })} placeholder="e.g. Kampala, Nakawa" /></div>
          <div className="field"><label>Church</label><input required value={form.church} onChange={(event) => setForm({ ...form, church: event.target.value })} placeholder="e.g. Grace Community Church" /></div>
          <div className="field">
            <label>Gender</label>
            <select value={form.gender} onChange={(event) => setForm({ ...form, gender: event.target.value as RegistryGender })}>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div className="field span-2"><label>Notes <span className="optional">(optional)</span></label><textarea rows={2} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Any helpful note about this contact" /></div>
        </div>
        <div className="form-actions">
          <button type="button" className="button button-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
          <button className="button button-primary" disabled={busy}>{busy ? "Saving…" : editing ? "Save contact" : "Add contact"}</button>
        </div>
      </form>
    </Modal>
  </>;
}
