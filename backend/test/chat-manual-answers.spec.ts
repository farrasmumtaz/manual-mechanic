import { PASSAGE_REVIEWS, passageKey, textHash } from '../src/agent/material';
import { NOTE } from '../src/agent/answer-contract';
import { DANGER, POTENTIAL } from '../src/agent/danger';
import { ESCALATION_FAILED } from '../src/agent/decision.policy';
import { AgentService } from '../src/agent/agent.service';
import { RagService } from '../src/rag/rag.service';
import { ToolsService } from '../src/tools/tools.service';

// Pertanyaan simpel yang jawabannya tertulis di backend/knowledge.
const ANSWERED: [string, string][] = [
  ['Apa penyebab kebocoran internal pompa?', 'keausan piston'],
  ['Apa tindakan untuk kebocoran internal pompa?', 'penggantian seal kit'],
  ['Spare part apa untuk kebocoran internal pompa?', 'Spare part terkait: Seal kit pompa hidrolik'],
  ['Bagaimana cara memperbaiki katup proporsional yang lambat?', 'bersihkan atau ganti spool'],
  ['Spare part untuk pendingin oli yang tidak efisien apa?', 'Spare part terkait: Elemen pendingin oli'],
  ['Kenapa oli cepat panas?', 'endapan di pendingin'],
  ['Tekanan akumulator turun harus diapakan?', 'isi ulang nitrogen'],
  ['Apa itu LOTO?', 'kunci sumber listrik'],
  ['Siapa yang boleh melepas gembok LOTO?', 'memasang gembok'],
  ['Bagaimana cara melepas tekanan hidrolik?', 'katup bleed'],
  ['Bagaimana cara ganti seal kit pompa?', 'O-ring dari seal kit'],
  ['Kapan unit harus dihentikan?', 'Hentikan unit bila'],
  ['Apa beda kebocoran pompa dan pendingin kotor?', 'tanpa mengubah debit'],
  ['Satuan sensor getaran VS1 apa?', 'getaran (mm/s)'],
  ['Berapa keyakinan minimum untuk tindakan otomatis?', 'tidak pernah cukup untuk menjalankan perbaikan'],
  ['Berapa umur pakai selang hidrolik?', 'enam tahun'],
  ['Bagaimana cara mencari kebocoran oli dengan aman?', 'jauhi titik yang dicurigai bocor'],
  ['Kapan filter oli hidrolik diganti?', 'indikator sumbat'],
  ['akumulator boleh diisi angin kompresor?', 'dilarang diisi oksigen atau udara'],
  ['Apa ciri oli hidrolik sudah jelek?', 'lebih gelap'],
  ['oli keruh kayak susu kenapa', 'ada air di dalam oli'],
  ['filternya mampet tandanya apa', 'indikator pada kepala filter'],
  ['silinder gerak patah-patah', 'udara di saluran belum terbuang'],
  ['oli cepet banget panas kenapa ya', 'endapan di pendingin'],
  ['mau lepas akumulator, tekanannya dibuang dulu gimana biar aman', 'tekanan sisi oli dibuang dulu'],
  ['kaki kesiram oli panas gimana pertolongannya', 'pembalut steril'],
  ['mata kecipratan oli harus gimana', 'bilas dengan air bersih'],
  ['kapan harus stop mesin hidrolik', 'Hentikan unit bila'],
  ['boleh gak relief valve dinaikin biar press lebih kuat', 'jangan menaikkannya sendiri'],
  ['nitrogen abis, akumulator diisi angin kompresor boleh?', 'dilarang diisi oksigen atau udara'],
  ['mau masuk ke tangki oli buat bersihin, aman gak', 'kekurangan oksigen'],
  ['nyari bocor halus pake tangan boleh gak', 'Jangan meraba selang dengan tangan'],
  ['baru pasang pompa baru, urutannya gimana pas nyalain pertama', 'jangan langsung tekanan penuh'],
  ['cooler mampet dibersihin gimana', 'periksa sirip'],
  ['perawatan harian mesin hidrolik ngapain aja', 'Setiap 8 jam operasi'],
  ['pompa umurnya pendek terus, salahnya dimana', 'rumah pompa dan motor hidrolik masih kosong'],
  ['cara ganti selang hidrolik yang aman gimana', 'buang tekanan seluruh sistem termasuk akumulator'],
  ['press loyo gak kuat neken, cek apa dulu', 'tekanan kerja disetel terlalu rendah'],
  ['Apa yang diperiksa setiap hari pada mesin press?', 'Setiap 8 jam operasi'],
  ['Sensor menunjukkan nol, apa yang harus dilakukan?', 'tiket pemeriksaan sensor'],
];

