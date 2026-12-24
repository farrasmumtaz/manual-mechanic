# TypeScript RAG Contract Audit (`backend/src/rag/rag.service.ts`)

Dokumen ini mencatat kontrak aktual dari implementasi TypeScript `RagService` (`backend/src/rag/rag.service.ts`, baris 1–176) beserta consumer-nya (`monitor.service.ts`, `components.service.ts`, `procurement.service.ts`, `tools.service.ts`) sebagai acuan mutlak untuk Group B (**Rust + NAPI-RS Equivalent Algorithm**).

---

## 1. Tokenization & Text Normalization

1. **Lowercase behavior:** `s.toLowerCase()` dijalankan terlebih dahulu pada seluruh string UTF-16/Unicode sebelum pencocokan regex.
2. **ASCII matching:** `.match(/[a-z0-9]+/g) || []` hanya mengekstrak urutan karakter ASCII alfanumerik (`a-z`, `0-9`). Karakter non-ASCII, tanda baca, spasi, simbol (`°`, `µ`, `≥`, `±`, huruf beraksen seperti `é`/`ô`) bertindak sebagai pemisah token.
3. **Stopword filtering:** Set `STOP` berisi tepat **14 kata**:
   `['yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'pada', 'atau', 'dengan', 'itu', 'ini', 'the', 'of', 'a']`.
   Kata dengan panjang 1 karakter selain `'a'` (mis. `'b'`, `'1'`, `'c'`) **tidak** disaring. Duplikat term **dipertahankan** dalam array `w`.
4. **Bigram generation:** Setelah seluruh unigram tersaring ada di `w`, bigram bersebelahan `w[i] + "_" + w[i + 1]` ditambahkan di **akhir** array (`out = [...w]`, lalu loop `i = 0 .. w.length - 2`). Jika `w.length <= 1`, tidak ada bigram yang dihasilkan.

---

## 2. TF-IDF & Vector Normalization

5. **Term frequency (`tf`):** `c.tf.set(t, (c.tf.get(t) || 0) + 1)` — menghitung frekuensi mentah setiap token (unigram maupun bigram) per chunk, dan per query (`qt`).
6. **Document frequency (`df`):** Untuk setiap chunk, setiap key unik pada `c.tf.keys()` menambah `df` sebanyak `1` (`df.set(t, (df.get(t) || 0) + 1)`).
7. **IDF (`idf`):** Dihitung **pada seluruh corpus** `N = chunks.length` (bukan hanya eligible chunks), menggunakan rumus:
   `idf(t) = Math.log((1 + N) / (1 + df(t))) + 1` (logaritma natural, `f64`).
8. **TF-IDF weight:** Bobot sublinear untuk term dengan frekuensi `f >= 1`:
   `w = (1 + Math.log(f)) * (idf.get(t) || 0)`.
   Untuk query, hanya term dengan `w != 0` (yaitu `idf > 0`, berarti term ada di corpus) yang dimasukkan ke `qw`.
9. **Document vector norm (`c.norm`):**
   `s = sum_t (((1 + Math.log(f)) * (idf.get(t) || 0)) ^ 2)`, lalu `c.norm = Math.sqrt(s) || 1`.
10. **Query vector norm (`qn`):**
    `qn = sum_t (w ^ 2)` untuk `t` di `qw`, lalu `qn = Math.sqrt(qn) || 1`.

---

## 3. Cosine Similarity, Ranking, & Filtering

11. **Cosine similarity & floating-point order:**
    `let dot = 0;`
    Untuk setiap `[t, w]` di `qw`: jika `f = c.tf.get(t)` ada, `dot += w * (1 + Math.log(f)) * (idf.get(t) || 0);`
    `s = dot / (qn * c.norm);`
    Semua operasi memakai IEEE-754 `f64` (`number`).
12. **Score threshold:** Chunk masuk kandidat hasil hanya jika `s > 0.01` (strictly greater, memakai raw score `s` sebelum pembulatan).
13. **Stable ranking:** `scored.sort((a, b) => b[0] - a[0])` — pengurutan menurun berdasarkan raw score `s`. Di ES2019+/V8, `Array.prototype.sort` bersifat **stabil** (tie pada skor mempertahankan urutan indeks chunk di corpus).
14. **Top-K & rounding:** `scored.slice(0, k)`, lalu setiap hit membulatkan skor pada output: `score: Math.round(s * 1000) / 1000`.
15. **Eligibility filtering:** Tetap ditentukan di TypeScript sebelum/selama seleksi kandidat berdasarkan:
    - `kind` (`'manual' | 'history'`, opsional)
    - `manualMatches(c.manual, component)` untuk chunk manual (`general` selalu cocok; `specific` mewajibkan `component.identity_status === 'verified'`, kecocokan `manufacturer`, `model`, `series`, `document_number`, `revision`, valid `url`, dan entri `applicability` terverifikasi)
    - `c.kind === 'history' && component` mewajibkan `c.component_id === component.id` (dan query SQL `build()` sudah memfilter `verified`, `verified_by IS NOT NULL`, `verified_at IS NOT NULL`, `demo_session_id IS NULL`, `p.is_demo IS DISTINCT FROM true`).

---

## 4. Edge Cases, Lifecycle, & Citation

16. **Empty query:** `tokens("")` menghasilkan `[]` → `qw` kosong → `dot = 0` → `s = 0` (tidak lolos `> 0.01`) → mengembalikan `[]`.
17. **Empty corpus:** `RagService.search()` memanggil `if (!this.chunks.length) await this.build()`. Jika tetap kosong (`N = 0`), `idf` kosong → `qw` kosong → mengembalikan `[]`.
18. **Index rebuild:** `build()` membaca ulang seluruh manual markdown & query history dari DB, membangun `chunks` dan `idf` baru di variabel lokal, lalu mengganti `this.chunks = chunks; this.idf = idf;` secara atomik sebagai snapshot baru.
19. **Citation construction & text:** Dibentuk di TypeScript setelah Top-K:
    - `text`: `c.text` (utuh, agar akhir bagian manual seperti spare part dan risiko tidak hilang)
    - `citation`: `[c.source, document?.document_number, document?.revision && \`rev. ${document.revision}\`, c.locator, c.location?.pdf_page && \`halaman PDF ${c.location.pdf_page}\`, c.location?.printed_page && \`halaman cetak ${c.location.printed_page}\`, document?.scope === 'general' && 'referensi umum'].filter(Boolean).join(', ')`.
