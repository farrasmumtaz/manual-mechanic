import { Injectable, Optional } from '@nestjs/common';
import { Hit, KnowledgeExploreFilters, MIN_EVIDENCE_SCORE, RagService } from '../rag/rag.service';
import { ScientificMetadata } from '../rag/scientific-pilot';
import { holdNotice, unsafeReasons } from '../agent/output-gate';
import { ModelGatewayService } from '../llm/model-gateway.service';

export interface KnowledgeAskResult {
  context: 'knowledge_exploration';
  read_only: true;
  abstained: boolean;
  mode: 'abstention' | 'llm_grounded' | 'extractive_grounded';
  answer: string;
  safety_notice: string;
  applicability_disclaimer: string;
  citations: Array<{
    source: string;
    locator: string;
    citation: string;
    score: number;
    document_number?: string;
    revision?: string;
    url?: string;
    pdf_page?: number;
    printed_page?: string;
    scientific?: ScientificMetadata;
  }>;
  hits: Hit[];
}

const SAFETY_NOTICE =
  'Peringatan keselamatan: pekerjaan pada peralatan bertekanan dan komponen hidrolik hanya boleh dilakukan oleh teknisi berkualifikasi dengan mengacu langsung pada dokumentasi resmi pabrikan. Mode eksplorasi ini tidak mengeluarkan instruksi tindakan otomatis.';

@Injectable()
export class KnowledgeService {
  private readonly gateway: ModelGatewayService;

  constructor(private readonly rag: RagService, @Optional() gateway?: ModelGatewayService) {
    this.gateway = gateway ?? new ModelGatewayService();
  }

  getLibrary() {
    return this.rag.listKnowledgeDocuments();
  }

  search(query: string, filters: KnowledgeExploreFilters = {}) {
    return this.rag.exploreKnowledge(query, filters);
  }

  async ask(
    query: string,
    filters: KnowledgeExploreFilters = {},
    options?: { llmClient?: (prompt: string) => Promise<string> },
  ): Promise<KnowledgeAskResult> {
    const cleanQuery = typeof query === 'string' ? query.trim() : '';
    const explored = await this.rag.exploreKnowledge(cleanQuery, filters);
    const hits = explored.hits;

    if (!cleanQuery || !hits.length || hits[0].score < MIN_EVIDENCE_SCORE) {
      return {
        context: 'knowledge_exploration',
        read_only: true,
        abstained: true,
        mode: 'abstention',
        answer:
          'Bukti pada basis pengetahuan yang dipilih tidak cukup untuk menjawab pertanyaan ini secara akurat. Silakan periksa filter dokumen/model/seri atau rujuk dokumentasi resmi pabrikan dan teknisi berkualifikasi.',
        safety_notice: SAFETY_NOTICE,
        applicability_disclaimer: explored.applicability_disclaimer,
        citations: [],
        hits,
      };
    }

    const citations = hits.map((h) => ({
      source: h.source,
      locator: h.locator,
      citation: h.citation,
      score: h.score,
      document_number: h.scientific?.doi ?? h.document?.document_number,
      revision: h.document?.revision,
      url: h.scientific ? `https://doi.org/${h.scientific.doi}` : h.document?.url,
      pdf_page: h.location?.pdf_page,
      printed_page: h.location?.printed_page,
      scientific: h.scientific,
    }));

    const evidenceBlock = hits
      .map((h, i) => `[E${i + 1}] (${h.citation}) ${h.text}`)
      .join('\n');

    const prompt = [
      'Kamu adalah asisten referensi teknis read-only ManualMechanic.',
      'Jawab HANYA berdasarkan bukti berikut dalam bahasa Indonesia yang ringkas dan faktual.',
      'Sertakan rujukan sitasi [E1], [E2], dst. Jika bukti tidak menjawab bagian tertentu, nyatakan secara jujur.',
      'Untuk pekerjaan bertekanan atau berisiko, JANGAN membuat langkah instruksi otomatis; arahkan ke dokumentasi resmi pabrikan dan teknisi berkualifikasi.',
      `Pertanyaan: ${cleanQuery}`,
      `Bukti:\n${evidenceBlock}`,
    ].join('\n\n');

    // Teks AI yang tidak lolos pemeriksaan diganti kutipan apa adanya di bawah.
    let withheld = false;
    const passes = (text: string) => { const safe = !unsafeReasons(text, { evidence: evidenceBlock, manual: evidenceBlock, question: cleanQuery }).length; withheld ||= !safe; return safe; };
    const llmText = options?.llmClient ? (await options.llmClient(prompt)).trim() : '';
    if (llmText && passes(llmText)) {
      return {
        context: 'knowledge_exploration',
        read_only: true,
        abstained: false,
        mode: 'llm_grounded',
        answer: llmText,
        safety_notice: SAFETY_NOTICE,
        applicability_disclaimer: explored.applicability_disclaimer,
        citations,
        hits,
      };
    }

    if (!options?.llmClient && this.gateway.enabled) {
      try {
        const res = await this.gateway.generate({
          messages: [{ role: 'user', text: prompt }],
          temperature: 0.1,
          maxOutputTokens: 512,
          timeoutMs: 12000,
          retries: 0,
        });
        const text = res.text.trim();
        if (text && passes(text)) {
          return {
            context: 'knowledge_exploration',
            read_only: true,
            abstained: false,
            mode: 'llm_grounded',
            answer: text,
            safety_notice: SAFETY_NOTICE,
            applicability_disclaimer: explored.applicability_disclaimer,
            citations,
            hits,
          };
        }
      } catch {
        // Fallback ke sintesis ekstraktif deterministik bila LLM eksternal tidak tersedia
      }
    }

    const extractive = [withheld ? holdNotice(cleanQuery) : '', ...hits
      .slice(0, 3)
      .map((h, i) => `[E${i + 1}] ${h.text} (Sumber: ${h.citation})`)
      ].filter(Boolean).join('\n\n');

    return {
      context: 'knowledge_exploration',
      read_only: true,
      abstained: false,
      mode: 'extractive_grounded',
      answer: `${extractive}\n\nCatatan: Untuk tindakan lapangan atau pekerjaan bertekanan, rujuk dokumentasi resmi pabrikan dan teknisi berkualifikasi.`,
      safety_notice: SAFETY_NOTICE,
      applicability_disclaimer: explored.applicability_disclaimer,
      citations,
      hits,
    };
  }
}
