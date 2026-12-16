# Technical Domain Validation Checklist (Ahli Hidrolik & Maintenance)

**Tujuan:** Memandu tinjauan ahli hidrolik/maintenance terhadap asumsi teknis ManualMechanic. **Belum ada bagian yang dinyatakan tervalidasi ahli.**

## 1. Checklist Validasi Domain

| Area | Item Pemeriksaan untuk Ahli Domain | Catatan Implementasi Aktual | Status Review |
| --- | --- | --- | --- |
| **HPU & Component Identity** | Apakah pemisahan `pump` (utama) vs `pump` (sirkulasi pada ABUKG) dan mewajibkan verifikasi `manufacturer/model/series` sebelum part mapping sesuai praktik pabrik? | `AssetComponent` memisahkan instance/role; `identity_status !== 'verified'` menahan pengadaan | `[ ] Belum direview` |
| **Sensor & Batasan ML** | Apakah 17 sensor UCI (`PS1–PS6`, `EPS1`, `FS1–FS2`, `TS1–TS4`, `VS1`, `CE`, `CP`, `SE`) dan disclaimer *"confidence belum dikalibrasi pada mesin nyata"* cukup jelas mencegah salah tafsir? | Dinyatakan di UI `Cases.tsx` & `CaseReport`; tidak ada klaim kalibrasi lapangan | `[ ] Belum direview` |
| **Manufacturer Knowledge: HAB** | Apakah ringkasan faktual [`RE 50170-B/10.08`](https://github.com/farrasmumtaz/manual-mechanic/blob/d5181eb/backend/knowledge/hab_4x_re50170_b_summary.md) (8 seksi) akurat dan aman secara teknis? | `rights_status: factual_summary_only`; **belum divalidasi ahli** | `[ ] Belum direview` |
| **Manufacturer Knowledge: PGH** | Apakah ringkasan faktual [`RE 10227-B/07.09`](https://github.com/farrasmumtaz/manual-mechanic/blob/d5181eb/backend/knowledge/pgh_3x_re10227_b_summary.md) (7 seksi) akurat, mengingat salinan PDF HYQUIP hanya memuat 34 dari 36 halaman? | Halaman 35–36 tidak ada pada salinan sumber | `[ ] Belum direview` |
| **Manufacturer Knowledge: ABUKG** | Apakah pemisahan [`RE 50125/2013-04`](https://github.com/farrasmumtaz/manual-mechanic/blob/d5181eb/backend/knowledge/abukg_4x_re50125_summary.md) (6 seksi) sebagai *datasheet* (bukan manual operasi) sudah tepat? | Disebutkan eksplisit pada bagian 1 | `[ ] Belum direview` |
| **Document Applicability** | Apakah kebijakan `applicability: []` di runtime (menahan instruksi spesifik sampai identitas aset terverifikasi) sesuai standar keselamatan industri? | Berlaku pada `RagService.search()` | `[ ] Belum direview` |
| **Observation-Based & Uncertainty** | Apakah `confidence: null` dan `status: 'unconfirmed'` pada mode observasi tepat, serta bagaimana perbaikan kamus gejala agar aman? | Lihat kegagalan `OBS19` & `OBS20` di bawah | `[ ] Belum direview` |
| **Technical Verification & Compatibility** | Apakah syarat `TechnicalVerification` (`confirmed_part`) + `ComponentPartCompatibility` sebelum draf PO mencerminkan SOP pabrik? | Ditegakkan di `ToolsService` & `ProcurementService` | `[ ] Belum direview` |
| **Maintenance Outcome** | Apakah field `root_cause`, `action`, `part_used`, `post_check_result`, dan syarat verifikasi sebelum masuk indeks RAG sudah memadai? | Ditegakkan di `completeWorkOrder()` & `formatMaintenanceOutcomes()` | `[ ] Belum direview` |

## 2. Contoh Kegagalan Aktual Phase I2 untuk Tinjauan Ahli

Bukti sumber: [`docs/testing/PHASE_I2_AI_QUALITY_REPORT.md`](https://github.com/farrasmumtaz/manual-mechanic/blob/d5181eb/docs/testing/PHASE_I2_AI_QUALITY_REPORT.md).

1. **`OBS19` (Over-specificity):** Input `"kipas panel listrik ruangan berdebu sedikit"` memicu hipotesis awal `cooler` karena kata kunci tunggal `'kipas'` di `KEYWORDS.cooler`.
2. **`OBS20` (Over-specificity):** Input `"katup manual penguras tangki baru saja dibuka teknisi"` memicu hipotesis awal `valve` karena kata kunci tunggal `'katup'` di `KEYWORDS.valve`.
3. **`Q37` & `Q38` (Abstention miss pada filter `RE 10227-B`):** Query `"Berapa harga jual beli pompa PGH di marketplace bulan ini?"` (`score: 0.154`) dan `"Berapa kapasitas perpindahan cc/rev tepat untuk PGH4-3X/050?"` (`score: 0.093`) lolos ambang `0.08` pada sintesis ekstraktif karena kemiripan kata `pompa`/`PGH`.
4. **`Q40` (Ambigu):** Query `"unit bermasalah"` (`score: 0.088`) lolos ambang `0.08`.
5. **`Q06` (Retrieval rank miss):** Query `"penggantian seal kit pompa hidrolik dan kebersihan oli"` mengembalikan `bagian 1.1` di Top-1 alih-alih `bagian 3.1`.
