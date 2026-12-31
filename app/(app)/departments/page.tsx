import { db } from "@/lib/db";
import { loadAccess, requireUser } from "@/lib/auth";
import { DepartmentManager } from "@/components/department-manager";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Departments" };

export default async function DepartmentsPage() {
  const user = await requireUser(); const access = await loadAccess(user.id, user.role);
  const departments = await db.department.findMany({ where: access.allDepartments ? {} : { id: { in: [...access.visibleDepartmentIds] }, isActive: true }, include: { _count: { select: { members: true, programs: true } }, meetings: { orderBy: { createdAt: "asc" } } }, orderBy: { name: "asc" } });
  return <><PageHeader eyebrow="Church structure" title="Departments" description="Define each team's purpose, leadership, personnel, and access to church programs." /><DepartmentManager departments={departments} canCreate={access.allDepartments} /></>;
}
