import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

export type PdfColumn = { header: string; width: number; align?: "left" | "right" };
export type PdfBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "keyValues"; items: { label: string; value: string }[] }
  | { type: "table"; columns: PdfColumn[]; rows: string[][] }
  | { type: "spacer"; height?: number };

export type PdfReportInput = {
  title: string;
  subtitle?: string;
  generatedAt: Date;
  blocks: PdfBlock[];
};

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 36;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const COLORS = {
  ink: rgb(0.09, 0.125, 0.2),
  muted: rgb(0.42, 0.455, 0.52),
  primary: rgb(0.318, 0.275, 0.847),
  line: rgb(0.86, 0.875, 0.91),
  soft: rgb(0.965, 0.968, 0.98),
  white: rgb(1, 1, 1),
};

const REPLACEMENTS: Record<string, string> = {
  "\u2013": "-", "\u2014": "-", "\u2192": "->", "\u2190": "<-", "\u2022": "*", "\u00b7": "-",
  "\u2026": "...", "\u2019": "'", "\u2018": "'", "\u201c": '"', "\u201d": '"', "\u00d7": "x",
  "\u2713": "v", "\u00a0": " ", "\u2011": "-", "\u2212": "-",
};

/** Reduces text to characters safely representable by the PDF standard fonts. */
export function pdfSafeText(value: string): string {
  let output = "";
  for (const char of value.replace(/\r\n?/g, "\n")) {
    if (char === "\n") { output += "\n"; continue; }
    if (char === "\t") { output += " "; continue; }
    const replacement = REPLACEMENTS[char];
    if (replacement !== undefined) { output += replacement; continue; }
    const code = char.codePointAt(0) ?? 63;
    if ((code >= 32 && code <= 126) || (code >= 160 && code <= 255)) output += char;
    else output += "?";
  }
  return output;
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of pdfSafeText(text).split("\n")) {
    if (!paragraph.trim()) { lines.push(""); continue; }
    let current = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) { current = candidate; continue; }
      if (current) lines.push(current);
      if (font.widthOfTextAtSize(word, size) <= maxWidth) { current = word; continue; }
      let chunk = "";
      for (const char of word) {
        if (font.widthOfTextAtSize(chunk + char, size) > maxWidth && chunk) { lines.push(chunk); chunk = char; }
        else chunk += char;
      }
      current = chunk;
    }
    lines.push(current);
  }
  return lines.length ? lines : [""];
}

