/**
 * Langkah kerja hanya boleh berasal dari daftar ini. Kosong sampai ada dokumen resmi yang cocok dengan mesinnya
 * dan disahkan orang yang berwenang. Jangan mengisinya dari ringkasan manual atau dari tulisan AI.
 */
export interface Procedure {
  id: string; title: string;
  document: string; revision: string; page: string;
  /** Komponen dan identitas yang dicakup dokumen. Semuanya harus sama dengan yang terpasang. */
  component_key: string; manufacturer: string; model: string; series: string;
  /** Termasuk isolasi energi. */
  prerequisites: string[];
  /** Ditampilkan utuh. */
  steps: string[];
  reviewer: string; reviewed_at: string; valid_until: string;
}
export const PROCEDURES: Procedure[] = [];

export interface InstalledComponent { component_key: string; manufacturer?: string | null; model?: string | null; series?: string | null; identity_status?: string | null }
const filled = (value: unknown): value is string => typeof value === 'string' && !!value.trim();
const day = (value: string) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(value) : NaN);

/** Satu syarat yang tidak cocok sudah cukup untuk menolak. */
export function procedureApplies(procedure: Procedure, component: InstalledComponent, now = Date.now()): boolean {
  const same = (a: string, b?: string | null) => filled(a) && filled(b) && a.trim().toLowerCase() === b.trim().toLowerCase();
  return [procedure.id, procedure.title, procedure.document, procedure.revision, procedure.page, procedure.reviewer].every(filled)
    && procedure.prerequisites.length > 0 && procedure.prerequisites.every(filled) && procedure.steps.length > 0 && procedure.steps.every(filled)
    && day(procedure.reviewed_at) <= now && day(procedure.valid_until) >= now
    && component.identity_status === 'verified' && procedure.component_key === component.component_key
    && same(procedure.manufacturer, component.manufacturer) && same(procedure.model, component.model) && same(procedure.series, component.series);
}
export const showProcedure = (procedure: Procedure) => [
  `Prosedur: ${procedure.title}`,
  `Dokumen: ${procedure.document}, revisi ${procedure.revision}, halaman ${procedure.page}`,
  `Ditinjau oleh ${procedure.reviewer} pada ${procedure.reviewed_at}, berlaku sampai ${procedure.valid_until}`,
  '', 'Syarat sebelum mulai:', ...procedure.prerequisites.map((text) => `- ${text}`),
  '', 'Langkah:', ...procedure.steps.map((text, index) => `${index + 1}. ${text}`),
].join('\n');
