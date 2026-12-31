import "server-only";
import type { Prisma } from "@/generated/prisma/client";

export const registrationRequestInclude = {
  requestedDepartment: { select: { id: true, name: true } },
  reviewedBy: { select: { name: true } },
  createdUser: { select: { id: true, name: true } },
} satisfies Prisma.RegistrationRequestInclude;

/** Strips the stored password hash before returning a request to the browser. */
export function toRegistrationRequestView<T extends { passwordHash?: string }>(request: T): Omit<T, "passwordHash"> {
  const { passwordHash: _passwordHash, ...safe } = request;
  return safe;
}
