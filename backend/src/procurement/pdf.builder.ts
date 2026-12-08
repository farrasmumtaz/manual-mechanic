import { Injectable } from '@nestjs/common';
import { formatIdr } from './procurement.math';

interface PdfLine {
  text: string;
  size?: number;
  bold?: boolean;
  gapBefore?: number;
}

/** Escape special characters for PDF literal strings (ASCII-safe printable Latin). */
function pdfEscape(input: string): string {
  const normalized = input
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E]/g, ' ');
  return normalized.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Pure TypeScript PDF 1.4 generator using built-in Type1 Helvetica/Helvetica-Bold fonts.
 * Zero external runtime dependencies or AFM disk reads, so it works identically in Node, Jest, and Vercel serverless bundles.
 */
function renderSimplePdf(lines: PdfLine[]): Buffer {
  const pageWidth = 595; // A4 pt
  const pageHeight = 842;
  const marginX = 48;
  const marginTop = 52;
  const marginBottom = 48;

  const pages: string[][] = [];
  let currentOps: string[] = [];
  let y = pageHeight - marginTop;

  const pushPage = () => {
    if (currentOps.length) pages.push(currentOps);
    currentOps = [];
    y = pageHeight - marginTop;
  };

  for (const line of lines) {
    const size = line.size ?? 10;
    const font = line.bold ? 'F2' : 'F1';
    const lineHeight = Math.round(size * 1.45);
    const maxChars = Math.max(40, Math.floor((pageWidth - marginX * 2) / (size * 0.54)));
    const wrapped = wrapText(line.text, maxChars);

    if (line.gapBefore) y -= line.gapBefore;

    for (const seg of wrapped) {
      if (y - lineHeight < marginBottom) pushPage();
      currentOps.push(`BT /${font} ${size} Tf ${marginX} ${y} Td (${pdfEscape(seg)}) Tj ET`);
      y -= lineHeight;
    }
  }
  pushPage();

  // Build PDF objects:
  // 1: Catalog, 2: Pages, 3: Helvetica (F1), 4: Helvetica-Bold (F2), then pairs of (Page, ContentStream)
  const objects: string[] = [];
  const pageObjectIds: number[] = [];
  const firstPageObjId = 5;

  for (let i = 0; i < pages.length; i++) {
    pageObjectIds.push(firstPageObjId + i * 2);
  }

  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`);
  objects.push(`3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);
  objects.push(`4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`);

  for (let i = 0; i < pages.length; i++) {
    const pageId = firstPageObjId + i * 2;
    const contentId = pageId + 1;
    const stream = pages[i].join('\n');
    const byteLen = Buffer.byteLength(stream, 'utf8');
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`,
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${byteLen} >>\nstream\n${stream}\nendstream\nendobj\n`,
    );
  }

  const header = '%PDF-1.4\n';
  const chunks: Buffer[] = [Buffer.from(header, 'utf8')];
  const offsets: number[] = [0]; // object 0
  let offset = Buffer.byteLength(header, 'utf8');

  for (const obj of objects) {
    offsets.push(offset);
    const buf = Buffer.from(obj, 'utf8');
    chunks.push(buf);
    offset += buf.length;
  }

  const xrefOffset = offset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(Buffer.from(xref + trailer, 'utf8'));
  return Buffer.concat(chunks);
}

export interface PurchaseOrderPdfSnapshot {
  po_number: string;
  version: number;
  status: string;
  is_demo: boolean;
  issued_at: string;
  pump_id: string;
  pump_name: string;
  component_id: string | null;
  case_id: string | null;
  supplier_name: string;
  supplier_city: string;
  offer_source: string;
  estimated_delivery_days: number;
  currency: string;
  subtotal_idr: number;
  shipping_idr: number;
  tax_idr: number;
  total_idr: number;
  approved_by: string | null;
  approved_at: string | null;
  snapshot_hash: string;
  recommendation_reason: string;
  lines: Array<{
    spare_part_id: string;
    part_number: string;
    part_name: string;
    qty: number;
    unit_price_idr: number;
    line_total_idr: number;
  }>;
}

export interface WorkOrderPdfSnapshot {
  id: string;
  case_id: string | null;
  pump_id: string;
  pump_name: string;
  component_id: string | null;
  title: string;
  description: string;
  priority: string;
  status: string;
  technician_name: string | null;
  scheduled_at: string | null;
  part: string | null;
  created_at: string;
  closed_at: string | null;
  is_demo: boolean;
}

