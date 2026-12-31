import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/api";
import { canApproveProgram, canEditProgram, canPublishProgram, canViewProgram, type AccessContext } from "@/lib/permissions";
import type { SafeUser } from "@/lib/auth";

export const programInclude = {
  department: { select: { id: true, name: true, color: true } },
  createdBy: { select: { id: true, name: true, email: true } },
  items: { orderBy: { position: "asc" as const } },
  events: { include: { actor: { select: { id: true, name: true } } }, orderBy: { createdAt: "desc" as const }, take: 30 },
} satisfies Prisma.ProgramInclude;

export async function findVisibleProgram(id: string, user: SafeUser, access: AccessContext) {
  const program = await db.program.findUnique({ where: { id }, include: programInclude });
  if (!program || !canViewProgram(access, program)) throw new AppError("Program not found", 404, "PROGRAM_NOT_FOUND");
  return program;
}

export function assertProgramEdit(access: AccessContext, program: { departmentId: string | null; status: string }) {
  if (program.status !== "DRAFT") throw new AppError("Return the program to draft before editing it", 409, "PROGRAM_LOCKED");
  if (!canEditProgram(access, program.departmentId)) throw new AppError("You cannot edit this program", 403, "PROGRAM_FORBIDDEN");
}

export function assertProgramApproval(access: AccessContext, program: { departmentId: string | null }) {
  if (!canApproveProgram(access, program.departmentId)) throw new AppError("You cannot approve this program", 403, "APPROVAL_FORBIDDEN");
}

export function assertProgramPublish(access: AccessContext, program: { departmentId: string | null }) {
  if (!canPublishProgram(access, program.departmentId)) throw new AppError("You cannot publish this program", 403, "PUBLISH_FORBIDDEN");
}
