import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAccess, assert, assertSameOrigin, errorResponse, jsonBody } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { canAssignPersonnel } from "@/lib/permissions";
import { membershipPermissions } from "@/lib/user-departments";
import { memberSchema, uuidSchema } from "@/lib/validation";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const departmentId = uuidSchema.parse((await context.params).id);
    const { user, access } = await apiAccess();
    assert(canAssignPersonnel(access, departmentId), "You cannot assign personnel to this department", 403, "PERSONNEL_FORBIDDEN");
    const input = memberSchema.parse(await jsonBody(request));
    const [department, memberUser, reportsTo] = await Promise.all([
      db.department.findUnique({ where: { id: departmentId, isActive: true } }),
      db.user.findUnique({ where: { id: input.userId, isActive: true } }),
      input.reportsToId ? db.departmentMember.findUnique({ where: { id: input.reportsToId } }) : Promise.resolve(null),
    ]);
    assert(department, "Department not found", 404);
    assert(memberUser, "Active account not found", 404);
    if (input.reportsToId) assert(reportsTo?.departmentId === departmentId, "The reporting leader must belong to this department");
    const permissions = membershipPermissions(input.role, input.permissions);
    const member = await db.$transaction(async (tx) => {
      const { permissions: _permissions, ...memberData } = input;
      const created = await tx.departmentMember.create({ data: { ...memberData, departmentId, permissions: { create: permissions.map((permission) => ({ permission })) } } });
      if (input.role !== "MEMBER" && memberUser.role === "MEMBER") await tx.user.update({ where: { id: memberUser.id }, data: { role: "DEPARTMENT_LEADER" } });
      await writeAudit(tx, { actorId: user.id, action: "MEMBER_ASSIGNED", entityType: "DepartmentMember", entityId: created.id, metadata: { departmentId, permissions } });
      return created;
    });
    return NextResponse.json({ member }, { status: 201 });
  } catch (error) { return errorResponse(error); }
}
