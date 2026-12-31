import { db } from "@/lib/db";
import { apiAdmin, assert, errorResponse } from "@/lib/api";
import { buildWorkbook } from "@/lib/excel";
import { renderPdfReport } from "@/lib/pdf";
import { buildUsersReport, type UserReportRow } from "@/lib/reports";
import { fileDownload, PDF_MIME, XLSX_MIME } from "@/lib/download";
import { reportFormatSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await apiAdmin();
    const url = new URL(request.url);
    const formatResult = reportFormatSchema.safeParse(url.searchParams.get("format"));
    assert(formatResult.success, "Choose PDF or Excel format", 400, "INVALID_FORMAT");
    const format = formatResult.data;

    const users = await db.user.findMany({
      include: {
        memberships: {
          include: { department: { select: { name: true, isActive: true } }, permissions: { select: { permission: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });
    const rows: UserReportRow[] = users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      mustChangePassword: user.mustChangePassword,
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      createdAt: user.createdAt.toISOString(),
      departments: user.memberships.map((membership) => ({
        name: membership.department.name,
        role: membership.role,
        isActive: membership.department.isActive,
        permissions: membership.permissions.map((item) => item.permission),
      })),
    }));

    const generatedAt = new Date();
    const document = buildUsersReport(rows);
    const date = generatedAt.toISOString().slice(0, 10);
    if (format === "pdf") {
      const bytes = await renderPdfReport({ title: document.title, subtitle: document.subtitle, generatedAt, blocks: document.blocks });
      return fileDownload(bytes, `${document.filenameBase}-${date}.pdf`, PDF_MIME);
    }
    const bytes = await buildWorkbook(document.sheets, { title: document.title, generatedAt });
    return fileDownload(bytes, `${document.filenameBase}-${date}.xlsx`, XLSX_MIME);
  } catch (error) {
    return errorResponse(error);
  }
}
