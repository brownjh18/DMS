import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAdmin, assertSameOrigin, errorResponse, jsonBody, publicUser } from "@/lib/api";
import { hashPassword } from "@/lib/password-hash";
import { writeAudit } from "@/lib/audit";
import { DEFAULT_TEMPORARY_PASSWORD } from "@/lib/passwords";
import { accountWithDepartments, assertAssignableDepartments, toUserDepartments } from "@/lib/user-accounts";
import { membershipPermissions, resolveAccountRole } from "@/lib/user-departments";
import { createUserSchema } from "@/lib/validation";

export async function GET() {
  try {
    await apiAdmin();
    const users = await db.user.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      include: accountWithDepartments,
    });
    return NextResponse.json({
      users: users.map((user) => ({ ...publicUser(user), departments: toUserDepartments(user.memberships) })),
    });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await apiAdmin();
    const { departments = [], ...account } = createUserSchema.parse(await jsonBody(request));
    await assertAssignableDepartments(departments);
    const role = resolveAccountRole(account.role, departments);
    const temporaryPassword = DEFAULT_TEMPORARY_PASSWORD;
    const passwordHash = await hashPassword(temporaryPassword);
    const user = await db.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          ...account,
          role,
          passwordHash,
          mustChangePassword: true,
          memberships: departments.length
            ? {
                create: departments.map((membership) => ({
                  departmentId: membership.departmentId,
                  role: membership.role,
                  permissions: {
                    create: membershipPermissions(membership.role, membership.permissions).map((permission) => ({ permission })),
                  },
                })),
              }
            : undefined,
        },
        include: accountWithDepartments,
      });
      await writeAudit(tx, {
        actorId: admin.id,
        action: "USER_CREATED",
        entityType: "User",
        entityId: created.id,
        metadata: { role: created.role, departments: departments.length },
      });
      return created;
    });
    return NextResponse.json(
      { user: { ...publicUser(user), departments: toUserDepartments(user.memberships) }, temporaryPassword },
      { status: 201 },
    );
  } catch (error) { return errorResponse(error); }
}
