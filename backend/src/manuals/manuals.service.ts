import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { textHash } from '../agent/material';
import { CONFIG } from '../config';
import { DbService } from '../db/db.service';
import { demoScope } from '../demo-scope';
import { membershipOn } from '../membership/membership.policy';
import { AuditService } from '../procurement/audit.service';
import { type Hit, type KnowledgeDocumentSummary, type KnowledgeExploreFilters, MIN_EVIDENCE_SCORE } from '../rag/rag.service';
import { tokens, TypeScriptRagEngine } from '../rag/typescript-rag.engine';
import type { UploadManualDto } from './manuals.dto';

export interface ManualActor { username: string; role: string }
interface PageRow {
  id: string; title: string; manufacturer: string; model: string; document_number: string | null; revision: string | null;
  page: number; text: string; reviewed_by: string | null; reviewed_at: Date | null; reviewed_sha256: string | null;
}

/** Batas teknis bila paket tidak diatur atau tanpa batas. */
const HARD_LIMIT = 200;
const MIN_TEXT = 200;
const PAGE_BATCH = 20;
/** Halaman yang dinilai ulang setelah disaring PostgreSQL. */
const CANDIDATES = 40;
const WINDOW_WORDS = 120;
const NOT_READY = 'Penyimpanan manual belum siap di server ini. Minta pengelola menjalankan pembaruan database.';

/** Satu baris tanpa karakter kontrol: judul ikut tampil di dalam jawaban Asisten yang dibaca per baris. */
const oneLine = (value?: string | null) => (value ?? '').replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').replace(/\s+/g, ' ').trim();
/** PostgreSQL menolak NUL, dan pasangan surrogate yang putus tidak bisa disimpan sebagai UTF-8. */
const cleanText = (value: string) => Buffer.from(value.replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n\t]/gu, ''), 'utf8').toString('utf8').trim();
const lower = (value?: string | null) => (value ?? '').trim().toLowerCase();
const words = (value: string) => value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Tabel belum dibuat: migration dijalankan terpisah dari deploy aplikasi. */
function tableMissing(error: unknown): boolean {
  const { code, message } = error as { code?: string; message?: string };
  return code === 'P2021' || /42P01|relation "uploaded_manual\w*" does not exist/.test(message ?? '');
}

/**
 * Manual yang diunggah pelanggan. Sengaja terpisah dari RagService: isinya tidak mengubah skor manual bawaan
 * dan tidak pernah menjadi bukti diagnosis atau perintah kerja.
 */
@Injectable()
export class ManualsService {
  private readonly log = new Logger('Manuals');
  constructor(private readonly db: DbService, private readonly audit: AuditService) {}

  private async write<T>(work: () => Promise<T>): Promise<T> {
    try { return await work(); }
    catch (error) {
      if (tableMissing(error)) throw new ServiceUnavailableException(NOT_READY);
      throw error;
    }
  }

  /** Pencarian di manual bawaan tidak boleh ikut gagal karena manual unggahan. */
  private async read<T>(work: () => Promise<T[]>): Promise<T[]> {
    if (demoScope()) return [];
    try { return await work(); }
    catch (error) {
      if (!tableMissing(error)) this.log.warn(`Manual unggahan tidak terbaca: ${error instanceof Error ? error.name : 'UnknownError'}`);
      return [];
    }
  }

