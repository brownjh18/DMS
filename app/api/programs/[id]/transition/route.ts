import { NextResponse } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { apiAccess, assert, assertSameOrigin, errorResponse, jsonBody } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { ACTION_TARGETS, allowedTransition } from "@/lib/workflow";
import { assertProgramApproval, assertProgramEdit, assertProgramPublish, findVisibleProgram, programInclude } from "@/lib/programs";
import { programTransitionSchema, uuidSchema } from "@/lib/validation";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const { user, access } = await apiAccess();
    const id = uuidSchema.parse((await context.params).id);
    const input = programTransitionSchema.parse(await jsonBody(request));
    const program = await findVisibleProgram(id, user, access);
    const target = ACTION_TARGETS[input.action];
    assert(allowedTransition(program.status, target), `Cannot ${input.action.toLowerCase()} from ${program.status.replaceAll("_", " ").toLowerCase()}`, 409, "INVALID_TRANSITION");

    if (input.action === "SUBMIT") {
      assertProgramEdit(access, program);
      assert(program.items.length > 0, "Add at least one program item before submitting", 400, "EMPTY_PROGRAM");
    }
    if (input.action === "APPROVE" || input.action === "REJECT" || input.action === "RETURN") assertProgramApproval(access, program);
    if (input.action === "PUBLISH") assertProgramPublish(access, program);
    if (input.action === "REJECT") assert(input.note?.trim(), "Explain why the program is being rejected", 400, "NOTE_REQUIRED");
    if (input.action === "ARCHIVE") assert(access.allDepartments, "Only a church administrator can archive a program", 403);

    const now = new Date();
    const data: Prisma.ProgramUpdateInput = {
      status: target,
      version: { increment: 1 },
      ...(input.action === "SUBMIT" ? { submittedById: user.id, submittedAt: now, rejectionNote: null } : {}),
      ...(input.action === "APPROVE" ? { approvedById: user.id, approvedAt: now, rejectionNote: null } : {}),
      ...(input.action === "REJECT" ? { rejectionNote: input.note, approvedById: null, approvedAt: null } : {}),
      ...(input.action === "RETURN" ? { approvedById: null, approvedAt: null } : {}),
      ...(input.action === "PUBLISH" ? { publishedById: user.id, publishedAt: now } : {}),
    };

    const updated = await db.$transaction(async (tx) => {
      const result = await tx.program.updateMany({ where: { id, version: input.version }, data });
      assert(result.count === 1, "This program changed in another session. Refresh and try again.", 409, "VERSION_CONFLICT");
      await tx.programEvent.create({ data: { programId: id, actorId: user.id, action: input.action, fromStatus: program.status, toStatus: target, note: input.note || null } });
      await writeAudit(tx, { actorId: user.id, action: `PROGRAM_${input.action}`, entityType: "Program", entityId: id, metadata: { from: program.status, to: target } });
      if (input.action === "PUBLISH" || input.action === "ARCHIVE") {
        const devices = await tx.bridgeDevice.findMany({ where: { status: "ACTIVE" }, select: { id: true } });
        if (devices.length) {
          const projectId = `dms-${id}`;
          const payload = {
            programId: id,
            projectId,
            title: program.title,
            serviceDate: program.serviceDate.toISOString().slice(0, 10),
            startTime: program.startTime,
            location: program.location,
            items: program.items.map((item) => ({ title: item.title, content: item.content, type: item.type, assignee: item.assignee, notes: item.notes, freeshowShowId: item.freeshowShowId })),
          };
          await tx.bridgeCommand.createMany({ data: devices.map((device) => ({ deviceId: device.id, programId: id, type: input.action === "PUBLISH" ? "SYNC_PROGRAM" : "ARCHIVE_PROGRAM", payload })) });
        }
      }
      return tx.program.findUniqueOrThrow({ where: { id }, include: programInclude });
    });
    return NextResponse.json({ program: updated });
  } catch (error) { return errorResponse(error); }
}
