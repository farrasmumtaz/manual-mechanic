# Identitas HPU dan komponen terpasang

Unit HPU tetap menggunakan tabel `pumps` dan ID yang dipakai aplikasi. Pada detail komponen, model HPU dan identitas instance ditampilkan terpisah. Aset simulator membawa label simulasi. Riset ABPAC memberi konteks desain dan daftar kandidat dokumentasi. Kandidat PGH, ABUKG dan HAB belum terhubung ke unit demo atau unit operasional.

## Pencatatan

- Supervisor atau owner dapat mengisi produsen, model, kode konfigurasi, dan sumber identitas unit melalui `POST /api/pumps/:id/identity`. Kolom yang belum diketahui boleh kosong.
- `POST /api/components` menerima `pump_id`, `position_code`, `component_key` sebagai jenis, `component_role`, dan `name`. Misalnya, `main_pump` dan `cooling_pump` dapat sama-sama berjenis `pump` selama kode posisinya berbeda. Instance memperoleh ID stabil.
- `POST /api/components/:id/identity` menyimpan ulang identitas instance yang sama. Kirim kembali nilai yang masih berlaku. Identitas menjadi `verified` setelah supervisor atau owner mengirim `identity_verified: true` bersama produsen, model, seri, dan sumber. Nomor part terpasang dapat tetap kosong. Perubahan identitas menahan kembali kecocokan yang sebelumnya disetujui sampai ditinjau ulang.
- `POST /api/components/:id/compatibilities` mencatat ID part inventaris dan `source`. Status awal `pending`. Keputusan `verified` atau `rejected` memerlukan `review_note` dan menyimpan reviewer, waktu dan jejak audit. Persetujuan membutuhkan identitas instance yang ditinjau dan kedua nomor part yang diketahui.
- Katalog dan perbandingan untuk sebuah mesin memakai `component_id`. Draf PO, persetujuan, dan pengiriman memeriksa kecocokan instance lagi. Penawaran simulasi tetap tersedia untuk fixture simulasi dan dibedakan dari kompatibilitas operasional.

## Metadata manual

Simpan Markdown di `backend/knowledge` dan metadata JSON dengan nama dasar yang sama. Delapan Markdown bawaan diperlakukan sebagai referensi umum. Berkas baru memerlukan metadata dan keputusan cakupan eksplisit. Contoh berikut memakai data fiktif.

```json
{
  "scope": "specific",
  "manufacturer": "Produsen Contoh",
  "document_number": "DOC-100",
  "revision": "2026-01",
  "url": "https://example.com/manual",
  "applicability": [
    {
      "component_id": "ID instance terpasang",
      "model": "P100",
      "series": "S1",
      "source": "Referensi BOM atau inspeksi yang menautkan dokumen ke instance",
      "reviewed_by": "Identitas peninjau"
    }
  ],
  "locations": {
    "4.1 Pemeriksaan": {
      "pdf_page": 8,
      "printed_page": "6"
    }
  }
}
```

Kunci di `locations` mengikuti judul lengkap setelah `##`. Dokumen spesifik masuk pemeringkatan jika instance, produsen, model, dan seri cocok, serta bukti applicability tersedia. Gunakan `"scope": "general"` untuk referensi umum. Setiap hasil menyertakan cakupan dan lokasi kutipan. Simpan revisi sebagai dokumen terpisah dan tinjau ulang applicability ketika revisi berubah. Register tahap ini dikelola melalui berkas repo dan dimuat ketika indeks dibangun ulang.

## Asal bukti manual dan referensi simulasi

Setiap kutipan manual membawa `provenance`:

| Nilai | Arti | Dipakai sebagai bukti |
| --- | --- | --- |
| `VERIFIED_OEM` | Manual pabrikan yang lolos `manualMatches()` untuk instance terverifikasi | Ya |
| `GENERAL_KNOWLEDGE` | Panduan umum atau makalah ilmiah | Hanya referensi umum |
| `SIMULATION_REFERENCE` | Manual acuan untuk aset simulasi | Tidak pernah |

Manual `VERIFIED_OEM` yang relevan (skor minimal 0,08) ditambahkan satu bagian bila kalah peringkat dari panduan umum. Panduan umum tidak digeser, dan manual yang tidak relevan tidak dipaksakan.

Referensi simulasi hanya ditampilkan pada detail komponen dan kasus aset simulasi. Isinya dibaca saat halaman dibuka dan tidak disimpan ke kasus, sehingga tidak mengubah identitas, keyakinan ML, kecukupan bukti, persetujuan, atau kecocokan part. Pump-01 memakai Bosch Rexroth A10VSO seri 52 (RE 92703-01-B, bagian 1.1, halaman 5/60). Data sensornya tetap simulasi berbasis dataset UCI, bukan data operasi A10VSO.

Untuk menambah komponen simulasi lain:

1. Isi `coverage` pada manifest dokumen sesuai cakupan yang tertulis di dokumen aslinya, lalu jalankan `backend/scripts/ingest-knowledge-doc.mjs`. Contoh: `"coverage": [{ "model": "A10VSO", "series": ["52"], "source": "Bagian 1.1, halaman 5/60" }]`.
2. Tambah satu baris di `DEMO_SIMULATION_REFERENCES` (`backend/src/db/v2-seed.ts`). Produsen, nomor dokumen, revisi, model, dan seri harus sama persis dengan metadata dokumen.

Seed hanya mengisi `public_evidence` yang masih kosong pada komponen berstatus `simulated`. Produksi memakai `SEED_DEMO_DATA=false`, jadi datanya perlu diisi lewat langkah terpisah yang disetujui.

