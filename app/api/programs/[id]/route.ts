import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAccess, assert, assertSameOrigin, errorResponse, jsonBody } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { assertProgramEdit, findVisibleProgram, programInclude } from "@/lib/programs";
import { updateProgramSchema, uuidSchema } from "@/lib/validation";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, access } = await apiAccess();
    const id = uuidSchema.parse((await context.params).id);
    return NextResponse.json({ program: await findVisibleProgram(id, user, access) });
  } catch (error) { return errorResponse(error); }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const { user, access } = await apiAccess();
    const id = uuidSchema.parse((await context.params).id);
    const input = updateProgramSchema.parse(await jsonBody(request));
    const program = await findVisibleProgram(id, user, access);
    assertProgramEdit(access, program);
    if (input.departmentId && !access.allDepartments) {
      assert(access.editableDepartmentIds.has(input.departmentId), "You cannot move this program to that department", 403);
      assert(await db.department.count({ where: { id: input.departmentId, isActive: true } }) === 1, "Active department not found", 404);
    }
    const data = {
      ...input,
      serviceDate: input.serviceDate ? new Date(`${input.serviceDate}T00:00:00.000Z`) : undefined,
      version: undefined,
    };
    const updated = await db.$transaction(async (tx) => {
      const result = await tx.program.updateMany({ where: { id, version: input.version }, data: { ...data, version: { increment: 1 } } });
      assert(result.count === 1, "This program changed in another session. Refresh and try again.", 409, "VERSION_CONFLICT");
      await writeAudit(tx, { actorId: user.id, action: "PROGRAM_UPDATED", entityType: "Program", entityId: id });
      return tx.program.findUniqueOrThrow({ where: { id }, include: programInclude });
    });
    return NextResponse.json({ program: updated });
  } catch (error) { return errorResponse(error); }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(_request);
    const { user, access } = await apiAccess();
    const id = uuidSchema.parse((await context.params).id);
    const program = await findVisibleProgram(id, user, access);
    // Leaders may only delete editable drafts; church administrators may remove any program.
    if (!access.allDepartments) assertProgramEdit(access, program);
    await db.$transaction(async (tx) => {
      await tx.program.delete({ where: { id } });
      await writeAudit(tx, {
        actorId: user.id,
        action: "PROGRAM_DELETED",
        entityType: "Program",
        entityId: id,
        metadata: { title: program.title, status: program.status },
      });
    });
    return NextResponse.json({ ok: true });
  } catch (error) { return errorResponse(error); }
}
