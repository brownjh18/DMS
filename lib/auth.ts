import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { buildAccess, type AccessContext } from "@/lib/permissions";
import type { User } from "@/generated/prisma/client";

export const SESSION_COOKIE = "dms_session";
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;
export type SafeUser = Omit<User, "passwordHash">;

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.session.create({ data: { userId, tokenHash: hashToken(token), expiresAt } });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  store.delete(SESSION_COOKIE);
}

export const getCurrentUser = cache(async (): Promise<SafeUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt <= new Date() || !session.user.isActive) return null;

  const { passwordHash: _passwordHash, ...user } = session.user;
  return user;
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect("/account/password");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "CHURCH_ADMIN") redirect("/dashboard");
  return user;
}

export async function loadAccess(userId: string, role: Role = "MEMBER"): Promise<AccessContext> {
  const [memberships, departments] = await Promise.all([
    db.departmentMember.findMany({
      where: { userId },
      include: { permissions: { select: { permission: true } } },
    }),
    role === "CHURCH_ADMIN" ? db.department.findMany({ where: { isActive: true }, select: { id: true } }) : Promise.resolve([]),
  ]);
  return buildAccess(userId, role, memberships, departments.map((department) => department.id));
}

export async function requireAccess() {
  const user = await requireUser();
  const access = await loadAccess(user.id, user.role);
  return { user, access };
}

type Role = User["role"];
