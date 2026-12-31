import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAdmin, assert, assertSameOrigin, errorResponse, jsonBody, publicUser } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { accountWithDepartments, toUserDepartments } from "@/lib/user-accounts";
import { membershipDefaultPermissions, resolveAccountRole } from "@/lib/user-departments";
import { registrationRequestInclude, toRegistrationRequestView } from "@/lib/registration";
import { registrationReviewSchema, uuidSchema } from "@/lib/validation";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const admin = await apiAdmin();
    const id = uuidSchema.parse((await context.params).id);
    const input = registrationReviewSchema.parse(await jsonBody(request));

    const result = await db.$transaction(async (tx) => {
      const pending = await tx.registrationRequest.findUnique({ where: { id } });
      assert(pending, "Registration request not found", 404, "NOT_FOUND");
      assert(pending.status === "PENDING", "This registration request has already been reviewed.", 409, "ALREADY_REVIEWED");
      const reviewedAt = new Date();

      if (input.action === "REJECT") {
        const claimed = await tx.registrationRequest.updateMany({
          where: { id, status: "PENDING" },
          data: { status: "REJECTED", reviewedById: admin.id, reviewedAt, reviewNote: input.note || null },
        });
        assert(claimed.count === 1, "This registration request has already been reviewed.", 409, "ALREADY_REVIEWED");
        await writeAudit(tx, {
          actorId: admin.id,
          action: "REGISTRATION_REJECTED",
          entityType: "RegistrationRequest",
          entityId: id,
          metadata: { email: pending.email, name: pending.name },
        });
        const updated = await tx.registrationRequest.findUniqueOrThrow({ where: { id }, include: registrationRequestInclude });
        return { request: toRegistrationRequestView(updated), user: null };
      }

      const duplicate = await tx.user.findUnique({ where: { email: pending.email }, select: { id: true } });
      assert(!duplicate, "An account with this email already exists. Reject this request instead.", 409, "EMAIL_IN_USE");

      const departmentId = input.departmentId !== undefined ? input.departmentId : pending.requestedDepartmentId;
      if (departmentId) {
        const department = await tx.department.findUnique({ where: { id: departmentId }, select: { isActive: true } });
        assert(department?.isActive, "The selected department was not found or is archived.", 404, "DEPARTMENT_NOT_FOUND");
      }
      const departmentRole = input.departmentRole ?? "MEMBER";
      const role = resolveAccountRole(input.role ?? "MEMBER", departmentId ? [{ role: departmentRole }] : []);

      const claimed = await tx.registrationRequest.updateMany({
        where: { id, status: "PENDING" },
        data: { status: "APPROVED", reviewedById: admin.id, reviewedAt, reviewNote: input.note || null },
      });
      assert(claimed.count === 1, "This registration request has already been reviewed.", 409, "ALREADY_REVIEWED");

      const created = await tx.user.create({
        data: {
          name: pending.name,
          email: pending.email,
          phone: pending.phone,
          role,
          passwordHash: pending.passwordHash,
          mustChangePassword: false,
          memberships: departmentId
            ? {
                create: [{
                  departmentId,
                  role: departmentRole,
                  permissions: { create: membershipDefaultPermissions(departmentRole).map((permission) => ({ permission })) },
                }],
              }
            : undefined,
        },
        include: accountWithDepartments,
      });
      await tx.registrationRequest.update({ where: { id }, data: { createdUserId: created.id } });
      await writeAudit(tx, {
        actorId: admin.id,
        action: "REGISTRATION_APPROVED",
        entityType: "RegistrationRequest",
        entityId: id,
        metadata: { email: pending.email, userId: created.id, role, departmentId: departmentId ?? null },
      });
      const updated = await tx.registrationRequest.findUniqueOrThrow({ where: { id }, include: registrationRequestInclude });
      return {
        request: toRegistrationRequestView(updated),
        user: { ...publicUser(created), departments: toUserDepartments(created.memberships) },
      };
    });

    return NextResponse.json(result);
  } catch (error) { return errorResponse(error); }
}
