import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { CONFIG } from '../config';
import { DbService } from '../db/db.service';

export interface Hit {
  source: string; locator: string; heading: string; score: number; kind: string; citation: string; text: string;
  pump_id?: string; fault?: string;
  scope?: 'general' | 'specific';
  document?: Omit<ManualMetadata, 'applicability'>;
  location?: CitationLocation;
}
type CitationLocation = { section?: string; pdf_page?: number; printed_page?: string };
interface ManualMetadata {
  scope: 'general' | 'specific';
  manufacturer?: string;
  document_number?: string;
  revision?: string;
  url?: string;
  applicability?: { component_id: string; model: string; series: string; source: string; reviewed_by: string }[];
}
interface ManualComponent {
  id: string;
  manufacturer: string | null;
  model: string | null;
  series: string | null;
  identity_status: string;
}
interface Chunk {
  source: string; file: string; locator: string; heading: string; text: string; kind: 'manual' | 'history';
  pump_id?: string; fault?: string; tf: Map<string, number>; norm: number;
  component_id?: string;
  manual?: ManualMetadata;
  location?: CitationLocation;
}

export function manualMatches(manual: ManualMetadata, component?: ManualComponent): boolean {
  if (manual.scope === 'general') return true;
  if (manual.scope !== 'specific' || component?.identity_status !== 'verified') return false;
  const normalize = (value: unknown) => typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!normalize(manual.manufacturer) || normalize(manual.manufacturer) !== normalize(component.manufacturer)
    || !normalize(component.model) || !normalize(component.series)
    || !normalize(manual.document_number) || !normalize(manual.revision)
    || typeof manual.url !== 'string' || !/^https?:\/\//i.test(manual.url)) return false;
  return Array.isArray(manual.applicability) && manual.applicability.some((match) =>
    match?.component_id === component.id && !!normalize(match.source) && !!normalize(match.reviewed_by)
    && normalize(match.model) === normalize(component.model) && normalize(match.series) === normalize(component.series));
}

const GENERAL_MANUALS = new Set([
  '01_panduan_troubleshooting_unit_hidrolik.md', '02_keselamatan_loto_dan_pelepasan_tekanan.md',
  '03_perawatan_pompa_hidrolik.md', '04_katup_proporsional.md', '05_pendingin_oli.md',
  '06_akumulator_hidrolik.md', '07_interpretasi_sensor_dan_kebijakan_agent.md', '08_daftar_sparepart_dan_faq.md',
]);

