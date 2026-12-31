import { db } from "@/lib/db";
import { apiAdmin, assert, errorResponse } from "@/lib/api";
import { buildWorkbook } from "@/lib/excel";
import { renderPdfReport } from "@/lib/pdf";
import { buildProgramsReport, type ProgramReportRow } from "@/lib/reports";
import { fileDownload, PDF_MIME, XLSX_MIME } from "@/lib/download";
import { reportFormatSchema, uuidSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await apiAdmin();
    const url = new URL(request.url);
    const formatResult = reportFormatSchema.safeParse(url.searchParams.get("format"));
    assert(formatResult.success, "Choose PDF or Excel format", 400, "INVALID_FORMAT");
    const format = formatResult.data;
    const rawDepartmentId = url.searchParams.get("departmentId");
    const departmentId = rawDepartmentId ? uuidSchema.parse(rawDepartmentId) : undefined;

    const programs = await db.program.findMany({
      where: departmentId ? { departmentId } : {},
      include: { department: { select: { name: true } }, createdBy: { select: { name: true } }, _count: { select: { items: true } } },
      orderBy: [{ serviceDate: "desc" }, { createdAt: "desc" }],
    });
    const rows: ProgramReportRow[] = programs.map((program) => ({
      id: program.id,
      title: program.title,
      department: program.department?.name ?? null,
      status: program.status,
      serviceDate: program.serviceDate.toISOString().slice(0, 10),
      startTime: program.startTime,
      location: program.location,
      createdBy: program.createdBy.name,
      itemCount: program._count.items,
      createdAt: program.createdAt.toISOString(),
      updatedAt: program.updatedAt.toISOString(),
    }));

    const generatedAt = new Date();
    const document = buildProgramsReport(rows, generatedAt);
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
