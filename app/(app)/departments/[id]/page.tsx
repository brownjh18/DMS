import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { loadAccess, requireUser } from "@/lib/auth";
import { DepartmentProfile } from "@/components/department-profile";
import { canAssignPersonnel, canManageDepartment } from "@/lib/permissions";
import { programInclude } from "@/lib/programs";
import { toProgramView } from "@/lib/program-view";

export const dynamic = "force-dynamic";

export default async function DepartmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(); const access = await loadAccess(user.id, user.role); const id = (await params).id;
  if (!access.visibleDepartmentIds.has(id)) notFound();
  const department = await db.department.findUnique({ where: { id }, include: { meetings: { orderBy: { createdAt: "asc" } } } }); if (!department) notFound();
  const canManage = canManageDepartment(access, id); const canAssign = canAssignPersonnel(access, id);
  const [members, accounts, programs] = await Promise.all([
    db.departmentMember.findMany({ where: { departmentId: id }, include: { user: { select: { id: true, name: true, email: true } }, permissions: { select: { permission: true } } }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    canAssign ? db.user.findMany({ where: { isActive: true }, select: { id: true, name: true, email: true }, orderBy: { name: "asc" } }) : Promise.resolve([]),
    db.program.findMany({ where: { departmentId: id }, include: programInclude, orderBy: { serviceDate: "desc" }, take: 8 }),
  ]);
  return <DepartmentProfile department={department} members={members} accounts={accounts} programs={programs.map(toProgramView)} canManage={canManage} canAssign={canAssign} canArchive={access.allDepartments} />;
}
