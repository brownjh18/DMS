import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { loadAccess, requireUser } from "@/lib/auth";
import { ProgramEditor } from "@/components/program-editor";
import { findVisibleProgram } from "@/lib/programs";
import { toProgramView } from "@/lib/program-view";
import { canApproveProgram, canEditProgram, canPublishProgram } from "@/lib/permissions";
import { AppError } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function ProgramDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const access = await loadAccess(user.id, user.role);
  let program;
  let departments;
  try {
    const id = (await params).id;
    [program, departments] = await Promise.all([
      findVisibleProgram(id, user, access),
      db.department.findMany({ where: { isActive: true, ...(access.allDepartments ? {} : { id: { in: [...access.editableDepartmentIds] } }) }, select: { id: true, name: true, color: true }, orderBy: { name: "asc" } }),
    ]);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
  const canEdit = program.status === "DRAFT" && canEditProgram(access, program.departmentId);
  return <ProgramEditor initialProgram={toProgramView(program)} departments={departments} canEdit={canEdit} canApprove={canApproveProgram(access, program.departmentId)} canPublish={canPublishProgram(access, program.departmentId)} canArchive={access.allDepartments} canDelete={access.allDepartments || canEdit} />;
}
