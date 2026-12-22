# Phase W.4 ? Scientific evidence in the existing Mode D architecture

**Integrasi offline terverifikasi.** Baseline 06439b1. Semua model dalam verifikasi memakai provider fixture lokal; tidak ada Gemini/live API atau pengukuran kualitas reasoning live. Korpus tetap lima paper / 48 chunk naratif yang diterima W.3; 253 chunk lain tetap dikarantina. Tidak ada corpus expansion atau ingestion produksi.

## Jalur yang benar-benar dipakai

ToolsService.search_manual -> RagService/TypeScript-C3 -> ScopedToolExecutor(maintenance) -> runMaintenanceAgent -> ModelGatewayService.generateRouted -> scientific claim validator -> runVerificationAgent -> terminal deterministik/human approval.

Tidak ada tool retrieval baru, allowlist baru, scheduler baru, gateway alternatif, atau loop orkestrator kedua. search_manual tetap mengembalikan results manual secara terpisah; scientific_results hanya ditambahkan bila instance RAG pilot telah dikonfigurasi dan menghasilkan bukti di atas ambang kecukupan existing. scientific_query opsional mengambil goal/fault berbahasa natural tanpa mengganti query manual atau mapping aset. Tool yang sama tetap dihitung satu kali terhadap budget maintenance.

Pada Mode D, hanya maintenance dan verification menerima context ilmiah. Maintenance memiliki izin search_manual existing; verification menerima context dari orkestrator dan tetap hanya dapat mengeksekusi tool readiness existing. Diagnosis/procurement tidak menerima excerpt ilmiah; referensi EV-SCI dikeluarkan dari task procurement. Runner menolak penerima ilmiah yang tidak berwenang sebelum provider dispatch. Capability/proposal validator existing tetap tidak menerima referensi yang belum diambil ketika planning awal; tidak ada scientific capability operasional yang diiklankan di luar konfigurasi pilot.

## Kontrak bukti dan penolakan

- Bukti hanya berasal dari 48 chunk yang sudah lolos loader C3 W.3. Scoped tool mempertahankan batas case/pump dan menolak write tools; ID referensi EV-SCI diikat ke case + chunk. DOI, halaman fisik, lisensi, hash PDF/teks dan provenance diverifikasi dari hasil retrieval sebelum diteruskan.
- Excerpt dibatasi 500 karakter, maksimum dua sumber. Dengan context ilmiah aktif, respons spesialis wajib JSON claims dengan evidence_ref, doi, pdf_page, quote dan conclusion_type=research_background. Klaim kosong adalah abstention yang valid, termasuk ketika query ilmiah tidak menghasilkan bukti.
- Hanya kutipan sumber persis 40?160 karakter yang tersedia di excerpt dapat diterima. DOI/halaman harus cocok dengan referensi yang benar-benar diambil untuk kasus tersebut. Referensi lintas kasus, referensi karantina/tidak diambil, kutipan karangan, JSON malformed, field tambahan dan kesimpulan applicability/tindakan aset ditolak. Tidak ada scientific paraphrase atau semantic entailment yang diasumsikan dari kecocokan kata.
- Advisory ditulis ulang secara deterministik dari kutipan yang diterima; teks kesimpulan bebas model yang ditolak tidak disimpan sebagai advisory. scientific_claims, scientific_validation_errors dan reference IDs memberi jejak observabel. Sumber yang tercantum sebagai citation adalah bukti retrieval, bukan pengesahan seluruh kesimpulan model.
- Paper tidak masuk manual_hits atau EV-MANUAL. Pada konteks ilmiah pilot, ketiadaan manual specific yang lolos pencocokan komponen memblokir applicability teknis walaupun paper tersedia. Invalid scientific evidence atau kesimpulan model yang ditolak dibawa ke verification sebagai blocker dan tidak dapat berakhir siap approval. Conflict/readiness/stale approval/technical verification existing tetap berwenang.
- Tidak ada perubahan jumlah maksimum panggilan tool/LLM per role atau global attempt budget. Output token request untuk kontrak JSON ilmiah dibatasi 320, dibanding 160 untuk advisory lama; tidak menambah provider call. Tidak ada fallback untuk menjalankan tindakan protected atau memberi approval otomatis.

