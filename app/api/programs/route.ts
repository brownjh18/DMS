import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAccess, assert, assertSameOrigin, errorResponse, jsonBody } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { canEditProgram } from "@/lib/permissions";
import { programInclude } from "@/lib/programs";
import { visibleProgramWhere } from "@/lib/program-visibility";
import { programSchema } from "@/lib/validation";

export async function GET() {
  try {
    const { user, access } = await apiAccess();
    const programs = await db.program.findMany({
      where: visibleProgramWhere(user.id, access),
      include: programInclude,
      orderBy: [{ serviceDate: "desc" }, { createdAt: "desc" }],
      take: 200,
    });
    return NextResponse.json({ programs });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const { user, access } = await apiAccess();
    const input = programSchema.parse(await jsonBody(request));
    if (!input.departmentId) assert(access.allDepartments, "Choose a department for this program", 400, "DEPARTMENT_REQUIRED");
    assert(canEditProgram(access, input.departmentId ?? null), "You cannot create a program for this department", 403);
    if (input.departmentId) {
      const department = await db.department.findFirst({ where: { id: input.departmentId, isActive: true } });
      assert(department, "Active department not found", 404);
    }
    const program = await db.$transaction(async (tx) => {
      const created = await tx.program.create({
        data: { ...input, description: input.description || null, location: input.location || null, serviceDate: new Date(`${input.serviceDate}T00:00:00.000Z`), createdById: user.id },
        include: programInclude,
      });
      await tx.programEvent.create({ data: { programId: created.id, actorId: user.id, action: "CREATED", toStatus: "DRAFT" } });
      await writeAudit(tx, { actorId: user.id, action: "PROGRAM_CREATED", entityType: "Program", entityId: created.id });
      return created;
    });
    return NextResponse.json({ program }, { status: 201 });
  } catch (error) { return errorResponse(error); }
}