## Strategi migrasi

1. Uji pada basis data terisolasi dengan skema sebelumnya dan data representatif. Periksa jumlah record dan ikatan work order, verifikasi, PO, dan riwayat sebelum serta sesudah migrasi.
2. Migrasi menambah metadata tanpa mengganti ID yang sudah digunakan. Nilai nomor part terpasang lama disimpan di `legacy_installed_part_number` untuk peninjauan. Nomor part aktif kembali kosong sampai identifikasi dilakukan. Enam aset seed ditandai simulator melalui kecocokan ID, nama, dan model.
3. Pemetaan kompatibilitas lama tetap tersimpan dengan status `pending`, persetujuan nonaktif, dan status sebelumnya dalam catatan migrasi. Baris simulasi eksplisit dibuat untuk pemetaan katalog demo yang dikenali. PO historis dan relasinya dipertahankan. PO aktif dengan bukti yang belum ditinjau tertahan bila diajukan, disetujui, atau dikirim.
4. Riwayat lama dihubungkan ke instance jika work order atau kasus sudah mempunyai kaitan yang sah. Riwayat yang hanya memiliki jenis gangguan tetap bisa dicari pada tingkat unit. Status verifikasi warisan tanpa peninjau dan waktu direset. Catatan demo dapat tetap ditampilkan sebagai riwayat simulasi.
5. Jalankan migrasi baru sebelum backend baru dinyalakan pada lingkungan target. Migrasi ini memakai satu transaksi. Untuk mundur setelah migrasi berhasil, pulihkan snapshot yang telah diuji bersama versi aplikasi yang sesuai agar aturan lama tidak membaca data baru secara keliru.

Hasil ML eksperimen hanya ditampilkan pada instance dengan target yang terpasang eksplisit. Simulator menghasilkan pembacaan untuk aset demo. Model ML, algoritma, dan aset 3D menggunakan versi yang sudah ada.

## Hasil verifikasi fondasi identitas

- Uji migrasi mengisi skema lama dengan aset demo, aset operasional, pemetaan kompatibilitas, work order, dan riwayat. Migrasi mempertahankan relasi dan isi historis, mengarsipkan nomor part lama, memisahkan kompatibilitas demo, dan menerima pompa kedua.
- Uji integrasi membuktikan pemisahan riwayat dan hasil ML, penolakan manual beda seri, penerimaan identitas tanpa nomor part, dan pemblokiran pengadaan untuk instance tanpa bukti kecocokan. Alur PO demo, persetujuan, dan penerimaan barang lulus.
- Build backend dan frontend lulus. Hasil tes tercatat 159 dari 161 backend, 110 dari 110 frontend, dan 8 dari 8 ML. Dua kegagalan backend pada uji overview dan guardrail risiko tinggi juga muncul pada checkout sebelum perubahan.
- Brave membuka aplikasi lokal dan menampilkan dua pompa sebagai pilihan terpisah, termasuk keadaan pengadaan tertahan pada pompa pendingin. Kontrol yang sama diperiksa pada zoom 200%.
- Basis data uji memakai PGlite. Produksi dan kecocokan konfigurasi mesin lapangan belum diverifikasi.

## Formulir dan bukti konfigurasi

Di halaman Pengadaan, supervisor atau owner dapat membuka **Kelola identitas HPU dan komponen**. Pilih unit terlebih dahulu, lalu pilih apakah akan mencatat bukti HPU, menambah komponen, atau memperbarui identitas instance terpilih. Kode posisi unik per unit. Komponen sejenis dapat memakai peran dan posisi yang berbeda.

Form menyimpan dokumentasi publik terpisah dari bukti identitas pada unit. Keduanya memuat dokumen, revisi jika tersedia, URL jika tersedia, halaman atau bagian, catatan peninjauan, dan peninjau. Referensi publik mewajibkan URL. Simulator menerima referensi publik dan mempertahankan kode model demo yang sudah ada. Identitas fisik operasional hanya dapat diisi bersama bukti pemasangan atau konfigurasi pada unit yang sama. Jejak audit menyimpan perubahan sebelumnya. Perubahan bukti pemasangan atau identitas menahan kembali persetujuan part yang terdampak. Penambahan referensi publik mempertahankan hasil peninjauan pemasangan sebelumnya.

Migrasi bukti menambah dua kolom bukti JSON pada HPU dan komponen dalam satu transaksi. Sebelum penerapan produksi, siapkan backup yang bisa dipulihkan dan uji pemulihan pada database terisolasi. Catat jumlah unit simulator, instance, riwayat, serta PO dan persetujuan aktif sebelum migrasi. Sesudah migrasi, bandingkan jumlah dan FK, periksa sampel audit serta izin form, dan uji pemilihan manual dan pemblokiran pengadaan. Jika pemeriksaan gagal, hentikan penulisan, pulihkan snapshot teruji dan versi aplikasi yang cocok, lalu validasi ulang sebelum membuka akses.

Build backend dan frontend lulus. Suite lokal lulus 162 tes backend dan 111 tes frontend. Dua tes backend sebelumnya memakai simulator nonaktif tanpa data awal. Overview tidak bisa melaporkan kondisi normal, dan uji risiko tinggi berhenti karena tidak ada data sensor sebelum mencapai keputusan approval. Fixture kini mengisi pembacaan sehat dari profil yang sudah ada. Assertion dan guardrail tetap digunakan. Di Brave, penambahan pompa pendingin dengan referensi publik menghasilkan ID baru, referensi manual umum, dan pengadaan yang tertahan.
