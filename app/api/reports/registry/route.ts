import { db } from "@/lib/db";
import { apiAccess, assert, errorResponse } from "@/lib/api";
import { buildWorkbook } from "@/lib/excel";
import { renderPdfReport } from "@/lib/pdf";
import { fileDownload, PDF_MIME, XLSX_MIME } from "@/lib/download";
import { buildRegistryReport, isRegistryPeriod, REGISTRY_PERIODS, type RegistryGender } from "@/lib/registry-analysis";
import { reportFormatSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await apiAccess();
    const url = new URL(request.url);
    const formatResult = reportFormatSchema.safeParse(url.searchParams.get("format"));
    assert(formatResult.success, "Choose PDF or Excel format", 400, "INVALID_FORMAT");
    const format = formatResult.data;

    const periodParam = url.searchParams.get("period");
    const period = periodParam === null || periodParam === "" ? "monthly" : periodParam;
    assert(isRegistryPeriod(period), `Choose one of these periods: ${REGISTRY_PERIODS.join(", ")}`, 400, "INVALID_PERIOD");

    const dateParam = url.searchParams.get("date");
    let asOf = new Date();
    if (dateParam) {
      assert(/^\d{4}-\d{2}-\d{2}$/.test(dateParam), "Use YYYY-MM-DD for the report date", 400, "INVALID_DATE");
      asOf = new Date(`${dateParam}T12:00:00.000Z`);
      assert(!Number.isNaN(asOf.getTime()) && asOf.toISOString().slice(0, 10) === dateParam, "Use a valid report date", 400, "INVALID_DATE");
    }

    const contacts = await db.registryContact.findMany({
      select: { id: true, name: true, contact: true, residence: true, church: true, gender: true, notes: true, createdAt: true, updatedAt: true },
      orderBy: { name: "asc" },
    });
    const document = buildRegistryReport(
      contacts.map((contact) => ({ ...contact, gender: contact.gender as RegistryGender })),
      { period, asOf },
    );
    const generatedAt = new Date();
    if (format === "pdf") {
      const bytes = await renderPdfReport({ title: document.title, subtitle: document.subtitle, generatedAt, blocks: document.blocks });
      return fileDownload(bytes, `${document.filenameBase}.pdf`, PDF_MIME);
    }
    const bytes = await buildWorkbook(document.sheets, { title: document.title, generatedAt });
    return fileDownload(bytes, `${document.filenameBase}.xlsx`, XLSX_MIME);
  } catch (error) {
    return errorResponse(error);
  }
}
