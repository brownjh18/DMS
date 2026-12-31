import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAccess, assert, assertSameOrigin, errorResponse, jsonBody } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { canAssignPersonnel, defaultPermissions } from "@/lib/permissions";
import { updateMemberSchema, uuidSchema } from "@/lib/validation";

function wouldCreateCycle(memberId: string, reportsToId: string, members: { id: string; reportsToId: string | null }[]) {
  const byId = new Map(members.map((member) => [member.id, member]));
  let cursor = byId.get(reportsToId);
  while (cursor) {
    if (cursor.id === memberId) return true;
    cursor = cursor.reportsToId ? byId.get(cursor.reportsToId) : undefined;
  }
  return false;
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string; memberId: string }> }) {
  try {
    assertSameOrigin(request);
    const params = await context.params;
    const departmentId = uuidSchema.parse(params.id);
    const memberId = uuidSchema.parse(params.memberId);
    const { user, access } = await apiAccess();
    assert(canAssignPersonnel(access, departmentId), "You cannot assign personnel", 403);
    const input = updateMemberSchema.parse(await jsonBody(request));
    const member = await db.departmentMember.findUnique({ where: { id: memberId } });
    assert(member?.departmentId === departmentId, "Department member not found", 404);
    if (input.reportsToId) {
      assert(input.reportsToId !== memberId, "A member cannot report to themselves");
      const all = await db.departmentMember.findMany({ where: { departmentId }, select: { id: true, reportsToId: true } });
      assert(!wouldCreateCycle(memberId, input.reportsToId, all), "This reporting line would create a cycle");
      const leader = all.find((row) => row.id === input.reportsToId);
      assert(leader, "Reporting leader not found", 404);
    }
    const permissions = input.permissions ? [...new Set([...defaultPermissions(input.role ?? member.role), ...input.permissions])] : undefined;
    const updated = await db.$transaction(async (tx) => {
      const result = await tx.departmentMember.update({
        where: { id: memberId },
        data: {
          role: input.role, title: input.title, reportsToId: input.reportsToId, sortOrder: input.sortOrder,
          ...(permissions ? { permissions: { deleteMany: {}, create: permissions.map((permission) => ({ permission })) } } : {}),
        },
      });
      await writeAudit(tx, { actorId: user.id, action: "MEMBER_UPDATED", entityType: "DepartmentMember", entityId: memberId });
      return result;
    });
    return NextResponse.json({ member: updated });
  } catch (error) { return errorResponse(error); }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; memberId: string }> }) {
  try {
    assertSameOrigin(_request);
    const params = await context.params;
    const departmentId = uuidSchema.parse(params.id);
    const memberId = uuidSchema.parse(params.memberId);
    const { user, access } = await apiAccess();
    assert(canAssignPersonnel(access, departmentId), "You cannot assign personnel", 403);
    const member = await db.departmentMember.findUnique({ where: { id: memberId } });
    assert(member?.departmentId === departmentId, "Department member not found", 404);
    await db.$transaction(async (tx) => {
      await tx.departmentMember.delete({ where: { id: memberId } });
      await writeAudit(tx, { actorId: user.id, action: "MEMBER_REMOVED", entityType: "DepartmentMember", entityId: memberId });
    });
    return NextResponse.json({ ok: true });
  } catch (error) { return errorResponse(error); }
}