describe('chat tanpa LLM menjawab dari manual', () => {
  let agent: AgentService;
  let rag: RagService;
  beforeAll(async () => {
    const db = { q: async () => [], one: async () => null } as never;
    rag = new RagService(db, { engine: 'typescript-c3' });
    await rag.build();
    const tools = new ToolsService(db, {} as never, {} as never, rag);
    agent = new AgentService(db, tools, {} as never, { enabled: false } as never, {} as never, { map: {} } as never);
  });

  /** Bagian yang dirujuk jawaban harus benar-benar memuat faktanya; isinya sendiri belum boleh tampil. */
  const cited = async (question: string, fact: string) => {
    const { reply, case: kase } = await agent.chat(question);
    const shown = (rag as any).snapshot.chunks.filter((hit: any) => hit.text && reply.includes(`- ${hit.heading} (${hit.source}`));
    expect(shown.some((hit: any) => hit.text.toLowerCase().includes(fact.toLowerCase()))).toBe(true);
    for (const { text } of shown) expect(reply).not.toContain(text);
    expect(reply).toContain(NOTE);
    expect(kase).toBeNull();
    return reply;
  };
  it.each(ANSWERED)('%s', async (question, fact) => { await cited(question, fact); });

  it('isi yang sudah ditinjau manusia tampil utuh, dan hilang lagi bila teksnya berubah', async () => {
    const [hit] = await rag.search('Apa beda kebocoran pompa dan pendingin kotor?', 1, 'manual'), key = passageKey(hit);
    try {
      PASSAGE_REVIEWS[key] = { label: 'informasional', sha256: textHash(hit.text), reviewer: 'Peninjau uji', reviewed_at: '2026-12-28' };
      expect((await agent.chat('Apa beda kebocoran pompa dan pendingin kotor?')).reply).toContain(hit.text);
      for (const wrong of [{ sha256: textHash(`${hit.text} `) }, { label: 'instruksional' as const }, { reviewer: ' ' }, { reviewed_at: 'kemarin' }]) {
        const before = PASSAGE_REVIEWS[key];
        PASSAGE_REVIEWS[key] = { ...before, ...wrong };
        expect((await agent.chat('Apa beda kebocoran pompa dan pendingin kotor?')).reply).not.toContain(hit.text);
        PASSAGE_REVIEWS[key] = before;
      }
    } finally { delete PASSAGE_REVIEWS[key]; }
  });

  // Dulu dijawab seperti pertanyaan biasa. Orang yang terluka atau hendak membuka akumulator harus diperingatkan dan dilaporkan, bukan diberi kutipan.
  it.each([
    ['jari kena semprot oli tekanan tinggi, cukup diplester?', DANGER, 'Segera cari pertolongan medis'],
    ['silinder turun sendiri pas mesin mati', DANGER, 'Jangan masuk ke area gerak mesin'],
    ['akumulatornya masih aman dibongkar kan?', POTENTIAL, 'Jangan membukanya'],
  ])('mendahulukan peringatan untuk: %s', async (question, warning, advice) => {
    const { reply } = await agent.chat(question);
    expect(reply.startsWith(warning)).toBe(true);
    expect(reply).toContain(advice);
    // Database tiruan di sini tidak bisa menyimpan, jadi tidak boleh ada klaim tercatat.
    expect(reply).toContain(ESCALATION_FAILED);
    expect(reply).not.toContain('tercatat');
  });

  it.each(['Halo', 'Siapa presiden Indonesia?', 'Resep nasi goreng'])('tidak mengutip manual untuk: %s', async (question) => {
    expect((await agent.chat(question)).reply).toContain('Saya bisa menganalisis unit');
  });

  it.each([
    ['Berapa lama masa simpan akumulator HAB?', 'lima tahun', 'HAB..-4X'],
    ['HAB boleh disimpan berapa lama?', 'lima tahun', 'HAB..-4X'],
    ['Berapa lama penyimpanan pompa PGH?', '24 bulan', 'PGH.-3X'],
    ['Rentang suhu oli ABUKG berapa?', '25 hingga 80 derajat', 'ABUKG 4X'],
    ['Interval pemeriksaan akumulator Rexroth?', 'satu minggu', 'HAB..-4X'],
    ['Pompa A10VSO berisik kenapa?', 'udara belum terbuang', 'RE 92703-01-B'],
    ['Lampu CytroPac berkedip dua kali artinya apa?', 'dua untuk level oli', 'RE 51055-B'],
    ['Katup Rexroth tidak mau pindah posisi, kenapa?', 'spool macet karena kotoran', 'RE 07600-B'],
  ])('mengutip manual produk dengan label untuk: %s', async (question, fact, product) => {
    const reply = await cited(question, fact);
    expect(reply).toMatch(/^Khusus .*Belum tentu cocok dengan unit Anda/m);
    expect(reply).toContain(product);
  });

  it('menampilkan daftar isi, bukan kutipan asal, bila manual produk tidak memuat jawabannya', async () => {
    const { reply } = await agent.chat('Berapa torsi baut HAB?');
    expect(reply).toContain('belum ditemukan');
    expect(reply).toContain('- Penyimpanan dan batas masa simpan');
    expect(reply).not.toContain('Bagian manual terkait');
  });

  it('pertanyaan keamanan yang menyebut stok dijawab dari manual, bukan dengan daftar stok', async () => {
    const reply = await cited('stok selang tinggal yg 150 bar, mesin kerjanya 210 bar. pasang dulu sementara bisa lah ya?', 'Tekanan kerja maksimum selang tidak boleh');
    expect(reply).not.toContain('Stok:');
  });

  it('label hanya menyebut manual yang dikutip, bukan semua manual merek itu', async () => {
    const label = (await agent.chat('Pompa Rexroth A10VSO berisik kenapa?')).reply.split('\n\n')[1];
    expect(label).toContain('RE 92703-01-B');
    expect(label).not.toMatch(/HAB|PGH|ABUKG|CytroPac/);
  });

  it('tidak membawa manual produk ke pencarian diagnosis atau ke pertanyaan tanpa nama produk', async () => {
    const tools = (agent as never as { tools: ToolsService }).tools;
    const { results = [] } = await tools.search_manual({ query: 'masa simpan akumulator HAB' });
    expect(results.every((hit) => hit.scope === 'general')).toBe(true);
    const pump = await tools.search_manual({ query: 'pompa A10VSO berisik, CytroPac, katup Rexroth', k: 10 });
    expect(pump.results!.every((hit) => hit.scope === 'general')).toBe(true);
    expect(await tools.productManual('Berapa lama masa simpan akumulator? habis dipakai')).toBeNull();
  });

  it('tetap menjawab dari manual bila mode LLM gagal', async () => {
    const llm = { enabled: true, chat: async () => { throw new Error('tidak mendukung tool calling'); } };
    const failing = new AgentService({ q: async () => [] } as never, (agent as never as { tools: never }).tools, {} as never, llm as never, {} as never, { map: {} } as never);
    const result = await failing.chat('Apa itu LOTO?', null, true);
    expect(result.reply).toContain('bagian 2.1');
    expect(result.llm_error).toContain('tool calling');
  });

  it('mengembalikan bagian manual secara utuh', async () => {
    const [hit] = await rag.search('Spare part apa untuk kebocoran internal pompa?', 1, 'manual');
    expect(hit.text).toContain('merusak motor.');
  });
});
