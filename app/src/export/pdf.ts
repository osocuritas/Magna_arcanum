import { PDFDocument, rgb } from "pdf-lib";
import { cropMarkSegments, PDF, cardRectMm } from "../model/geometry.ts";
import { dataUrlToBytes } from "../library/repository.ts";

const POINT = 72 / 25.4;

function pt(mm: number): number {
  return mm * POINT;
}

export async function buildPdf(pngs: string[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const marks = cropMarkSegments();
  for (let start = 0; start < pngs.length; start += 9) {
    const page = pdf.addPage([pt(PDF.pageW), pt(PDF.pageH)]);
    const slice = pngs.slice(start, start + 9);
    for (let index = 0; index < slice.length; index += 1) {
      const image = await pdf.embedPng(dataUrlToBytes(slice[index]));
      const rect = cardRectMm(index);
      page.drawImage(image, {
        x: pt(rect.x),
        y: pt(PDF.pageH - rect.y - rect.h),
        width: pt(rect.w),
        height: pt(rect.h),
      });
    }
    for (const mark of marks) {
      page.drawLine({
        start: { x: pt(mark.x1), y: pt(PDF.pageH - mark.y1) },
        end: { x: pt(mark.x2), y: pt(PDF.pageH - mark.y2) },
        thickness: pt(PDF.markStroke),
        color: rgb(0, 0, 0),
      });
    }
  }
  return pdf.save();
}
