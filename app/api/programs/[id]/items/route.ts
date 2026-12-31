import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAccess, assert, assertSameOrigin, errorResponse, jsonBody } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { assertProgramEdit, findVisibleProgram, programInclude } from "@/lib/programs";
import { programItemsSchema, uuidSchema } from "@/lib/validation";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const { user, access } = await apiAccess();
    const id = uuidSchema.parse((await context.params).id);
    const input = programItemsSchema.parse(await jsonBody(request));
    const program = await findVisibleProgram(id, user, access);
    assertProgramEdit(access, program);
    const existingIds = new Set(program.items.map((item) => item.id));
    assert(input.items.every((item) => !item.id || existingIds.has(item.id)), "An item no longer belongs to this program", 409);
    const updated = await db.$transaction(async (tx) => {
      const result = await tx.program.updateMany({ where: { id, version: input.version }, data: { version: { increment: 1 } } });
      assert(result.count === 1, "This program changed in another session. Refresh and try again.", 409, "VERSION_CONFLICT");
      await tx.programItem.deleteMany({ where: { programId: id } });
      if (input.items.length) {
        await tx.programItem.createMany({ data: input.items.map((item, index) => ({
          programId: id, position: index, title: item.title, type: item.type, content: item.content || null,
          notes: item.notes || null, assignee: item.assignee || null, durationMinutes: item.durationMinutes,
          freeshowShowId: item.freeshowShowId || null,
        })) });
      }
      await writeAudit(tx, { actorId: user.id, action: "PROGRAM_ITEMS_SAVED", entityType: "Program", entityId: id, metadata: { itemCount: input.items.length } });
      return tx.program.findUniqueOrThrow({ where: { id }, include: programInclude });
    });
    return NextResponse.json({ program: updated });
  } catch (error) { return errorResponse(error); }
}