@Injectable()
export class PdfBuilderService {
  buildPurchaseOrderPdf(po: PurchaseOrderPdfSnapshot): Buffer {
    const lines: PdfLine[] = [];
    if (po.is_demo) {
      lines.push({ text: '*** DEMO - DATA SIMULASI NONKOMERSIAL (BUKAN PESANAN KOMERSIAL NYATA) ***', size: 11, bold: true });
    }
    lines.push({ text: 'MANUALMECHANIC v2 - PURCHASE ORDER (PO)', size: 16, bold: true, gapBefore: 8 });
    lines.push({ text: `Nomor Dokumen: ${po.po_number} | Versi: v${po.version} | Status: ${po.status}`, size: 10, bold: true, gapBefore: 4 });
    lines.push({ text: `Tanggal Terbit: ${po.issued_at} | Snapshot Hash: ${po.snapshot_hash.slice(0, 16)}`, size: 9 });

    lines.push({ text: 'INFORMASI ASET & KASUS', size: 11, bold: true, gapBefore: 12 });
    lines.push({ text: `Unit Aset: ${po.pump_id} (${po.pump_name})` });
    lines.push({ text: `Komponen: ${po.component_id ?? '-'} | Kasus Maintenance: ${po.case_id ?? '-'}` });

    lines.push({ text: 'INFORMASI SUPPLIER', size: 11, bold: true, gapBefore: 10 });
    lines.push({ text: `Supplier: ${po.supplier_name} (${po.supplier_city})` });
    lines.push({ text: `Sumber Penawaran: ${po.offer_source} | Estimasi Pengiriman: ${po.estimated_delivery_days} hari` });

    lines.push({ text: 'RINCIAN SPAREPART & BIAYA', size: 11, bold: true, gapBefore: 12 });
    for (const line of po.lines) {
      lines.push({
        text: `- [${line.part_number}] ${line.part_name} (${line.spare_part_id}) | Qty: ${line.qty} x ${formatIdr(line.unit_price_idr)} = ${formatIdr(line.line_total_idr)}`,
      });
    }
    lines.push({ text: `Subtotal Part: ${formatIdr(po.subtotal_idr)}`, gapBefore: 6 });
    lines.push({ text: `Ongkos Kirim: ${formatIdr(po.shipping_idr)}` });
    lines.push({ text: `Pajak: ${formatIdr(po.tax_idr)}` });
    lines.push({ text: `TOTAL (${po.currency}): ${formatIdr(po.total_idr)}`, size: 12, bold: true, gapBefore: 4 });

    lines.push({ text: 'PERSETUJUAN & ALASAN REKOMENDASI', size: 11, bold: true, gapBefore: 12 });
    lines.push({ text: `Disetujui Oleh: ${po.approved_by ?? 'Belum disetujui'} | Waktu Approval: ${po.approved_at ?? '-'}` });
    lines.push({ text: `Alasan Rekomendasi: ${po.recommendation_reason}` });
    lines.push({
      text: 'Catatan: Status DISPATCHED menandakan PO telah dikirim ke tujuan demo; bukan bukti konfirmasi supplier, penerimaan barang, atau pembayaran.',
      size: 8,
      gapBefore: 12,
    });
    return renderSimplePdf(lines);
  }

  buildWorkOrderPdf(wo: WorkOrderPdfSnapshot): Buffer {
    const lines: PdfLine[] = [];
    if (wo.is_demo) {
      lines.push({ text: '*** DEMO - WORK ORDER SIMULASI ***', size: 11, bold: true });
    }
    lines.push({ text: 'MANUALMECHANIC v2 - WORK ORDER (WO)', size: 16, bold: true, gapBefore: 8 });
    lines.push({ text: `Nomor WO: ${wo.id} | Status: ${wo.status} | Prioritas: ${wo.priority}`, size: 10, bold: true, gapBefore: 4 });
    lines.push({ text: `Dibuat: ${wo.created_at} | Ditutup: ${wo.closed_at ?? '-'}`, size: 9 });

    lines.push({ text: 'IDENTITAS ASET & KASUS', size: 11, bold: true, gapBefore: 12 });
    lines.push({ text: `Unit Aset: ${wo.pump_id} (${wo.pump_name})` });
    lines.push({ text: `Komponen: ${wo.component_id ?? '-'} | Kasus Terkait: ${wo.case_id ?? '-'}` });

    lines.push({ text: 'PENUGASAN & SPAREPART', size: 11, bold: true, gapBefore: 10 });
    lines.push({ text: `Judul Pekerjaan: ${wo.title}` });
    lines.push({ text: `Teknisi: ${wo.technician_name ?? 'Belum ditugaskan'} | Jadwal: ${wo.scheduled_at ?? '-'}` });
    lines.push({ text: `Sparepart Terkait: ${wo.part || '-'}` });

    lines.push({ text: 'DESKRIPSI & INSTRUKSI', size: 11, bold: true, gapBefore: 10 });
    lines.push({ text: wo.description || '-' });
    return renderSimplePdf(lines);
  }
}
