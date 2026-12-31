import "server-only";
import { db } from "@/lib/db";
import { AppError } from "@/lib/api";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 12;

function keysFor(ip: string, email: string) {
  return [`login:ip:${ip}`, `login:email:${email.toLowerCase()}`];
}

export async function assertLoginAllowed(ip: string, email: string) {
  const now = new Date();
  const limits = await db.rateLimit.findMany({ where: { key: { in: keysFor(ip, email) }, expiresAt: { gt: now } } });
  if (limits.some((limit) => limit.count >= MAX_FAILED_ATTEMPTS)) {
    throw new AppError("Too many failed sign-in attempts. Try again in 15 minutes.", 429, "LOGIN_THROTTLED");
  }
}

export async function recordFailedLogin(ip: string, email: string) {
  const expiresAt = new Date(Date.now() + WINDOW_MS);
  for (const key of keysFor(ip, email)) {
    await db.rateLimit.updateMany({ where: { key, expiresAt: { lte: new Date() } }, data: { count: 0, expiresAt } });
    await db.rateLimit.upsert({
      where: { key },
      create: { key, count: 1, expiresAt },
      update: { count: { increment: 1 }, expiresAt },
    });
  }
}

export async function clearFailedLogins(ip: string, email: string) {
  await db.rateLimit.deleteMany({ where: { key: { in: keysFor(ip, email) } } });
}

export async function clientIp(headers: Headers) {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}