function formatGenerated(date: Date) {
  const iso = date.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

class PdfWriter {
  private readonly pages: PDFPage[] = [];
  private page!: PDFPage;
  private y = 0;

  constructor(
    private readonly doc: PDFDocument,
    private readonly regular: PDFFont,
    private readonly bold: PDFFont,
    private readonly title: string,
    private readonly subtitle: string | undefined,
    private readonly generatedAt: Date,
  ) {}

  start() {
    this.addPage();
    this.y -= 12;
    this.page.drawText(pdfSafeText(this.title), { x: MARGIN, y: this.y, size: 20, font: this.bold, color: COLORS.ink });
    this.y -= 18;
    if (this.subtitle) {
      this.page.drawText(pdfSafeText(this.subtitle), { x: MARGIN, y: this.y, size: 10, font: this.regular, color: COLORS.muted });
      this.y -= 14;
    }
    this.page.drawText(pdfSafeText(`Generated ${formatGenerated(this.generatedAt)}`), { x: MARGIN, y: this.y, size: 8.5, font: this.regular, color: COLORS.muted });
    this.y -= 10;
    this.page.drawLine({ start: { x: MARGIN, y: this.y }, end: { x: PAGE_WIDTH - MARGIN, y: this.y }, thickness: 1, color: COLORS.primary });
    this.y -= 18;
  }

  private addPage() {
    this.page = this.doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    this.pages.push(this.page);
    this.y = PAGE_HEIGHT - MARGIN;
  }

  private ensure(height: number) {
    if (this.y - height < MARGIN + 24) {
      this.addPage();
      this.y -= 10;
    }
  }

  heading(text: string) {
    this.ensure(34);
    this.y -= 8;
    this.page.drawText(pdfSafeText(text), { x: MARGIN, y: this.y, size: 12.5, font: this.bold, color: COLORS.ink });
    this.y -= 6;
    this.page.drawLine({ start: { x: MARGIN, y: this.y }, end: { x: MARGIN + 46, y: this.y }, thickness: 2, color: COLORS.primary });
    this.y -= 12;
  }

  paragraph(text: string) {
    const size = 9.5;
    const lineHeight = 13;
    const lines = wrapText(text, this.regular, size, CONTENT_WIDTH);
    for (const line of lines) {
      this.ensure(lineHeight);
      this.page.drawText(line, { x: MARGIN, y: this.y, size, font: this.regular, color: COLORS.ink });
      this.y -= lineHeight;
    }
    this.y -= 4;
  }

  keyValues(items: { label: string; value: string }[]) {
    if (!items.length) return;
    const columns = 2;
    const cardWidth = CONTENT_WIDTH / columns;
    const height = 37;
    for (let index = 0; index < items.length; index += columns) {
      this.ensure(height + 6);
      const row = items.slice(index, index + columns);
      row.forEach((item, column) => {
        const x = MARGIN + column * cardWidth;
        this.page.drawRectangle({ x, y: this.y - height + 8, width: cardWidth - 6, height, color: COLORS.soft, borderColor: COLORS.line, borderWidth: 0.6 });
        this.page.drawText(pdfSafeText(item.label).toUpperCase(), { x: x + 9, y: this.y - 5, size: 6.5, font: this.bold, color: COLORS.muted });
        const valueLines = wrapText(item.value, this.bold, 10.5, cardWidth - 24).slice(0, 1);
        this.page.drawText(valueLines[0] ?? "-", { x: x + 9, y: this.y - 21, size: 10.5, font: this.bold, color: COLORS.ink });
      });
      this.y -= height + 6;
    }
    this.y -= 4;
  }

  table(columns: PdfColumn[], rows: string[][]) {
    if (!columns.length) return;
    const totalWidth = columns.reduce((sum, column) => sum + column.width, 0) || 1;
    const widths = columns.map((column) => (column.width / totalWidth) * CONTENT_WIDTH);
    const fontSize = 7.8;
    const lineHeight = 10;
    const padX = 4;
    const padY = 4;

    const drawHeader = () => {
      const headerHeight = 20;
      this.ensure(headerHeight + 22);
      let x = MARGIN;
      this.page.drawRectangle({ x: MARGIN, y: this.y - headerHeight + 6, width: CONTENT_WIDTH, height: headerHeight, color: COLORS.primary });
      columns.forEach((column, index) => {
        const text = wrapText(column.header, this.bold, 7.4, widths[index] - padX * 2)[0] ?? "";
        const textWidth = this.bold.widthOfTextAtSize(text, 7.4);
        const textX = column.align === "right" ? x + widths[index] - padX - textWidth : x + padX;
        this.page.drawText(text, { x: textX, y: this.y - 7, size: 7.4, font: this.bold, color: COLORS.white });
        x += widths[index];
      });
      this.y -= headerHeight;
    };

    drawHeader();
    if (!rows.length) {
      this.ensure(22);
      this.page.drawText("No records available.", { x: MARGIN + padX, y: this.y - 8, size: fontSize, font: this.regular, color: COLORS.muted });
      this.y -= 24;
      return;
    }

    let zebra = false;
    for (const row of rows) {
      const cellLines = columns.map((_, index) => wrapText(String(row[index] ?? ""), this.regular, fontSize, Math.max(12, widths[index] - padX * 2)));
      const lineCount = Math.max(1, ...cellLines.map((lines) => lines.length));
      const rowHeight = lineCount * lineHeight + padY * 2;
      if (this.y - rowHeight < MARGIN + 24) {
        this.addPage();
        this.y -= 10;
        drawHeader();
        zebra = false;
      }
      if (zebra) {
        this.page.drawRectangle({ x: MARGIN, y: this.y - rowHeight + 4, width: CONTENT_WIDTH, height: rowHeight, color: COLORS.soft });
      }
      let x = MARGIN;
      cellLines.forEach((lines, columnIndex) => {
        let lineY = this.y - padY;
        for (const line of lines) {
          const textWidth = this.regular.widthOfTextAtSize(line, fontSize);
          const align = columns[columnIndex].align;
          const textX = align === "right" ? x + widths[columnIndex] - padX - textWidth : x + padX;
          this.page.drawText(line, { x: textX, y: lineY, size: fontSize, font: this.regular, color: COLORS.ink });
          lineY -= lineHeight;
        }
        x += widths[columnIndex];
      });
      this.y -= rowHeight;
      this.page.drawLine({ start: { x: MARGIN, y: this.y + 4 }, end: { x: PAGE_WIDTH - MARGIN, y: this.y + 4 }, thickness: 0.5, color: COLORS.line });
      zebra = !zebra;
    }
    this.y -= 10;
  }

  spacer(height = 10) {
    this.y -= height;
  }

  finish() {
    const total = this.pages.length;
    this.pages.forEach((page, index) => {
      const y = 20;
      page.drawLine({ start: { x: MARGIN, y: y + 11 }, end: { x: PAGE_WIDTH - MARGIN, y: y + 11 }, thickness: 0.5, color: COLORS.line });
      page.drawText(pdfSafeText(`${this.title} - DMS Church Management`), { x: MARGIN, y, size: 7.5, font: this.regular, color: COLORS.muted });
      const label = `Page ${index + 1} of ${total}`;
      const labelWidth = this.regular.widthOfTextAtSize(label, 7.5);
      page.drawText(label, { x: PAGE_WIDTH - MARGIN - labelWidth, y, size: 7.5, font: this.regular, color: COLORS.muted });
    });
  }
}

export async function renderPdfReport(input: PdfReportInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(pdfSafeText(input.title));
  doc.setSubject(pdfSafeText(input.subtitle ?? "DMS church report"));
  doc.setCreator("DMS Church Management");
  doc.setProducer("DMS Church Management");
  doc.setCreationDate(input.generatedAt);
  doc.setModificationDate(input.generatedAt);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const writer = new PdfWriter(doc, regular, bold, input.title, input.subtitle, input.generatedAt);
  writer.start();
  for (const block of input.blocks) {
    if (block.type === "heading") writer.heading(block.text);
    else if (block.type === "paragraph") writer.paragraph(block.text);
    else if (block.type === "keyValues") writer.keyValues(block.items);
    else if (block.type === "table") writer.table(block.columns, block.rows);
    else if (block.type === "spacer") writer.spacer(block.height);
  }
  writer.finish();
  return doc.save();
}
