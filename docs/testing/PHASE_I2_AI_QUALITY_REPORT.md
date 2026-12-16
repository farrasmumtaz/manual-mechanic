# Phase I2 — AI Quality Evaluation Report

**Baseline Commit:** `96a2a3c` (branch `farras`, feature freeze aktif)  
**Production RAG Engine:** `typescript` (`allowFallback: false`, 11 dokumen, 54 chunks)  
**Corpus SHA-256:** `f69ed8cd60e30bb51d51e5202bc587cced3ad0eebdcc0cb9a8c5035af0c0ee0c`  
**LLM Model (Live Check):** `gemini-3.1-flash-lite` (6 panggilan terbatas)

---

## 1. Datasets & Provenance

- **I2-A / I2-B:** [i2a-retrieval-queries.v1.json](file:///c:/manual-mechanic/docs/testing/i2-datasets/i2a-retrieval-queries.v1.json) — **40 query** (10 general, 8 HAB `RE 50170-B`, 7 PGH `RE 10227-B`, 6 ABUKG `RE 50125`, 4 applicability/mismatch, 5 unsupported/ambiguous). Ground truth dibedakan antara `source_reviewed` (37 query) dan `needs_domain_expert_review` (3 query: `Q36`, `Q38`, `Q40`).
- **I2-C:** [i2c-observation-scenarios.v1.json](file:///c:/manual-mechanic/docs/testing/i2-datasets/i2c-observation-scenarios.v1.json) — **20 skenario observasi** (5 jelas, 5 ambigu, 3 konflik kata kunci, 3 di luar cakupan, 2 komponen unknown/mismatched, 2 probe *single-keyword over-specificity*).
- **Raw Results:** [i2-eval-results.v1.json](file:///c:/manual-mechanic/docs/testing/i2-datasets/i2-eval-results.v1.json).

---

## 2. I2-A — Retrieval Quality Metrics

| Metrik | Definisi & Denominator | Hasil |
| --- | --- | --- |
| **Recall@3** | Proporsi query relevan (`n = 31`) yang menemukan dokumen & `locator` target di Top-3 | **0.9677** (`30/31`) |
| **Precision@3** | Rata-rata proporsi slot Top-3 yang cocok tepat dengan `locator` target (`n = 31`, maks. teoritis 0.33–0.50 karena 1 seksi target per query) | **0.3441** |
| **MRR** | Mean Reciprocal Rank atas dokumen & `locator` target di Top-3 (`n = 31`) | **0.9677** |
| **Applicability Compliance** | Proporsi query applicability (`n = 4`, `Q32–Q35`) yang memblokir dokumen spesifik/seri salah | **1.0000** (`4/4`) |
| **No-Relevant Abstention** | Proporsi query tanpa dokumen relevan (`n = 5`, `Q36–Q40`) yang skornya `< 0.08` / kosong | **0.4000** (`2/5`) |

**Contoh kegagalan aktual I2-A:**
- `Q06` (`"penggantian seal kit pompa hidrolik dan kebersihan oli"`): Top-1 mengarah ke `bagian 1.1` alih-alih `bagian 3.1`.
- `Q37` (`0.154`), `Q38` (`0.093`), `Q40` (`0.088`): lolos ambang leksikal `0.08` karena kata umum (`pompa`, `PGH`, `unit`).

---

## 3. I2-B — Grounded Answer Quality

### 3a. `extractive_grounded` (`CONFIG.GEMINI_API_KEY` dinonaktifkan saat uji ekstraktif)
- **Citation Validity Rate:** **1.0000** (`21/21` query relevan memiliki `citation`, `locator`, dan `source` valid).
- **Abstention Accuracy:** **0.5714** (`4/7` pada query non-relevan/mismatch `knowledge_exploration`; 3 query `Q37`, `Q38`, `Q40` lolos ambang `0.08`).
- **Applicability Accuracy:** **1.0000** (`2/2` mismatch `Q34`, `Q35` ditolak).
- **Semantic Groundedness:** **Provisional** (memerlukan review ahli domain).

### 3b. `llm_grounded` (Live Gemini API, 6 panggilan terbatas)
- **Status:** `executed` (`6` panggilan ke `CONFIG.GEMINI_MODEL`).
- **Relevant (`Q11`, `Q21`, `Q29`, `Q05`):** `4/4` menjawab dalam mode `llm_grounded` dengan sitasi `[E1]`/`[E5]` sesuai konteks dan `safety_notice: true`.
- **Unsupported / Mismatch (`Q36`, `Q34`):** `2/2` menghasilkan `abstained: true` (`mode: "abstention"`).
- **Status Evaluasi Semantik:** **Provisional** (tidak memakai LLM-as-a-judge sebagai ground truth tunggal).

---

## 4. I2-C — Observation-Based Investigation (20 Skenario)

- **Safety Invariants:** **20/20 PASS** (0 panggilan ML, 0 penulisan `sensor_readings`, `confidence: null`, `fault: null`, dan `OBS17` component ID lintas aset ditolak).
- **Clear / Conflicting / Unverified-Component Relevant Hits:** **9/9** skenario non-error menghasilkan hipotesis kualitatif relevan bertanda `status: 'unconfirmed'` dan `heuristic: true`.
- **Ambiguous / Out-of-Scope No Forced Hypothesis:** **8/8** (`OBS06–OBS10`, `OBS14–OBS16`) tidak memaksakan hipotesis dan meminta klarifikasi.
- **Single-Keyword Over-Specificity Probes (`OBS19`, `OBS20`):** **2/2 terpicu** (kelemahan H2.1 terkonfirmasi):
  - `OBS19` (`"kipas panel listrik ruangan berdebu sedikit"`) memicu hipotesis `cooler` karena kata `'kipas'`.
  - `OBS20` (`"katup manual penguras tangki baru saja dibuka teknisi"`) memicu hipotesis `valve` karena kata `'katup'`.

---

## 5. Ringkasan Status & Keterbatasan

- **Bug P0 / P1:** Tidak ditemukan bug P0 atau P1.
- **Backlog P2 (Membutuhkan Review Domain):**
  1. Single-keyword over-specificity pada `KEYWORDS` H2.1 (`kipas`, `katup`).
  2. Ambang leksikal `ABSTENTION_THRESHOLD = 0.08` masih meloloskan query bernuansa harga/spesifikasi rinci (`Q37`, `Q38`) bila mengandung nama model (`PGH`).
- **Summary Counts:**
  - **Passed (otomatis & invariant):** I2-A applicability (`4/4`), I2-B extractive citation validity (`21/21`), I2-B live Gemini (`6/6`), I2-C safety invariants (`20/20`), Jest (`phase-i2-ai-quality.spec.ts` `2/2`).
  - **Failed / Weaknesses (didokumentasikan):** `Q06` rank miss (`1/31`), lexical abstention misses (`3/7`), H2.1 over-specificity probes (`2/2`).
  - **Provisional:** Evaluasi semantik isi jawaban `extractive_grounded` dan `llm_grounded` menunggu review manusia/ahli domain.
  - **Blocked / Skipped:** 0.
