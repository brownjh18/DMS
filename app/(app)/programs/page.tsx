import { Plus } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db";
import { loadAccess, requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { ProgramsView } from "@/components/programs-view";
import { programInclude } from "@/lib/programs";
import { toProgramView } from "@/lib/program-view";
import { visibleProgramWhere } from "@/lib/program-visibility";

export const dynamic = "force-dynamic";
export const metadata = { title: "Programs" };

export default async function ProgramsPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const user = await requireUser();
  const access = await loadAccess(user.id, user.role);
  const params = await searchParams;
  const where = visibleProgramWhere(user.id, access);
  const [records, departments] = await Promise.all([
    db.program.findMany({ where, include: programInclude, orderBy: [{ serviceDate: "desc" }, { createdAt: "desc" }], take: 200 }),
    db.department.findMany({ where: { isActive: true, ...(access.allDepartments ? {} : { id: { in: [...access.editableDepartmentIds] } }) }, select: { id: true, name: true, color: true }, orderBy: { name: "asc" } }),
  ]);
  const canCreate = access.allDepartments || access.editableDepartmentIds.size > 0;
  return <><PageHeader eyebrow="Service planning" title="Programs" description="Plan the order of service, collaborate on the run sheet, and move each program through a clear approval process." actions={!canCreate ? <Link className="button button-secondary" href="/dashboard">Back to dashboard</Link> : <Plus size={16} />} /><ProgramsView programs={records.map(toProgramView)} departments={departments} canCreate={canCreate} initialNew={params.new === "1"} /></>;
}
