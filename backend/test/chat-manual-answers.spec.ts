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
  ['Kenapa oli cepat panas?', 'elemen pendingin kotor'],
  ['Tekanan akumulator turun harus diapakan?', 'isi ulang nitrogen'],
  ['Apa itu LOTO?', 'kunci sumber listrik'],
  ['Siapa yang boleh melepas gembok LOTO?', 'memasang gembok'],
  ['Bagaimana cara melepas tekanan hidrolik?', 'katup bleed'],
  ['Bagaimana cara ganti seal kit pompa?', 'O-ring dari seal kit'],
  ['Kapan unit harus dihentikan?', 'Hentikan unit bila'],
  ['Apa beda kebocoran pompa dan pendingin kotor?', 'tanpa mengubah debit'],
  ['Satuan sensor getaran VS1 apa?', 'getaran (mm/s)'],
  ['Berapa keyakinan minimum untuk tindakan otomatis?', '80 persen'],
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

  it.each(ANSWERED)('%s', async (question, fact) => {
    const { reply, case: kase } = await agent.chat(question);
    expect(reply.toLowerCase()).toContain(fact.toLowerCase());
    expect(reply).toContain('Sumber: ');
    expect(kase).toBeNull();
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
  ])('mengutip manual produk dengan label untuk: %s', async (question, fact, product) => {
    const { reply, case: kase } = await agent.chat(question);
    expect(reply).toContain(fact);
    expect(reply).toMatch(/^Khusus .*Belum tentu cocok dengan unit Anda/);
    expect(reply).toContain(product);
    expect(kase).toBeNull();
  });

  it('menampilkan daftar isi, bukan kutipan asal, bila manual produk tidak memuat jawabannya', async () => {
    const { reply } = await agent.chat('Berapa torsi baut HAB?');
    expect(reply).toContain('belum ditemukan');
    expect(reply).toContain('- Penyimpanan dan batas masa simpan');
    expect(reply).not.toContain('Sumber: ');
  });

  it('tidak membawa manual produk ke pencarian diagnosis atau ke pertanyaan tanpa nama produk', async () => {
    const tools = (agent as never as { tools: ToolsService }).tools;
    const { results = [] } = await tools.search_manual({ query: 'masa simpan akumulator HAB' });
    expect(results.every((hit) => hit.scope === 'general')).toBe(true);
    expect(await tools.productManual('Berapa lama masa simpan akumulator? habis dipakai')).toBeNull();
  });

  it('tetap menjawab dari manual bila mode LLM gagal', async () => {
    const llm = { enabled: true, chat: async () => { throw new Error('tidak mendukung tool calling'); } };
    const failing = new AgentService({} as never, (agent as never as { tools: never }).tools, {} as never, llm as never, {} as never, { map: {} } as never);
    const result = await failing.chat('Apa itu LOTO?', null, true);
    expect(result.reply).toContain('kunci sumber listrik');
    expect(result.llm_error).toContain('tool calling');
  });

  it('mengembalikan bagian manual secara utuh', async () => {
    const [hit] = await rag.search('Spare part apa untuk kebocoran internal pompa?', 1, 'manual');
    expect(hit.text).toContain('merusak motor.');
  });
});
