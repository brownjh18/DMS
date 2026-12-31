import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { assert, assertSameOrigin, errorResponse, jsonBody } from "@/lib/api";
import { hashPassword } from "@/lib/password-hash";
import { clientIp, consumeRateLimit } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const input = registerSchema.parse(await jsonBody(request));
    const ip = await clientIp(request.headers);
    await consumeRateLimit(`register:ip:${ip}`, { max: 10, windowMs: 60 * 60 * 1000, message: "Too many registration attempts. Please try again later." });

    const existingUser = await db.user.findUnique({ where: { email: input.email }, select: { id: true } });
    assert(!existingUser, "An account with this email already exists. Sign in instead.", 409, "EMAIL_IN_USE");
    const pending = await db.registrationRequest.findFirst({ where: { email: input.email, status: "PENDING" }, select: { id: true } });
    assert(!pending, "A registration request for this email is already awaiting administrator approval.", 409, "REQUEST_PENDING");
    if (input.departmentId) {
      const department = await db.department.findUnique({ where: { id: input.departmentId }, select: { isActive: true } });
      assert(department?.isActive, "Selected department was not found or is archived.", 404, "DEPARTMENT_NOT_FOUND");
    }

    const passwordHash = await hashPassword(input.password);
    await db.registrationRequest.create({
      data: {
        name: input.name,
        email: input.email,
        phone: input.phone ?? null,
        passwordHash,
        requestedDepartmentId: input.departmentId ?? null,
        message: input.message ?? null,
      },
    });
    return NextResponse.json(
      { ok: true, message: "Your registration request has been sent to the church administrator for verification." },
      { status: 201 },
    );
  } catch (error) { return errorResponse(error); }
}
