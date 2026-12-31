import { db } from "@/lib/db";
import { apiAccess, assert, errorResponse } from "@/lib/api";
import { canManageDepartment } from "@/lib/permissions";
import { buildWorkbook } from "@/lib/excel";
import { renderPdfReport } from "@/lib/pdf";
import { buildDepartmentsReport, type DepartmentReportRow } from "@/lib/reports";
import { fileDownload, PDF_MIME, XLSX_MIME } from "@/lib/download";
import { reportFormatSchema, uuidSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { access } = await apiAccess();
    const url = new URL(request.url);
    const formatResult = reportFormatSchema.safeParse(url.searchParams.get("format"));
    assert(formatResult.success, "Choose PDF or Excel format", 400, "INVALID_FORMAT");
    const format = formatResult.data;
    const rawDepartmentId = url.searchParams.get("departmentId");
    let departmentId: string | undefined;
    if (rawDepartmentId) {
      departmentId = uuidSchema.parse(rawDepartmentId);
      assert(access.allDepartments || canManageDepartment(access, departmentId), "You cannot download this department report", 403, "DEPARTMENT_FORBIDDEN");
    } else {
      assert(access.allDepartments, "Administrator access is required to download the full departments report", 403, "ADMIN_REQUIRED");
    }

    const departments = await db.department.findMany({
      where: departmentId ? { id: departmentId } : {},
      include: {
        meetings: { orderBy: [{ day: "asc" }, { startTime: "asc" }] },
        members: { select: { role: true } },
        programs: { select: { status: true } },
      },
      orderBy: { name: "asc" },
    });
    assert(!departmentId || departments.length > 0, "Department not found", 404, "NOT_FOUND");

    const rows: DepartmentReportRow[] = departments.map((department) => ({
      id: department.id,
      name: department.name,
      description: department.description,
      vision: department.vision,
      location: department.location,
      color: department.color,
      isActive: department.isActive,
      createdAt: department.createdAt.toISOString(),
      meetings: department.meetings.map((meeting) => ({
        day: meeting.day, startTime: meeting.startTime, endTime: meeting.endTime, label: meeting.label, location: meeting.location,
      })),
      memberCount: department.members.length,
      leaderCount: department.members.filter((member) => member.role !== "MEMBER").length,
      programCount: department.programs.length,
      publishedPrograms: department.programs.filter((program) => program.status === "PUBLISHED").length,
    }));

    const document = buildDepartmentsReport(rows);
    const generatedAt = new Date();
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
