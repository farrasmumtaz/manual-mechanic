import { Injectable } from '@nestjs/common';
import { CONFIG } from '../config';
import { Hit, KnowledgeExploreFilters, RagService } from '../rag/rag.service';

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
  }>;
  hits: Hit[];
}

const ABSTENTION_THRESHOLD = 0.08;
const SAFETY_NOTICE =
  'Peringatan keselamatan: pekerjaan pada peralatan bertekanan dan komponen hidrolik hanya boleh dilakukan oleh teknisi berkualifikasi dengan mengacu langsung pada dokumentasi resmi pabrikan. Mode eksplorasi ini tidak mengeluarkan instruksi tindakan otomatis.';

@Injectable()
export class KnowledgeService {
  constructor(private readonly rag: RagService) {}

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

    if (!cleanQuery || !hits.length || hits[0].score < ABSTENTION_THRESHOLD) {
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
      document_number: h.document?.document_number,
      revision: h.document?.revision,
      url: h.document?.url,
      pdf_page: h.location?.pdf_page,
      printed_page: h.location?.printed_page,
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

    if (options?.llmClient) {
      const llmText = (await options.llmClient(prompt)).trim();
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

    if (CONFIG.GEMINI_API_KEY) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(CONFIG.GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(CONFIG.GEMINI_API_KEY)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.1, maxOutputTokens: 512 },
            }),
            signal: AbortSignal.timeout(12000),
          },
        );
        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim();
          if (text) {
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
        }
      } catch {
        // Fallback ke sintesis ekstraktif deterministik bila LLM eksternal tidak tersedia
      }
    }

    const extractive = hits
      .slice(0, 3)
      .map((h, i) => `[E${i + 1}] ${h.text} (Sumber: ${h.citation})`)
      .join('\n\n');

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
