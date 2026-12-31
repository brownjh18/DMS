import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAdmin, AppError, assert, assertSameOrigin, errorResponse, jsonBody, publicUser } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { accountWithDepartments, assertAssignableDepartments, toUserDepartments } from "@/lib/user-accounts";
import { membershipPermissions, resolveAccountRole } from "@/lib/user-departments";
import { updateUserSchema, uuidSchema } from "@/lib/validation";

async function guardLastAdmin(id: string, currentRole: string, nextRole?: string, nextActive?: boolean) {
  if (currentRole !== "CHURCH_ADMIN") return;
  const losesAdmin = (nextRole && nextRole !== "CHURCH_ADMIN") || nextActive === false;
  if (!losesAdmin) return;
  const activeAdmins = await db.user.count({ where: { role: "CHURCH_ADMIN", isActive: true } });
  assert(activeAdmins > 1, "At least one active church administrator must remain", 409, "LAST_ADMIN");
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const admin = await apiAdmin();
    const id = uuidSchema.parse((await context.params).id);
    const parsed = updateUserSchema.parse(await jsonBody(request));
    const { departments, ...changes } = parsed;
    const current = await db.user.findUnique({
      where: { id },
      include: { memberships: { select: { id: true, departmentId: true, role: true } } },
    });
    assert(current, "User not found", 404, "NOT_FOUND");
    if (id === admin.id && ((changes.role !== undefined && changes.role !== current.role) || changes.isActive === false)) {
      throw new AppError("You cannot change your own administrator access", 409, "SELF_ADMIN_LOCK");
    }
    await guardLastAdmin(id, current.role, changes.role, changes.isActive);

    if (departments !== undefined) {
      const existingIds = new Set(current.memberships.map((membership) => membership.departmentId));
      await assertAssignableDepartments(departments, existingIds);
    }

    const nextMemberships = departments ?? current.memberships;
    const data = { ...changes, role: resolveAccountRole(changes.role ?? current.role, nextMemberships) };
    const updated = await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data });
      if (departments !== undefined) {
        const existing = new Map(current.memberships.map((membership) => [membership.departmentId, membership]));
        const nextIds = new Set(departments.map((membership) => membership.departmentId));
        const removedIds = current.memberships.filter((membership) => !nextIds.has(membership.departmentId)).map((membership) => membership.id);
        if (removedIds.length) await tx.departmentMember.deleteMany({ where: { id: { in: removedIds } } });
        for (const membership of departments) {
          const previous = existing.get(membership.departmentId);
          if (!previous) {
            await tx.departmentMember.create({
              data: {
                departmentId: membership.departmentId,
                userId: id,
                role: membership.role,
                permissions: {
                  create: membershipPermissions(membership.role, membership.permissions).map((permission) => ({ permission })),
                },
              },
            });
            continue;
          }
          const roleChanged = previous.role !== membership.role;
          const permissionsProvided = membership.permissions !== undefined;
          if (!roleChanged && !permissionsProvided) continue;
          // Explicit grants win; otherwise a role change reloads that role's defaults.
          const nextPermissions = permissionsProvided
            ? membershipPermissions(membership.role, membership.permissions)
            : membershipPermissions(membership.role);
          await tx.departmentMember.update({
            where: { id: previous.id },
            data: {
              role: membership.role,
              permissions: {
                deleteMany: {},
                create: nextPermissions.map((permission) => ({ permission })),
              },
            },
          });
        }
      }
      if (data.isActive === false) await tx.session.deleteMany({ where: { userId: id } });
      await writeAudit(tx, {
        actorId: admin.id,
        action: "USER_UPDATED",
        entityType: "User",
        entityId: id,
        metadata: { changes: Object.keys(parsed) },
      });
      return tx.user.findUniqueOrThrow({ where: { id }, include: accountWithDepartments });
    });
    return NextResponse.json({ user: { ...publicUser(updated), departments: toUserDepartments(updated.memberships) } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const admin = await apiAdmin();
    const id = uuidSchema.parse((await context.params).id);
    assert(id !== admin.id, "You cannot delete your own account", 409, "SELF_DELETE_FORBIDDEN");
    const target = await db.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, role: true, isActive: true } });
    assert(target, "User not found", 404, "NOT_FOUND");
    if (target.role === "CHURCH_ADMIN" && target.isActive) {
      const activeAdmins = await db.user.count({ where: { role: "CHURCH_ADMIN", isActive: true } });
      assert(activeAdmins > 1, "At least one active church administrator must remain", 409, "LAST_ADMIN");
    }
    await db.$transaction(async (tx) => {
      // Keep church history intact: records created by the removed account pass to the acting administrator.
      await tx.program.updateMany({ where: { createdById: id }, data: { createdById: admin.id } });
      await tx.programEvent.updateMany({ where: { actorId: id }, data: { actorId: admin.id } });
      await tx.bridgeDevice.updateMany({ where: { createdById: id }, data: { createdById: admin.id } });
      await tx.user.delete({ where: { id } });
      await writeAudit(tx, {
        actorId: admin.id,
        action: "USER_DELETED",
        entityType: "User",
        entityId: id,
        metadata: { name: target.name, email: target.email, role: target.role },
      });
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
