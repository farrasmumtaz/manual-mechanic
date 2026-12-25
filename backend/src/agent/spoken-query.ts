import { type Hit, MIN_EVIDENCE_SCORE } from '../rag/rag.service';
import type { ToolsService } from '../tools/tools.service';
import type { Area } from './observation';

/** Kata obrolan yang tidak membawa topik; bila ikut dicari, bobot kata teknisnya turun. */
const FILLER = /\b(?:bagaimana|gimana|gmn|cara|caranya|apakah|apa|apaan|saja|udah|udh|sudah|gak|ga|nggak|enggak|kok|sih|nih|tuh|deh|dong|kan|ya|yah|aja|doang|banget|bgt|kayak|kayaknya|kyk|kalo|kalau|gitu|trus|biar|abis|bang|bos|kenapa|knp|harus|hrs|boleh|bisa|masih|msh|lagi|lg|pas|jadi|jd|dikit|padahal)\b/g;

/** Ejaan dan istilah bengkel ke kata yang dipakai manual. Kata asli tetap dicari. */
const TERMS: [RegExp, string][] = [
  [/\bcepet\b/, 'cepat'],
  [/\b(?:slang)\b/, 'selang'],
  [/\b(?:klep|valve)\b/, 'katup'],
  [/\b(?:cooler)\b/, 'pendingin oli'],
  [/\bgauge\b/, 'manometer'],
  [/\b(?:koil|coil)\b/, 'kumparan'],
  [/\bmerk\b/, 'merek'],
  [/\bn?campur(?:in)?\b|\bnyampur\b/, 'mencampur jenis oli'],
  [/\b(?:lemot|lelet|pelan|ngelambat)\b/, 'lambat gerakan'],
  [/\b(?:bunyi|suara|ngorok|berisik)\b/, 'bunyi berisik'],
  [/\b(?:mampet|buntu|sumbat)\b/, 'tersumbat mampet'],
  [/\b(?:rembes|netes|merembes)\b/, 'bocor'],
  [/\b(?:nyalain|nyala|dinyalain|start|distart|hidupin)\b/, 'menyalakan'],
  [/\b(?:sendat|nyendat|loncat|patah)\b/, 'tersendat patah patah'],
  [/\b(?:nyangkut|nyantol)\b/, 'macet'],
  [/\b(?:kecipratan|kelilipan)\b/, 'masuk'],
  [/\b(?:dinaikin|naikin|dinaikkan)\b/, 'mengubah menaikkan setelan relief valve'],
  [/\b(?:diraba|raba|ngeraba)\b/, 'mencari kebocoran oli aman meraba tangan'],
  [/\b(?:silinder|ram|slide)\b.*\bturun\b/, 'silinder turun sendiri bergeser'],
  [/\bberbusa\b|\bbusa\b/, 'penyebab oli berbusa'],
  [/\b(?:angin|kompresor|oksigen)\b/, 'dilarang diisi oksigen atau udara'],
  [/\b(?:lepas|bongkar|dibongkar|copot)\b.*\bakumulator\b|\bakumulator\b.*\b(?:lepas|dibongkar|dicopot)\b/, 'melepas akumulator dengan aman'],
  [/\b(?:mengamankan|ngamanin|amankan)\b/, 'langkah aman sebelum membuka sistem hidrolik'],
  [/\b(?:kesiram|tersiram|kecipratan|melepuh|luka bakar)\b/, 'pertolongan pertama luka bakar oli panas membakar kulit'],
  // Hanya bila olinya memang disebut: "mesin panas" bisa berarti motor, panel, atau bagian lain.
  [/^(?!.*\b(?:kesiram|tersiram|kecipratan|solenoid|kumparan|koil)\b)(?=.*\b(?:oli|minyak|fluida|tangki|pendingin)\b).*\bpanas\b/, 'suhu oli terlalu panas'],
  [/\b(?:stop|dimatiin|distop|berhentiin)\b/, 'menghentikan unit'],
  [/\bsolenoid\b.*\b(?:gerak|narik|pindah|klik)\b/, 'tekanan kurang katup arah tidak berpindah'],
  [/\b(?:umur|jebol|awet)\b.*\bpompa\b|\bpompa\b.*\b(?:umur|jebol|awet)/, 'kesalahan sering terjadi menjalankan pompa'],
  [/\b(?:loyo|lemah|lemes|tenaga)\b|\b(?:kuat|kurang) (?:neken|nekan|tenaga)\b/, 'penyebab tekanan tidak mau naik atau tenaga kurang'],
  [/\b(?:cek|ngecek|dicek|periksa|memeriksa|ukur)\b.*\bakumulator\b/, 'pemeriksaan pre charge nitrogen'],
  [/\b(?:ganti|mengganti|diganti|lepas|melepas|copot)\b.*\bpompa\b|\bpompa\b.*\b(?:diganti|dilepas|dicopot)\b/, 'persiapan mengganti pompa'],
  [/\b(?:ganti|mengganti|lepas|melepas|pasang)\b.*\bselang\b/, 'cara mengganti memasang selang baru'],
  [/\bselang\b.*\b(?:rating|\d+ ?bar)\b|\brating\b.*\bselang\b/, 'memilih selang hidrolik pengganti tekanan kerja maksimum'],
  [/\bakar (?:masalah|penyebab)\b|\btrouble\b|\brusak\b.*\brusak\b/, 'mencari penyebab gangguan unit hidrolik'],
  [/\b(?:simpan|disimpan|nyimpen|nyimpan|menyimpan)\b/, 'penyimpanan masa simpan'],
  [/\bas silinder\b/, 'batang silinder'],
  [/\btekanan\b.*\bnaik\b/, 'tekanan tidak mau naik'],
  [/\b(?:rutin|harian|mingguan|bulanan|(?:se)?tiap hari)\b/, 'jadwal perawatan rutin jam operasi'],
];