  private limit(): number {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: CONFIG.PLANT_TIMEZONE }).format(new Date());
    return Math.min(membershipOn(CONFIG.MEMBERSHIP, today)?.limits.manuals ?? HARD_LIMIT, HARD_LIMIT);
  }

  async list() {
    const limit = this.limit();
    try {
      const rows = await this.db.client.uploadedManual.findMany({
        orderBy: { uploaded_at: 'desc' },
        include: { _count: { select: { pages: true } } },
      });
      const shown = await this.db.client.uploadedManualPage.groupBy({ by: ['manual_id'], where: { reviewed_by: { not: null } }, _count: { _all: true } });
      return {
        ready: true, limit,
        manuals: rows.map(({ _count, source_sha256: _hash, ...row }) => ({ ...row, text_pages: _count.pages, shown_pages: shown.find((item) => item.manual_id === row.id)?._count._all ?? 0 })),
      };
    } catch (error) {
      if (!tableMissing(error)) throw error;
      return { ready: false, limit, manuals: [] };
    }
  }

  async upload(dto: UploadManualDto, actor: ManualActor) {
    const pages = dto.pages.map(({ page, text }) => ({ page, text: cleanText(text) })).filter(({ text }) => text);
    if (new Set(pages.map(({ page }) => page)).size !== pages.length || pages.some(({ page }) => page > dto.page_count)) throw new BadRequestException('Nomor halaman manual tidak valid.');
    if (pages.reduce((sum, { text }) => sum + text.length, 0) < MIN_TEXT) throw new BadRequestException('Teks di PDF ini tidak terbaca. PDF hasil scan belum didukung.');
    const title = oneLine(dto.title), manufacturer = oneLine(dto.manufacturer), model = oneLine(dto.model), pump_id = oneLine(dto.pump_id) || null;
    if (title.length < 3 || manufacturer.length < 2 || model.length < 2) throw new BadRequestException('Judul, merek, dan model wajib diisi.');
    return this.write(() => this.db.transaction(async () => {
      // Dua unggahan bersamaan tidak boleh sama-sama lolos dari batas jumlah.
      await this.db.q('SELECT pg_advisory_xact_lock(157002)::text');
      const limit = this.limit();
      if (await this.db.client.uploadedManual.count() >= limit) throw new ConflictException(`Jatah manual sudah penuh (${limit}). Hapus manual lain atau naikkan paket.`);
      const same = await this.db.client.uploadedManual.findUnique({ where: { source_sha256: dto.source_sha256 }, select: { title: true } });
      if (same) throw new ConflictException(`File ini sudah diunggah sebagai "${same.title}".`);
      if (pump_id && !await this.db.client.pump.findUnique({ where: { id: pump_id }, select: { id: true } })) throw new BadRequestException('Mesin yang dipilih tidak ditemukan.');
      const id = `UM-${randomUUID()}`;
      await this.db.client.uploadedManual.create({ data: {
        id, title, manufacturer, model, pump_id, series: oneLine(dto.series) || null, document_number: oneLine(dto.document_number) || null, revision: oneLine(dto.revision) || null,
        file_name: oneLine(dto.file_name) || 'manual.pdf', source_sha256: dto.source_sha256, page_count: dto.page_count, uploaded_by: actor.username,
      } });
      await this.db.client.uploadedManualPage.createMany({ data: pages.map((page) => ({ ...page, manual_id: id })) });
      await this.record('manual_uploaded', id, actor, { title, manufacturer, model, pump_id, pages: pages.length });
      return { id, text_pages: pages.length };
    }));
  }

  async pages(id: string, after: number) {
    return this.write(async () => {
      await this.find(id);
      const rows = await this.db.client.uploadedManualPage.findMany({ where: { manual_id: id, page: { gt: after } }, orderBy: { page: 'asc' }, take: PAGE_BATCH + 1 });
      return { pages: rows.slice(0, PAGE_BATCH).map(({ page, text, reviewed_by }) => ({ page, text, shown: !!reviewed_by, reviewed_by })), more: rows.length > PAGE_BATCH };
    });
  }

  async review(id: string, page: number, show: boolean, actor: ManualActor) {
    return this.write(() => this.db.transaction(async () => {
      const row = await this.db.client.uploadedManualPage.findUnique({ where: { manual_id_page: { manual_id: id, page } } });
      if (!row) throw new NotFoundException('Halaman manual tidak ditemukan.');
      await this.db.client.uploadedManualPage.update({
        where: { manual_id_page: { manual_id: id, page } },
        data: show ? { reviewed_by: actor.username, reviewed_at: new Date(), reviewed_sha256: textHash(row.text) } : { reviewed_by: null, reviewed_at: null, reviewed_sha256: null },
      });
      await this.record(show ? 'manual_page_shown' : 'manual_page_hidden', id, actor, { page });
      return { page, shown: show };
    }));
  }

  async activate(id: string, actor: ManualActor) {
    return this.write(() => this.db.transaction(async () => {
      const manual = await this.find(id);
      if (!manual.activated_at) {
        await this.db.client.uploadedManual.update({ where: { id }, data: { activated_by: actor.username, activated_at: new Date() } });
        await this.record('manual_activated', id, actor);
      }
      return { id, active: true };
    }));
  }

  async remove(id: string, actor: ManualActor) {
    return this.write(() => this.db.transaction(async () => {
      const { title } = await this.find(id);
      await this.db.client.uploadedManual.delete({ where: { id } });
      await this.record('manual_deleted', id, actor, { title });
      return { id, deleted: true };
    }));
  }

  private async find(id: string) {
    const manual = await this.db.client.uploadedManual.findUnique({ where: { id } });
    if (!manual) throw new NotFoundException('Manual tidak ditemukan.');
    return manual;
  }

  private record(action: string, entityId: string, actor: ManualActor, changes?: Record<string, unknown>) {
    return this.audit.record({ actor: actor.username, actorRole: actor.role, action, entityType: 'uploaded_manual', entityId, outcome: 'success', changes });
  }

  /** Manual aktif dalam bentuk yang sama dengan daftar manual bawaan. */
  documents(): Promise<KnowledgeDocumentSummary[]> {
    return this.read(async () => {
      const rows = await this.db.client.uploadedManual.findMany({ where: { activated_at: { not: null } }, orderBy: { title: 'asc' }, include: { pages: { select: { page: true }, orderBy: { page: 'asc' } } } });
      return rows.map((row) => ({
        file: row.file_name, title: row.title, scope: 'specific' as const, manufacturer: row.manufacturer, publisher: null, source_host: null,
        document_number: row.document_number, revision: row.revision, url: null, source_sha256: row.source_sha256, product_names: [], rights_status: null,
        applicability_count: 0, applicability_status: 'unverified_runtime_empty' as const, applicability: [], chunk_count: row.pages.length,
        sections: row.pages.map(({ page }) => ({ section: String(page), heading: `Halaman ${page}`, pdf_page: page })), uploaded: true as const,
      }));
    });
  }

  /** Pencarian di halaman Basis pengetahuan. */
  explore(query: string, filters: KnowledgeExploreFilters = {}): Promise<Hit[]> {
    if (filters.scope === 'general' || filters.source_kind === 'scientific') return Promise.resolve([]);
    return this.read(async () => {
      const has = (value: string | null, filter?: string) => !lower(filter) || lower(value).includes(lower(filter));
      const manuals = (await this.active()).filter((manual) => (!lower(filters.document_number) || lower(manual.document_number) === lower(filters.document_number))
        && has(manual.manufacturer, filters.manufacturer) && has(`${manual.title} ${manual.model} ${manual.document_number ?? ''}`, filters.model) && has(`${manual.title} ${manual.series ?? ''}`, filters.series));
      return this.search(query, manuals.map(({ id }) => id), Math.min(10, Math.max(1, Number(filters.k) || 5)));
    });
  }

  /** Untuk Asisten: hanya manual yang merek, model, atau nomor dokumennya disebut. */
  mentioned(mention: string, query: string, k: number): Promise<Hit[]> {
    return this.read(async () => {
      const said = ` ${words(mention).join(' ')} `;
      const names = (value: string) => value && said.includes(` ${words(value).join(' ')} `);
      const manuals = (await this.active()).map((manual) => ({
        id: manual.id,
        codes: [manual.model, manual.document_number ?? '', ...manual.model.split(/\s+/).filter((part) => part.length >= 3 && /\d/.test(part))].filter((code) => words(code).length),
        brand: words(manual.manufacturer).filter((part) => part.length > 3),
      }));
      const byCode = manuals.filter(({ codes }) => codes.some(names));
      const matches = byCode.length ? byCode : manuals.filter(({ brand }) => brand.some(names));
      if (!matches.length) return [];
      // Nama produk ada di hampir semua halamannya, jadi tidak ikut dinilai.
      const named = new Set(matches.flatMap(({ codes, brand }) => [...codes, ...brand].flatMap(words)));
      return this.search(words(query).filter((word) => !named.has(word)).join(' '), matches.map(({ id }) => id), k, MIN_EVIDENCE_SCORE);
    });
  }

  /** Untuk Asisten: manual yang dikaitkan pengunggah dengan mesin yang sedang dibahas. */
  forPump(pumpId: string, query: string, k: number): Promise<Hit[]> {
    return this.read(async () => this.search(query, (await this.active()).filter((manual) => manual.pump_id === pumpId).map(({ id }) => id), k, MIN_EVIDENCE_SCORE));
  }

  private active() {
    return this.db.client.uploadedManual.findMany({ where: { activated_at: { not: null } }, select: { id: true, title: true, manufacturer: true, model: true, series: true, document_number: true, pump_id: true } });
  }

  /** PostgreSQL menyaring halamannya, lalu mesin skor yang sama dengan manual bawaan mengurutkannya. */
  private async search(query: string, ids: string[], k: number, minimum = 0): Promise<Hit[]> {
    const terms = [...new Set(tokens(query).filter((term) => !term.includes('_') && term.length > 1))].slice(0, 40);
    if (!ids.length || !terms.length) return [];
    const rows = await this.db.q<PageRow>(`SELECT m.id, m.title, m.manufacturer, m.model, m.document_number, m.revision, p.page, p.text, p.reviewed_by, p.reviewed_at, p.reviewed_sha256
      FROM uploaded_manual_pages p JOIN uploaded_manuals m ON m.id = p.manual_id
      WHERE m.id = ANY($1::text[]) AND m.activated_at IS NOT NULL AND to_tsvector('simple', p.text) @@ to_tsquery('simple', $2)
      ORDER BY ts_rank(to_tsvector('simple', p.text), to_tsquery('simple', $2)) DESC, m.id, p.page LIMIT ${CANDIDATES}`, [ids, terms.join(' | ')]);
    // Halaman penuh lebih panjang dari bagian manual bawaan, jadi dinilai per potongan supaya skornya sebanding.
    const parts = rows.flatMap((row, at) => {
      const all = row.text.split(/\s+/);
      return Array.from({ length: Math.ceil(all.length / WINDOW_WORDS) }, (_, n) => ({ id: `${at}:${n}`, text: all.slice(n * WINDOW_WORDS, (n + 1) * WINDOW_WORDS).join(' ') }));
    });
    const engine = new TypeScriptRagEngine();
    engine.buildIndex(parts);
    const best = new Map<number, number>();
    for (const { id, score } of engine.search(query, parts.map((part) => part.id), parts.length)) {
      const at = Number(id.split(':')[0]);
      if (!best.has(at)) best.set(at, score);
    }
    return [...best].filter(([, score]) => score >= minimum).slice(0, k).map(([at, score]) => this.hit(rows[at], score));
  }

  private hit(row: PageRow, score: number): Hit {
    return {
      source: row.title, locator: `halaman PDF ${row.page}`, heading: `Halaman ${row.page}`, score: Math.round(score * 1000) / 1000, kind: 'manual', text: row.text, scope: 'specific',
      citation: [row.title, row.document_number, row.revision && `rev. ${row.revision}`, `halaman PDF ${row.page}`].filter(Boolean).join(', '),
      document: { scope: 'specific', manufacturer: row.manufacturer, document_number: row.document_number ?? undefined, revision: row.revision ?? undefined },
      location: { section: String(row.page), pdf_page: row.page },
      upload_id: row.id,
      page_review: row.reviewed_by && row.reviewed_at && row.reviewed_sha256
        ? { label: 'informasional', sha256: row.reviewed_sha256, reviewer: row.reviewed_by, reviewed_at: new Date(row.reviewed_at).toISOString().slice(0, 10) } : null,
    };
  }
}
