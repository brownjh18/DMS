import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { buildWorkbook } from "@/lib/excel";
import { pdfSafeText, renderPdfReport } from "@/lib/pdf";

const generatedAt = new Date("2024-02-05T12:00:00.000Z");

describe("PDF report rendering", () => {
  it("replaces characters unsupported by the standard PDF fonts", () => {
    expect(pdfSafeText("Draft \u2013 Approved \u2192 Published \u2022 \u2019quoted\u2019")).toBe("Draft - Approved -> Published * 'quoted'");
    expect(pdfSafeText("Caf\u00e9\r\nline\u00a0two")).toBe("Caf\u00e9\nline two");
    expect(pdfSafeText("Emoji \u2728")).toBe("Emoji ?");
  });

  it("renders a multi-page PDF with metadata and content", async () => {
    const rows = Array.from({ length: 120 }, (_, index) => [index + 1, `Item ${index + 1}`, "Some description text that wraps across lines when it is long enough"]);
    const bytes = await renderPdfReport({
      title: "Test report",
      subtitle: "Generated for verification",
      generatedAt,
      blocks: [
        { type: "keyValues", items: [{ label: "Total", value: "120" }, { label: "Format", value: "PDF" }] },
        { type: "heading", text: "Analysis" },
        { type: "paragraph", text: "A paragraph of analysis text for the generated PDF report." },
        { type: "heading", text: "Records" },
        {
          type: "table",
          columns: [
            { header: "#", width: 40, align: "right" },
            { header: "Title", width: 160 },
            { header: "Description", width: 240 },
          ],
          rows: rows.map((row) => row.map(String)),
        },
        { type: "spacer", height: 12 },
      ],
    });
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.byteLength).toBeGreaterThan(2000);
    expect(Buffer.from(bytes.slice(0, 5)).toString("latin1")).toBe("%PDF-");
    expect(Buffer.from(bytes).toString("latin1")).toContain("%%EOF");
  });

  it("renders an empty table and empty report without failing", async () => {
    const bytes = await renderPdfReport({
      title: "Empty report",
      generatedAt,
      blocks: [
        { type: "heading", text: "No data" },
        { type: "table", columns: [{ header: "Name", width: 200 }], rows: [] },
      ],
    });
    expect(bytes.byteLength).toBeGreaterThan(500);
  });
});

describe("Excel workbook generation", () => {
  it("builds a readable multi-sheet workbook with headers and rows", async () => {
    const bytes = await buildWorkbook(
      [
        {
          name: "Summary",
          columns: [{ key: "metric", header: "Metric" }, { key: "value", header: "Value" }],
          rows: [{ metric: "Total contacts", value: 3 }, { metric: "Period", value: "Monthly" }],
        },
        {
          name: "Contacts",
          columns: [
            { key: "name", header: "Name" },
            { key: "church", header: "Church" },
            { key: "registered", header: "Registered" },
          ],
          rows: [{ name: "Ada", church: "Grace Church", registered: new Date("2024-01-09T00:00:00.000Z") }],
        },
      ],
      { title: "Test workbook", generatedAt },
    );
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.byteLength).toBeGreaterThan(1000);
    expect(Buffer.from(bytes.slice(0, 2)).toString("latin1")).toBe("PK");

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(bytes as unknown as ArrayBuffer);
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(["Summary", "Contacts"]);
    expect(workbook.getWorksheet("Summary")?.getRow(2).getCell(1).value).toBe("Total contacts");
    expect(workbook.getWorksheet("Contacts")?.getRow(2).getCell(2).value).toBe("Grace Church");
  });

  it("keeps a fallback sheet when there are no columns and sanitises sheet names", async () => {
    const fallback = await buildWorkbook([], { title: "Empty" });
    const emptyWorkbook = new ExcelJS.Workbook();
    await emptyWorkbook.xlsx.load(fallback as unknown as ArrayBuffer);
    expect(emptyWorkbook.worksheets.map((sheet) => sheet.name)).toEqual(["Report"]);

    const bytes = await buildWorkbook([{
      name: "A/very*long:sheet?name[with]characters\\that-exceeds-the-limit",
      columns: [{ key: "name", header: "Name" }],
      rows: [{ name: "Ada" }],
    }]);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(bytes as unknown as ArrayBuffer);
    expect(workbook.worksheets[0].name.length).toBeLessThanOrEqual(31);
    expect(workbook.worksheets[0].name).not.toMatch(/[\\/*?:[\]]/);
  });
});
