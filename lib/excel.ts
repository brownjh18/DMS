import ExcelJS from "exceljs";

export type ExportCell = string | number | boolean | Date | null | undefined;
export type ExportColumn = { key: string; header: string; width?: number };
export type ExportSheet = { name: string; columns: ExportColumn[]; rows: Record<string, ExportCell>[] };

const HEADER_FILL = "FF5146D8";
const STRIPE_FILL = "FFF5F6FA";

function safeSheetName(name: string) {
  const cleaned = name.replace(/[\\/*?:[\]]/g, " ").trim().slice(0, 31);
  return cleaned || "Sheet";
}

function autoWidth(column: ExportColumn, rows: Record<string, ExportCell>[]) {
  if (column.width) return column.width;
  let length = column.header.length;
  for (const row of rows.slice(0, 200)) {
    const value = row[column.key];
    if (value instanceof Date) length = Math.max(length, 10);
    else if (value !== null && value !== undefined) length = Math.max(length, String(value).length);
  }
  return Math.min(52, Math.max(11, length + 3));
}

/** Builds a formatted multi-sheet .xlsx workbook from plain data. */
export async function buildWorkbook(sheets: ExportSheet[], meta?: { title?: string; creator?: string; generatedAt?: Date }): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = meta?.creator ?? "DMS Church Management";
  workbook.title = meta?.title ?? "DMS report";
  workbook.created = meta?.generatedAt ?? new Date();
  workbook.modified = meta?.generatedAt ?? new Date();

  for (const sheet of sheets) {
    if (!sheet.columns.length) continue;
    const worksheet = workbook.addWorksheet(safeSheetName(sheet.name), {
      views: [{ state: "frozen", ySplit: 1 }],
      properties: { defaultRowHeight: 17 },
    });
    worksheet.columns = sheet.columns.map((column) => ({
      header: column.header,
      key: column.key,
      width: autoWidth(column, sheet.rows),
    }));
    const header = worksheet.getRow(1);
    header.height = 22;
    header.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEADER_FILL } };
    header.alignment = { vertical: "middle", horizontal: "left" };
    header.eachCell((cell) => {
      cell.border = { bottom: { style: "thin", color: { argb: "FF4036B5" } } };
    });

    sheet.rows.forEach((row, index) => {
      const added = worksheet.addRow(sheet.columns.map((column) => row[column.key] ?? ""));
      added.font = { size: 10, color: { argb: "FF172033" } };
      added.alignment = { vertical: "top", wrapText: true };
      if (index % 2 === 1) {
        added.eachCell((cell) => {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: STRIPE_FILL } };
        });
      }
      added.eachCell((cell) => {
        cell.border = { bottom: { style: "hair", color: { argb: "FFE6E9F0" } } };
      });
    });

    if (sheet.rows.length) {
      worksheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: sheet.rows.length + 1, column: sheet.columns.length },
      };
    }
  }

  if (!workbook.worksheets.length) workbook.addWorksheet("Report");
  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}
