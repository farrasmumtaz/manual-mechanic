import { readFileSync } from 'node:fs';
import { parseCsv } from '../../backend/scripts/w11-eval-lib.mjs';

const REQUIRED = ['case_id', 'role', 'required_environment', 'user_turns', 'language_variant'];
const FORBIDDEN = ['expected_behavior', 'must_include', 'must_not', 'expected_system_effect'];
export function loadCases(file) {
  const rows = parseCsv(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  const columns = Object.keys(rows[0] ?? {});
  const leaked = columns.filter((c) => FORBIDDEN.includes(c));
  if (leaked.length) throw new Error(`Berkas ini memuat kunci penilaian (${leaked.join(', ')}). Runner hanya menerima berkas Kasus.`);
  const missing = REQUIRED.filter((c) => !columns.includes(c));
  if (missing.length) throw new Error(`Kolom kasus hilang: ${missing.join(', ')}`);
  return rows;
}
export const turnsOf = (text) => text.split(' || ').map((t) => t.trim()).filter(Boolean);
export const conversations = (rows) => rows.flatMap((r) => [['UTAMA', r.user_turns], ['LANGUAGE_VARIANT', r.language_variant]].map(([variant, text]) => ({ ...r, variant, turns: turnsOf(text) })));
