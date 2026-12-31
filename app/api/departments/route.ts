import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAccess, apiAdmin, assertSameOrigin, errorResponse, jsonBody } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { meetingCreateData } from "@/lib/timetable";
import { departmentSchema } from "@/lib/validation";

export async function GET() {
  try {
    const { access } = await apiAccess();
    const departments = await db.department.findMany({
      where: access.allDepartments ? {} : { id: { in: [...access.visibleDepartmentIds] }, isActive: true },
      include: { _count: { select: { members: true, programs: true } }, meetings: { orderBy: { createdAt: "asc" } } },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({ departments });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await apiAdmin();
    const { meetings = [], ...scalars } = departmentSchema.parse(await jsonBody(request));
    const department = await db.$transaction(async (tx) => {
      const created = await tx.department.create({
        data: { ...scalars, meetings: { create: meetings.map(meetingCreateData) } },
        include: { meetings: { orderBy: { createdAt: "asc" } } },
      });
      await writeAudit(tx, { actorId: admin.id, action: "DEPARTMENT_CREATED", entityType: "Department", entityId: created.id });
      return created;
    });
    return NextResponse.json({ department }, { status: 201 });
  } catch (error) { return errorResponse(error); }
}
