"use client";
import { useState } from "react";
import { BookUser, Building2, CalendarDays, FileDown, FileSpreadsheet, Users } from "lucide-react";
import { REGISTRY_PERIODS, REGISTRY_PERIOD_LABELS, type RegistryPeriod } from "@/lib/registry-analysis";

type Counts = { departments: number; programs: number; users: number; contacts: number };

function DownloadButtons({ base }: { base: string }) {
  return (
    <div className="report-actions">
      <a className="button button-primary button-small" href={`${base}${base.includes("?") ? "&" : "?"}format=pdf`}><FileDown size={14} />Download PDF</a>
      <a className="button button-secondary button-small" href={`${base}${base.includes("?") ? "&" : "?"}format=xlsx`}><FileSpreadsheet size={14} />Download Excel</a>
    </div>
  );
}

export function ReportsView({ counts }: { counts: Counts }) {
  const [period, setPeriod] = useState<RegistryPeriod>("monthly");
  const [reportDate, setReportDate] = useState(() => new Date().toISOString().slice(0, 10));
  const registryBase = `/api/reports/registry?period=${period}${reportDate ? `&date=${reportDate}` : ""}`;

  return (
    <>
      <div className="report-grid">
        <section className="card report-card">
          <div className="card-header">
            <div><h2>Departments report</h2><p>{counts.departments} department{counts.departments === 1 ? "" : "s"} on record</p></div>
            <span className="report-icon"><Building2 size={20} /></span>
          </div>
          <div className="card-body">
            <p className="report-description">A full overview of every department: profile details, weekly timetables, personnel and leadership counts, programs, and analysis of active teams, team sizes, and departments without leadership or timetables.</p>
            <ul className="report-list">
              <li>Summary metrics and written analysis</li>
              <li>Department overview and people/program breakdown</li>
              <li>Excel sheets: Summary, Departments, Meetings, Analysis</li>
            </ul>
            <DownloadButtons base="/api/reports/departments" />
          </div>
        </section>

        <section className="card report-card">
          <div className="card-header">
            <div><h2>Programs report</h2><p>{counts.programs} program{counts.programs === 1 ? "" : "s"} on record</p></div>
            <span className="report-icon"><CalendarDays size={20} /></span>
          </div>
          <div className="card-body">
            <p className="report-description">Workflow and schedule analysis of service programs: status mix (draft, pending approval, approved, published, archived), publication rate, upcoming services, department activity, and run-sheet size.</p>
            <ul className="report-list">
              <li>Status and department breakdowns with analysis</li>
              <li>Complete program register with service dates</li>
              <li>Excel sheets: Summary, Programs, Status analysis, Department analysis</li>
            </ul>
            <DownloadButtons base="/api/reports/programs" />
          </div>
        </section>

        <section className="card report-card">
          <div className="card-header">
            <div><h2>Users report</h2><p>{counts.users} account{counts.users === 1 ? "" : "s"} on record</p></div>
            <span className="report-icon"><Users size={20} /></span>
          </div>
          <div className="card-body">
            <p className="report-description">Account, role, and access analysis: active/inactive accounts, church-wide role distribution, sign-in activity, department membership, and the exact custom privileges granted to leaders and members in every department.</p>
            <ul className="report-list">
              <li>Account register and access-role analysis</li>
              <li>Accounts by department and detailed privilege grants</li>
              <li>Excel sheets: Summary, Users, Department analysis, Access grants</li>
            </ul>
            <DownloadButtons base="/api/reports/users" />
          </div>
        </section>

        <section className="card report-card">
          <div className="card-header">
            <div><h2>Church registry contact book</h2><p>{counts.contacts} contact{counts.contacts === 1 ? "" : "s"} in the database</p></div>
            <span className="report-icon"><BookUser size={20} /></span>
          </div>
          <div className="card-body">
            <p className="report-description">PDF report with weekly, monthly, quarterly, annual, or all-time analysis - new contacts, growth against the previous period, gender split, churches, residences, activity by interval, and the full contact list. Excel includes the database and analysis sheets.</p>
            <div className="filters-bar" style={{ marginBottom: 12 }}>
              <div className="field">
                <label htmlFor="reports-registry-period">Analysis period</label>
                <select id="reports-registry-period" value={period} onChange={(event) => setPeriod(event.target.value as RegistryPeriod)}>
                  {REGISTRY_PERIODS.map((value) => <option value={value} key={value}>{REGISTRY_PERIOD_LABELS[value]}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="reports-registry-date">Report date</label>
                <input id="reports-registry-date" type="date" value={reportDate} onChange={(event) => setReportDate(event.target.value)} />
              </div>
            </div>
            <DownloadButtons base={registryBase} />
          </div>
        </section>
      </div>
      <div className="notice" style={{ marginTop: 4 }}>
        Downloads are generated on the server as formatted PDF and Excel files. Department leaders can also download a report for a department they manage from that department&apos;s page; the church registry report is available to all signed-in users from the registry page.
      </div>
    </>
  );
}
