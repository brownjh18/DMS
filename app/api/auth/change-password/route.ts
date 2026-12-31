import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, assert, assertSameOrigin, errorResponse, jsonBody } from "@/lib/api";
import { clearSession, createSession } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password-hash";
import { passwordSchema } from "@/lib/validation";

const schema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: passwordSchema });

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const current = await apiUser();
    const input = schema.parse(await jsonBody(request));
    const record = await db.user.findUnique({ where: { id: current.id } });
    assert(record, "Account not found", 404);
    assert(await verifyPassword(input.currentPassword, record.passwordHash), "Current password is incorrect", 401, "INVALID_PASSWORD");
    assert(!(await verifyPassword(input.newPassword, record.passwordHash)), "Choose a password you have not used before", 400, "PASSWORD_REUSED");
    const passwordHash = await hashPassword(input.newPassword);
    await db.$transaction([
      db.user.update({ where: { id: current.id }, data: { passwordHash, mustChangePassword: false } }),
      db.session.deleteMany({ where: { userId: current.id } }),
      db.auditLog.create({ data: { actorId: current.id, action: "PASSWORD_CHANGED", entityType: "User", entityId: current.id } }),
    ]);
    await clearSession();
    await createSession(current.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