## Verifikasi aktual

**39 tes unik pada 5 suite lulus** memakai konfigurasi scientific-agent.jest.config.cjs; **backend build PASS**. Suite: scientific-multi-agent (11 kasus), scientific-rag-pilot, phase-o-multi-agent, phase-u1-llm-centric, phase-v03-budget. Regresi payload malformed juga mencakup span provenance null. Setelah koreksi guard null, kasus tersebut dijalankan ulang secara terarah dan lulus, lalu build backend kembali lulus. Pengulangan tidak menambah hitungan tes unik. Tidak ada benchmark A/B/C/D dijalankan.

Tes integrasi baru menggunakan RAG C3 nyata, korpus 48 chunk existing, ToolsService.call/search_manual/search_history/list_asset_components nyata, ScopedToolExecutor, MultiAgentOrchestrator, ModelGateway routing dan validator nyata. Sensor/ML/readiness memakai fixture Phase V yang sudah ada; provider lokal memberi proposal/kutipan terstruktur. Mapping manual HAB hanya fixture sintetis pada salinan temporary, bukan identitas atau approval instalasi nyata.

| Kasus | Hasil teramati |
|---|---|
| Bukti valid + manual specific pada fixture aset | Proposal strategis diterima; maintenance dan verification masing-masing menerima prompt ilmiah dan mengeluarkan satu kutipan tervalidasi; terminal ready_for_human_approval; requires_human_approval=true |
| DOI salah / halaman 999 / referensi karantina-tidak diambil | Klaim maintenance ditolak; advisory null; terminal blocked; tidak ada write execution |
| Kutipan karangan / conclusion_type applicability aset | Ditolak sebagai unsupported; terminal blocked; human approval tetap wajib |
| Paper tersedia tetapi manual specific tidak berlaku | SCIENTIFIC_RESEARCH_NOT_ASSET_MANUAL; terminal blocked |
| Referensi kasus A digunakan pada kasus B | UNRETRIEVED_OR_CROSS_CASE_SCIENTIFIC_REFERENCE |
| Akses tool diagnosis, write tool, lintas kasus, penerima procurement | Ditolak sebelum dispatch yang dilarang |
| Budget provider fixture | Semua panggilan routing/specialist menggunakan budget bersama, maksimum 5 attempts pada satu run fixture |

Tes W.3 tetap membuktikan 48 terindeks/253 excluded, metadata DOI/page/license/provenance, deduplikasi, prioritas manual, isolasi aset, default scientific-off dan tidak berubahnya hash knowledge base pabrikan/staging W.2. Regresi Mode D/guardrail/shared-budget existing juga lulus. Tidak ada korpus sumber atau konfigurasi produksi diubah.

## Reproduksi

Dari backend:

~~~powershell
node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand --config ./test/scientific-agent.jest.config.cjs --silent
npm.cmd run build
~~~

## Batas

Ini membuktikan integrasi fungsional mocked melalui jalur produksi, bukan kualitas reasoning Gemini atau kesiapan live/production. Hanya kutipan latar penelitian yang didukung; klaim ilmiah hasil sintesis bebas sengaja ditolak sampai ada metode validasi yang memadai. Kutipan persis tidak membuktikan kebenaran ilmiah, entailment di luar konteks, atau applicability terhadap aset. Snapshot bibliografi/lisensi tetap bukti W.2, bukan verifikasi publisher terkini; tidak ada API baru. Konfigurasi RAG pilot tetap opt-in, flag operasional tidak diaktifkan. Tidak ada frontend, dependency baru, paid/live API, corpus expansion, benchmark semua mode, push atau merge. Pekerjaan berhenti pada commit lokal.
