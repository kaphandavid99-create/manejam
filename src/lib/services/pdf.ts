import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import type { Table } from "@/lib/services/exports";

const PAGE: [number, number] = [841.89, 595.28]; // A4 landscape
const MARGIN = 36;
const SIZE = 8;
const LINE = 14;

// Standard PDF fonts only support WinAnsi; replace anything else so encoding can't throw.
const clean = (s: string) => s.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "?");

function fit(font: PDFFont, text: string, width: number) {
  let t = clean(text);
  if (font.widthOfTextAtSize(t, SIZE) <= width) return t;
  while (t.length > 1 && font.widthOfTextAtSize(t + "...", SIZE) > width) t = t.slice(0, -1);
  return t + "...";
}

export async function toPdf(table: Table, meta: { orgName: string; generatedAt: string }): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const colWidth = (PAGE[0] - MARGIN * 2) / Math.max(1, table.columns.length);

  let page = pdf.addPage(PAGE);
  let y = PAGE[1] - MARGIN;
  const header = () => {
    page.drawText(clean(`${meta.orgName} - ${table.title}`), { x: MARGIN, y, size: 13, font: bold });
    page.drawText(clean(`Generated ${meta.generatedAt}`), { x: PAGE[0] - MARGIN - 160, y: y + 2, size: SIZE, font, color: rgb(0.4, 0.4, 0.4) });
    y -= 24;
    table.columns.forEach((c, i) => page.drawText(fit(bold, c, colWidth - 4), { x: MARGIN + i * colWidth, y, size: SIZE, font: bold }));
    y -= 4;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE[0] - MARGIN, y }, thickness: 0.7 });
    y -= LINE - 2;
  };
  header();

  for (const row of table.rows) {
    if (y < MARGIN) {
      page = pdf.addPage(PAGE);
      y = PAGE[1] - MARGIN;
      header();
    }
    row.forEach((cell, i) => page.drawText(fit(font, cell, colWidth - 4), { x: MARGIN + i * colWidth, y, size: SIZE, font }));
    y -= LINE;
  }
  if (table.rows.length === 0) page.drawText("No records.", { x: MARGIN, y, size: SIZE + 1, font });
  return pdf.save();
}