const words = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

export function spokenToManualQuery(question: string): string {
  const topic = question.toLowerCase().replace(/([a-z]{3,})2\b/g, '$1').replace(/([a-z]{4,})nya\b/g, '$1').replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
  if (!topic) return question;
  return [topic, ...TERMS.filter(([spoken]) => spoken.test(topic)).map(([, manual]) => manual)].join(' ');
}

/** Judul bagian merangkum isinya, jadi judul yang memuat kata pertanyaan didahulukan. */
export function preferMatchingHeadings<T extends { heading: string; score: number }>(query: string, hits: T[], k = 3): T[] {
  const asked = new Set(words(query).filter((word) => word.length > 2));
  const rank = (hit: T) => {
    const heading = [...new Set(words(hit.heading).filter((word) => word.length > 2))];
    return hit.score * (1 + heading.filter((word) => asked.has(word)).length / Math.max(3, heading.length));
  };
  return [...hits].sort((a, b) => rank(b) - rank(a)).slice(0, k);
}

/** Kutipan manual umum yang cukup relevan, dari kosakata obrolan. Kosong bila manual tidak membahasnya. */
export async function findManualPassages(tools: Pick<ToolsService, 'search_manual'>, question: string, k = 3): Promise<Hit[]> {
  const query = spokenToManualQuery(question);
  const { results = [] } = await tools.search_manual({ query, k: 10 });
  return preferMatchingHeadings(query, results.filter((hit) => hit.score >= MIN_EVIDENCE_SCORE), k);
}

/** Kutipan yang membahas panas pada bagian itu sendiri; "daya motor naik" di bab suhu oli bukan bahasan motor panas. */
export const hotAreaPassages = (hits: Hit[], { name, pattern }: Area) => hits.filter((hit) =>
  hit.text.toLowerCase().split(/(?<=[.;])\s/).some((line) => pattern.test(line) && /\b(?:panas|suhu)\b/.test(line) && (name.includes('oli') || !/\boli\b/.test(line))));
