import Link from "next/link";
import { ArrowRight, Building2, CalendarDays, CheckCircle2, ClipboardCheck, Clock3, Plus, UserRoundCheck, Users } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { loadAccess } from "@/lib/auth";
import { EmptyState, PageHeader, StatusBadge as Badge, formatDate } from "@/components/ui";
import { programInclude } from "@/lib/programs";
import { visibleProgramWhere } from "@/lib/program-visibility";
import { countOnlineBridges } from "@/lib/bridge-status";
import { shortDay, sortMeetings } from "@/lib/timetable";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();
  const access = await loadAccess(user.id, user.role);
  const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
  const programWhere = visibleProgramWhere(user.id, access);
  const departmentWhere = access.allDepartments ? { isActive: true } : { isActive: true, id: { in: [...access.visibleDepartmentIds] } };
  const [departments, upcomingCount, pendingCount, personnelCount, upcoming, pending, departmentList, bridgeOnline] = await Promise.all([
    db.department.count({ where: departmentWhere }),
    db.program.count({ where: { AND: [programWhere, { serviceDate: { gte: today }, status: { not: "ARCHIVED" } }] } }),
    db.program.count({ where: { AND: [programWhere, { status: "PENDING_APPROVAL" }] } }),
    db.departmentMember.count({ where: { departmentId: { in: [...access.visibleDepartmentIds] } } }),
    db.program.findMany({ where: { AND: [programWhere, { serviceDate: { gte: today }, status: { not: "ARCHIVED" } }] }, include: programInclude, orderBy: { serviceDate: "asc" }, take: 5 }),
    db.program.findMany({ where: { AND: [programWhere, { status: "PENDING_APPROVAL" }] }, include: programInclude, orderBy: { submittedAt: "asc" }, take: 4 }),
    db.department.findMany({ where: departmentWhere, include: { _count: { select: { members: true, programs: true } }, meetings: { orderBy: { createdAt: "asc" } } }, orderBy: { name: "asc" }, take: 5 }),
    countOnlineBridges(),
  ]);

  const canCreate = access.allDepartments || access.editableDepartmentIds.size > 0;
  return <>
    <PageHeader eyebrow={`${new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date())} · Church workspace`} title={`Welcome, ${user.name.split(" ")[0]}`} description="Here is the current picture of your church programmes, departments, and approvals." actions={canCreate ? <Link className="button button-primary" href="/programs?new=1"><Plus size={16} />New program</Link> : undefined} />
    <section className="stats-grid">
      <div className="stat-card"><div className="stat-card-top"><span>Active departments</span><span className="stat-icon"><Building2 size={17} /></span></div><strong className="stat-value">{departments}</strong><p className="stat-note">Across your church structure</p></div>
      <div className="stat-card"><div className="stat-card-top"><span>Upcoming programs</span><span className="stat-icon"><CalendarDays size={17} /></span></div><strong className="stat-value">{upcomingCount}</strong><p className="stat-note">Scheduled from today onwards</p></div>
      <div className="stat-card"><div className="stat-card-top"><span>Awaiting approval</span><span className="stat-icon"><ClipboardCheck size={17} /></span></div><strong className="stat-value">{pendingCount}</strong><p className="stat-note">Ready for a decision</p></div>
      <div className="stat-card"><div className="stat-card-top"><span>Department people</span><span className="stat-icon"><UserRoundCheck size={17} /></span></div><strong className="stat-value">{personnelCount}</strong><p className="stat-note">Visible personnel assignments</p></div>
    </section>
    <div className="dashboard-grid"><div className="stack"><section className="card"><div className="card-header"><div><h2>Upcoming programs</h2><p>Your next services and church gatherings</p></div><Link className="text-link" href="/programs">View all <ArrowRight size={13} /></Link></div>{upcoming.length ? upcoming.map((program) => { const date = program.serviceDate; return <Link className="list-row" href={`/programs/${program.id}`} key={program.id}><div className="date-tile"><strong>{date.getUTCDate()}</strong><small>{new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(date)}</small></div><div className="list-main"><strong>{program.title}</strong><span>{program.startTime} · {program.items.length} items{program.department ? ` · ${program.department.name}` : ""}</span></div><Badge status={program.status} /></Link>; }) : <EmptyState icon={<CalendarDays size={23} />} title="No upcoming programs" description="Create your first service plan and bring the run sheet together." action={<Link className="button button-primary button-small" href="/programs?new=1">Create a program</Link>} />}</section>
      {pending.length > 0 && <section className="card"><div className="card-header"><div><h2>Needs your attention</h2><p>Programs submitted for review</p></div><Clock3 size={17} /></div>{pending.map((program) => <Link className="list-row" key={program.id} href={`/programs/${program.id}`}><span className="stat-icon"><ClipboardCheck size={16} /></span><div className="list-main"><strong>{program.title}</strong><span>{formatDate(program.serviceDate)} · Submitted by {program.createdBy.name}</span></div><ArrowRight size={15} /></Link>)}</section>}
      </div><div className="stack"><section className="card"><div className="card-header"><div><h2>Quick actions</h2><p>Move your work forward</p></div></div><div className="card-body"><div className="quick-actions">{canCreate ? <Link className="quick-action" href="/programs?new=1"><Plus size={18} />New program</Link> : <Link className="quick-action" href="/account/password"><CheckCircle2 size={18} />My password</Link>}<Link className="quick-action" href="/programs"><CalendarDays size={18} />All programs</Link><Link className="quick-action" href="/departments"><Building2 size={18} />Departments</Link>{access.allDepartments ? <Link className="quick-action" href="/users"><Users size={18} />Accounts</Link> : <Link className="quick-action" href="/account/password"><CheckCircle2 size={18} />My password</Link>}</div></div></section>
      <section className="card"><div className="card-header"><div><h2>Departments</h2><p>Your visible church teams</p></div><Link className="text-link" href="/departments">Manage</Link></div>{departmentList.map((department) => { const firstMeeting = sortMeetings(department.meetings)[0]; return <Link className="list-row" href={`/departments/${department.id}`} key={department.id}><span className="department-dot" style={{ background: department.color }} /><div className="list-main"><strong>{department.name}</strong><span>{department._count.members} people · {department._count.programs} programs{firstMeeting ? ` · ${shortDay(firstMeeting.day)} ${firstMeeting.startTime}` : ""}</span></div><ArrowRight size={14} /></Link>; })}{!departmentList.length && <EmptyState title="No departments yet" description="Church administrators can add departments from the directory." />}</section>
      {access.allDepartments && <section className="card"><div className="card-body"><div className="stat-card-top"><span>FreeShow bridge</span><CheckCircle2 size={17} color={bridgeOnline ? "#16855b" : "#a0a7b4"} /></div><strong className="stat-value">{bridgeOnline ? "Online" : "Offline"}</strong><p className="stat-note">{bridgeOnline ? `${bridgeOnline} device${bridgeOnline === 1 ? "" : "s"} reporting recently` : "No bridge reported in the last 5 minutes"}</p></div></section>}
      </div></div>
  </>;
}
