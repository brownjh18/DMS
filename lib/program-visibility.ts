import type { Prisma } from "@/generated/prisma/client";
import type { AccessContext } from "@/lib/permissions";

export function visibleProgramWhere(userId: string, access: AccessContext): Prisma.ProgramWhereInput {
  if (access.allDepartments) return {};
  return {
    OR: [
      { status: { in: ["PUBLISHED", "ARCHIVED"] } },
      { createdById: userId },
      { departmentId: { in: [...access.visibleDepartmentIds] } },
    ],
  };
}
