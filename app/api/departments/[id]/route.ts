import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAccess, assert, assertSameOrigin, errorResponse, jsonBody } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { canManageDepartment } from "@/lib/permissions";
import { meetingCreateData } from "@/lib/timetable";
import { departmentSchema, uuidSchema } from "@/lib/validation";

async function authorized(id: string) {
  const { user, access } = await apiAccess();
  assert(canManageDepartment(access, id), "You do not manage this department", 403, "DEPARTMENT_FORBIDDEN");
  return { user, access };
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { access } = await apiAccess();
    const id = uuidSchema.parse((await context.params).id);
    assert(access.allDepartments || access.visibleDepartmentIds.has(id), "Department not found", 404, "NOT_FOUND");
    const department = await db.department.findUnique({
      where: { id },
      include: { members: { include: { user: true, permissions: true } }, meetings: { orderBy: { createdAt: "asc" } } },
    });
    return NextResponse.json({ department });
  } catch (error) { return errorResponse(error); }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const id = uuidSchema.parse((await context.params).id);
    const { user } = await authorized(id);
    const { meetings, ...scalars } = departmentSchema.parse(await jsonBody(request));
    const department = await db.$transaction(async (tx) => {
      await tx.department.update({ where: { id }, data: scalars });
      if (meetings !== undefined) {
        await tx.departmentMeeting.deleteMany({ where: { departmentId: id } });
        if (meetings.length) await tx.departmentMeeting.createMany({ data: meetings.map((meeting) => ({ departmentId: id, ...meetingCreateData(meeting) })) });
      }
      await writeAudit(tx, { actorId: user.id, action: "DEPARTMENT_UPDATED", entityType: "Department", entityId: id });
      return tx.department.findUniqueOrThrow({ where: { id }, include: { meetings: { orderBy: { createdAt: "asc" } } } });
    });
    return NextResponse.json({ department });
  } catch (error) { return errorResponse(error); }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(_request);
    const { user, access } = await apiAccess();
    const id = uuidSchema.parse((await context.params).id);
    assert(access.allDepartments, "Only a church administrator can archive a department", 403);
    const activePrograms = await db.program.count({ where: { departmentId: id, status: { not: "ARCHIVED" } } });
    assert(activePrograms === 0, "Archive or move this department's active programs first", 409, "DEPARTMENT_IN_USE");
    const department = await db.$transaction(async (tx) => {
      const updated = await tx.department.update({ where: { id }, data: { isActive: false } });
      await writeAudit(tx, { actorId: user.id, action: "DEPARTMENT_ARCHIVED", entityType: "Department", entityId: id });
      return updated;
    });
    return NextResponse.json({ department });
  } catch (error) { return errorResponse(error); }
}