export const STOP = new Set(['yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'pada', 'atau', 'dengan', 'itu', 'ini', 'the', 'of', 'a']);
export const tokens = (s: string) => {
  const w = (s.toLowerCase().match(/[a-z0-9]+/g) || []).filter((x) => !STOP.has(x));
  const out = [...w];
  for (let i = 0; i < w.length - 1; i++) out.push(`${w[i]}_${w[i + 1]}`);
  return out;
};

/** RAG ringan: potongan per bagian "## x.y Judul" dari manual markdown + riwayat perbaikan, TF-IDF + cosine, dengan sitasi. */
@Injectable()
export class RagService {
  private chunks: Chunk[] = [];
  private idf = new Map<string, number>();

  constructor(private db: DbService) {}

  private manualChunks(): Chunk[] {
    const out: Chunk[] = [];
    if (!fs.existsSync(CONFIG.KNOWLEDGE_DIR)) return out;
    for (const f of fs.readdirSync(CONFIG.KNOWLEDGE_DIR).filter((x) => x.endsWith('.md')).sort()) {
      const text = fs.readFileSync(path.join(CONFIG.KNOWLEDGE_DIR, f), 'utf8');
      const sidecar = path.join(CONFIG.KNOWLEDGE_DIR, f.replace(/\.md$/, '.json'));
      let manual: ManualMetadata = { scope: 'general' };
      let locations: Record<string, CitationLocation> = {};
      if (fs.existsSync(sidecar)) {
        try {
          const metadata = JSON.parse(fs.readFileSync(sidecar, 'utf8')) as ManualMetadata & { locations?: Record<string, CitationLocation> };
          const { locations: sections, ...document } = metadata;
          manual = document;
          locations = sections ?? {};
        } catch (error) {
          new Logger(RagService.name).warn(`Metadata dokumen tidak dapat dibaca: ${f}`);
          continue;
        }
      } else if (!GENERAL_MANUALS.has(f)) continue;
      const title = (text.split('\n').find((l) => l.startsWith('# ')) || f).replace(/^#\s*/, '').trim();
      const parts = text.split(/^## /m).slice(1);
      for (const p of parts) {
        const nl = p.indexOf('\n');
        const head = (nl < 0 ? p : p.slice(0, nl)).trim();
        const body = nl < 0 ? '' : p.slice(nl + 1).trim();
        const m = head.match(/^([\d.]+)\s+(.*)/);
        out.push({
          source: title, file: f, locator: m ? `bagian ${m[1]}` : head, heading: m ? m[2] : head,
          text: `${m ? m[2] : head}. ${body}`, kind: 'manual', tf: new Map(), norm: 0,
          manual, location: { section: m?.[1] ?? head, ...locations[head] },
        });
      }
    }
    return out;
  }

  async build(): Promise<number> {
    const chunks = this.manualChunks();
    const hist = await this.db.q(`SELECT h.* FROM case_history h LEFT JOIN pumps p ON p.id = h.pump_id
      WHERE h.verified AND h.verified_by IS NOT NULL AND h.verified_at IS NOT NULL
        AND h.demo_session_id IS NULL AND p.is_demo IS DISTINCT FROM true`);
    for (const h of hist) {
      chunks.push({
        source: 'Riwayat perbaikan', file: h.id, locator: h.id, heading: `${h.pump_id} - ${h.fault}`, kind: 'history',
        text: `Gejala: ${h.symptoms}. Jenis gangguan: ${h.fault}. Penyebab: ${h.root_cause}. Tindakan: ${h.action}.`,
        pump_id: h.pump_id, fault: h.fault, component_id: h.component_id ?? undefined, tf: new Map(), norm: 0,
      });
    }
    const df = new Map<string, number>();
    for (const c of chunks) {
      for (const t of tokens(c.text)) c.tf.set(t, (c.tf.get(t) || 0) + 1);
      for (const t of c.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
    }
    const N = chunks.length;
    const idf = new Map<string, number>();
    for (const [t, d] of df) idf.set(t, Math.log((1 + N) / (1 + d)) + 1);
    for (const c of chunks) {
      let s = 0;
      for (const [t, f] of c.tf) { const w = (1 + Math.log(f)) * (idf.get(t) || 0); s += w * w; }
      c.norm = Math.sqrt(s) || 1;
    }
    this.chunks = chunks; this.idf = idf;
    return N;
  }

  async search(query: string, k = 3, kind?: 'manual' | 'history', component?: ManualComponent): Promise<Hit[]> {
    if (!this.chunks.length) await this.build();
    const qt = new Map<string, number>();
    for (const t of tokens(query)) qt.set(t, (qt.get(t) || 0) + 1);
    let qn = 0;
    const qw = new Map<string, number>();
    for (const [t, f] of qt) { const w = (1 + Math.log(f)) * (this.idf.get(t) || 0); if (w) { qw.set(t, w); qn += w * w; } }
    qn = Math.sqrt(qn) || 1;
    const scored: [number, Chunk][] = [];
    for (const c of this.chunks) {
      if (kind && c.kind !== kind) continue;
      if (c.manual && !manualMatches(c.manual, component)) continue;
      if (c.kind === 'history' && component && c.component_id !== component.id) continue;
      let dot = 0;
      for (const [t, w] of qw) { const f = c.tf.get(t); if (f) dot += w * (1 + Math.log(f)) * (this.idf.get(t) || 0); }
      const s = dot / (qn * c.norm);
      if (s > 0.01) scored.push([s, c]);
    }
    scored.sort((a, b) => b[0] - a[0]);
    return scored.slice(0, k).map(([s, c]) => {
      const document = c.manual && {
        scope: c.manual.scope, manufacturer: c.manual.manufacturer,
        document_number: c.manual.document_number, revision: c.manual.revision,
        url: c.manual.url,
      };
      const citation = [
        c.source, document?.document_number, document?.revision && `rev. ${document.revision}`, c.locator,
        c.location?.pdf_page && `halaman PDF ${c.location.pdf_page}`,
        c.location?.printed_page && `halaman cetak ${c.location.printed_page}`,
        document?.scope === 'general' && 'referensi umum',
      ].filter(Boolean).join(', ');
      return {
        source: c.source, locator: c.locator, heading: c.heading, score: Math.round(s * 1000) / 1000, kind: c.kind,
        citation, text: c.text.slice(0, 700), pump_id: c.pump_id, fault: c.fault,
        scope: document?.scope, document, location: c.location,
      };
    });
  }
}
