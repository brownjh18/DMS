import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { AppError, assertSameOrigin, errorResponse, jsonBody } from "@/lib/api";
import { createSession } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { verifyPassword } from "@/lib/password-hash";
import { assertLoginAllowed, clearFailedLogins, clientIp, recordFailedLogin } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  let email = "";
  let ip = "local";
  try {
    assertSameOrigin(request);
    const input = loginSchema.parse(await jsonBody(request));
    email = input.email;
    ip = await clientIp(request.headers);
    await assertLoginAllowed(ip, email);

    const user = await db.user.findUnique({ where: { email } });
    if (!user) {
      const registration = await db.registrationRequest.findFirst({ where: { email }, orderBy: { createdAt: "desc" } });
      if (registration && registration.status !== "APPROVED" && await verifyPassword(input.password, registration.passwordHash)) {
        if (registration.status === "PENDING") {
          throw new AppError("Your registration request is awaiting administrator approval.", 403, "REGISTRATION_PENDING");
        }
        throw new AppError("Your registration request was not approved. Please contact the church administrator.", 403, "REGISTRATION_REJECTED");
      }
      await recordFailedLogin(ip, email);
      throw new AppError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
    }
    if (!user.isActive || !(await verifyPassword(input.password, user.passwordHash))) {
      await recordFailedLogin(ip, email);
      throw new AppError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
    }

    await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await createSession(user.id);
    await clearFailedLogins(ip, email);
    await writeAudit(db, { actorId: user.id, action: "USER_LOGIN", entityType: "User", entityId: user.id }).catch(() => undefined);
    return NextResponse.json({ ok: true, mustChangePassword: user.mustChangePassword });
  } catch (error) {
    return errorResponse(error);
  }
}
