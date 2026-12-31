import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { loadAccess } from "@/lib/auth";
import type { AccessContext } from "@/lib/permissions";
import type { SafeUser } from "@/lib/auth";

export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
    public code = "REQUEST_FAILED",
  ) {
    super(message);
  }
}

export function assert(condition: unknown, message: string, status = 400, code = "INVALID_REQUEST"): asserts condition {
  if (!condition) throw new AppError(message, status, code);
}

export function errorResponse(error: unknown) {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: "Please check the submitted information.", code: "VALIDATION_ERROR", details: error.issues.map((e) => ({ path: e.path, message: e.message })) },
      { status: 400 },
    );
  }
  if (error && typeof error === "object" && "code" in error) {
    if (error.code === "P2002") return NextResponse.json({ error: "A record with this information already exists.", code: "DUPLICATE" }, { status: 409 });
    if (error.code === "P2025") return NextResponse.json({ error: "The requested record was not found.", code: "NOT_FOUND" }, { status: 404 });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong. Please try again.", code: "INTERNAL_ERROR" }, { status: 500 });
}

export async function jsonBody(request: Request) {
  try {
    return await request.json();
  } catch {
    throw new AppError("A valid JSON request body is required.", 400, "INVALID_JSON");
  }
}

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) throw new AppError("Missing request origin.", 403, "ORIGIN_REQUIRED");
  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    throw new AppError("Invalid request origin.", 403, "ORIGIN_INVALID");
  }
  const configured = (process.env.TRUSTED_ORIGINS ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const allowed = new Set([appUrl, ...configured]);
  // Vercel preview/deployment domains are assigned by the platform per deployment.
  if (process.env.VERCEL) {
    for (const host of [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]) {
      if (host) allowed.add(`https://${host}`);
    }
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    if (forwardedHost) allowed.add(`https://${forwardedHost}`);
  }
  if (process.env.NODE_ENV !== "production") {
    allowed.add("http://localhost:3000");
    allowed.add("http://127.0.0.1:3000");
  }
  if (!allowed.has(originUrl.origin)) throw new AppError("This request origin is not allowed.", 403, "ORIGIN_DENIED");
}

export async function apiUser(): Promise<SafeUser> {
  const user = await getCurrentUser();
  if (!user) throw new AppError("Please sign in again.", 401, "UNAUTHENTICATED");
  if (!user.isActive) throw new AppError("This account is inactive.", 403, "ACCOUNT_INACTIVE");
  return user;
}

export async function apiAccess(): Promise<{ user: SafeUser; access: AccessContext }> {
  const user = await apiUser();
  if (user.mustChangePassword) throw new AppError("Change your temporary password before continuing.", 403, "PASSWORD_CHANGE_REQUIRED");
  return { user, access: await loadAccess(user.id, user.role) };
}

export async function apiAdmin() {
  const user = await apiUser();
  if (user.mustChangePassword) throw new AppError("Change your temporary password before continuing.", 403, "PASSWORD_CHANGE_REQUIRED");
  if (user.role !== "CHURCH_ADMIN") throw new AppError("Administrator access is required.", 403, "ADMIN_REQUIRED");
  return user;
}

export function publicUser(user: Pick<SafeUser, "id" | "email" | "name" | "role" | "isActive">) {
  return { id: user.id, email: user.email, name: user.name, role: user.role, isActive: user.isActive };
}
