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

/** Counts an action against a fixed-window limit stored in PostgreSQL. */
export async function consumeRateLimit(key: string, options: { max: number; windowMs: number; message?: string }) {
  const now = new Date();
  const existing = await db.rateLimit.findUnique({ where: { key } });
  const active = Boolean(existing && existing.expiresAt > now);
  if (active && existing && existing.count >= options.max) {
    throw new AppError(options.message ?? "Too many attempts. Please try again later.", 429, "RATE_LIMITED");
  }
  const expiresAt = active && existing ? existing.expiresAt : new Date(now.getTime() + options.windowMs);
  await db.rateLimit.upsert({
    where: { key },
    create: { key, count: 1, expiresAt },
    update: { count: (active && existing ? existing.count : 0) + 1, expiresAt },
  });
}
