import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAdmin, assert, assertSameOrigin, errorResponse } from "@/lib/api";
import { hashPassword } from "@/lib/password-hash";
import { writeAudit } from "@/lib/audit";
import { generateTemporaryPassword } from "@/lib/passwords";
import { uuidSchema } from "@/lib/validation";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const admin = await apiAdmin();
    const id = uuidSchema.parse((await context.params).id);
    const user = await db.user.findUnique({ where: { id } });
    assert(user?.isActive, "Active user not found", 404, "NOT_FOUND");
    const temporaryPassword = generateTemporaryPassword();
    const passwordHash = await hashPassword(temporaryPassword);
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data: { passwordHash, mustChangePassword: true } });
      await tx.session.deleteMany({ where: { userId: id } });
      await writeAudit(tx, { actorId: admin.id, action: "PASSWORD_RESET", entityType: "User", entityId: id });
    });
    return NextResponse.json({ temporaryPassword });
  } catch (error) { return errorResponse(error); }
}
