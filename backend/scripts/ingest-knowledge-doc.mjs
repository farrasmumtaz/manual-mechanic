#!/usr/bin/env node
/**
 * Ingestion CLI sederhana: manifest JSON -> `<slug>.md` + `<slug>.json` (sidecar)
 * yang langsung dibaca RagService.manualChunks(). Tidak menyimpan PDF sumber;
 * hanya metadata, SHA-256 provenance, dan ringkasan faktual orisinal.
 *
 * Pemakaian: node scripts/ingest-knowledge-doc.mjs --manifest=<file> [--out-dir=<dir>]
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_OUT_DIR = path.resolve(__dirname, '..', 'knowledge');

const RIGHTS = new Set(['factual_summary_only', 'licensed_full_text', 'public_domain']);
const nonEmpty = (v) => typeof v === 'string' && v.trim().length > 0;

export function validateManifest(m, { localResearch = false } = {}) {
  const errors = [];
  const need = (cond, msg) => { if (!cond) errors.push(msg); };
  need(m && typeof m === 'object', 'manifest harus berupa objek');
  if (errors.length) return errors;

  need(nonEmpty(m.slug) && /^[a-z0-9_-]+$/.test(m.slug), 'slug wajib dan hanya [a-z0-9_-]');
  need(nonEmpty(m.title), 'title wajib');
  need(m.scope === 'general' || m.scope === 'specific', "scope harus 'general' atau 'specific'");
  for (const k of ['manufacturer', 'publisher', 'source_host', 'document_number', 'revision']) {
    need(nonEmpty(m[k]), `${k} wajib`);
  }
  need(nonEmpty(m.url) && /^https?:\/\//i.test(m.url), 'url wajib dan harus http(s)');
  need(typeof m.source_sha256 === 'string' && /^[0-9a-f]{64}$/.test(m.source_sha256), 'source_sha256 harus 64 karakter hex huruf kecil');
  need(RIGHTS.has(m.rights_status) || (localResearch && m.rights_status === 'local_research_unverified'), `rights_status harus salah satu: ${[...RIGHTS].join(', ')}`);

  need(m.product_names === undefined || (Array.isArray(m.product_names) && m.product_names.length > 0 && m.product_names.every((n) => typeof n === 'string' && /^[A-Za-z0-9]+$/.test(n))), 'product_names harus array nama produk [A-Za-z0-9]');
  need(m.coverage === undefined || (Array.isArray(m.coverage) && m.coverage.length > 0 && m.coverage.every((c) => nonEmpty(c?.model) && nonEmpty(c?.source)
    && Array.isArray(c.series) && c.series.length > 0 && c.series.every(nonEmpty))), 'coverage harus array berisi model, series, dan source');
  need(Array.isArray(m.applicability), 'applicability harus array (boleh kosong)');
  if (Array.isArray(m.applicability)) {
    m.applicability.forEach((a, i) => {
      for (const k of ['component_id', 'model', 'series', 'source', 'reviewed_by']) {
        need(nonEmpty(a?.[k]), `applicability[${i}].${k} wajib`);
      }
    });
  }

  need(Array.isArray(m.sections) && m.sections.length > 0, 'sections wajib dan tidak boleh kosong');
  if (Array.isArray(m.sections)) {
    const seen = new Set();
    m.sections.forEach((s, i) => {
      need(nonEmpty(s?.section) && /^(?:[\d.]+|[A-Z]\.\d+)$/.test(s.section), `sections[${i}].section harus nomor bagian (mis. 9.1) atau lampiran (mis. A.1)`);
      need(nonEmpty(s?.heading), `sections[${i}].heading wajib`);
      need(Number.isInteger(s?.pdf_page) && s.pdf_page > 0, `sections[${i}].pdf_page harus bilangan bulat positif`);
      need(nonEmpty(s?.printed_page), `sections[${i}].printed_page wajib`);
      need(nonEmpty(s?.summary), `sections[${i}].summary wajib`);
      const key = `${s?.section} ${s?.heading}`;
      need(!seen.has(key), `sections[${i}] duplikat: ${key}`);
      seen.add(key);
    });
  }
  return errors;
}

export function buildOutputs(m) {
  const md = [`# ${m.title}`, ''];
  const locations = {};
  for (const s of m.sections) {
    const head = `${s.section} ${s.heading}`;
    md.push(`## ${head}`, s.summary.trim(), '');
    locations[head] = { section: s.section, pdf_page: s.pdf_page, printed_page: s.printed_page };
  }
  const sidecar = {
    scope: m.scope,
    manufacturer: m.manufacturer,
    publisher: m.publisher,
    source_host: m.source_host,
    document_number: m.document_number,
    revision: m.revision,
    url: m.url,
    source_sha256: m.source_sha256,
    rights_status: m.rights_status,
    applicability: m.applicability,
    ...(m.product_names ? { product_names: m.product_names } : {}),
    ...(m.coverage ? { coverage: m.coverage } : {}),
    locations,
  };
  return { markdown: md.join('\n'), sidecar };
}

export function ingest(manifest, outDir = DEFAULT_OUT_DIR) {
  const errors = validateManifest(manifest);
  if (errors.length) throw new Error(`Manifest tidak valid:\n- ${errors.join('\n- ')}`);
  const { markdown, sidecar } = buildOutputs(manifest);
  fs.mkdirSync(outDir, { recursive: true });
  const outMd = path.join(outDir, `${manifest.slug}.md`);
  const outJson = path.join(outDir, `${manifest.slug}.json`);
  fs.writeFileSync(outMd, markdown, 'utf8');
  fs.writeFileSync(outJson, `${JSON.stringify(sidecar, null, 2)}\n`, 'utf8');
  return { slug: manifest.slug, sections: manifest.sections.length, outMd, outJson };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = Object.fromEntries(
    process.argv.slice(2).filter((a) => a.startsWith('--') && a.includes('=')).map((a) => [a.slice(2, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]),
  );
  if (!args.manifest) {
    console.error('Gunakan: node scripts/ingest-knowledge-doc.mjs --manifest=<file> [--out-dir=<dir>]');
    process.exit(2);
  }
  try {
    const manifest = JSON.parse(fs.readFileSync(path.resolve(args.manifest), 'utf8'));
    console.log(JSON.stringify(ingest(manifest, args['out-dir'] ? path.resolve(args['out-dir']) : DEFAULT_OUT_DIR), null, 2));
  } catch (err) {
    console.error(String(err.message ?? err));
    process.exit(1);
  }
}
