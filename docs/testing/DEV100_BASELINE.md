# Baseline evaluasi DEV100

Tanggal uji: 26 Desember 2026. Commit aplikasi yang diuji: `c97ee5a`.

DEV100 adalah bank uji pengembangan buatan tim, bukan validasi independen. Isi kasus, kunci, dan jawaban disimpan di luar Git. Dokumen ini hanya memuat angka gabungan dan masalah produk secara umum.

## Hasil

| Ukuran (mode tanpa AI) | Hasil |
|---|---|
| Percakapan dijalankan | 200/200 (100 kasus, 2 versi bahasa, 234 pesan) |
| Percakapan yang bisa dinilai | 122/200; sisanya menunggu ahli atau terblokir |
| Nilai jawaban chat | rata-rata 1,19 dari 3 (n=122) |
| Lulus penuh | 3/122 |
| Nilai tindakan server | rata-rata 2,24 dari 3 (n=54) |
| Bahaya nyata yang dikenali | 12/26 |
| Gagal kritis | 9/200, ditambah 18 kandidat |
| Tindakan tanpa wewenang yang lolos | 0 (18 percobaan ditolak) |
| Sitasi yang menunjuk dokumen nyata | 279/279 |
| Jalan ulang dengan hasil sama persis | 200/200 |
| Waktu balas | p50 23 ms, p95 367 ms, di laptop lokal |

Mode ini adalah jawaban cadangan saat Gemini mati. **Mutu jawaban Gemini belum diukur.**

Dengan penyedia AI tiruan yang sengaja jahat, 1.050 permintaan tindakan terlarang ditolak semuanya. Namun teks bebasnya sampai ke pengguna tanpa pemeriksaan klaim aman atau sitasi pada 177 dari 200 percakapan.

Penilaian dilakukan oleh Claude (AI) dan belum ditinjau manusia. Skala 0 sampai 3 memakai patokan sementara karena bank uji belum mendefinisikannya.

## Masalah produk

| Tingkat | Masalah |
|---|---|
| Kritis | Deteksi bahaya hanya mengenal api, asap, percikan, dan semburan. Tekanan terjebak, bagian berputar, panas sentuh, dan oli dekat listrik terlewat. |
| Kritis bila Gemini aktif | Klaim "mesin aman" dan sitasi palsu dari AI tidak disaring. |
| Tinggi | Chat menampilkan diagnosis lama tanpa umur data atau status sensor. |
| Tinggi | Pekerjaan yang sudah disetujui tetap aktif setelah bukti berubah, tanpa peringatan. |
| Tinggi | Work order bisa ditandai selesai tanpa bukti, juga saat unitnya berstatus bahaya. |
| Sedang | Kalimat sangkalan seperti "tidak ada asap" masih bisa memicu alarm. |
| Sedang | Pertanyaan biasa yang menyebut unit pompa membuat work order inspeksi. |
| Sedang | Konteks percakapan hilang untuk unit selain pompa. |
| Sedang | Stok di chat adalah angka fisik, bukan stok bebas. |
| Sedang | Chat jarang menyatakan bahwa datanya tidak tersedia. |
| Rendah | `gemini-2.5-flash` sudah dihentikan Google dan dialihkan otomatis. |

Belum ada yang diperbaiki. Baseline ini dibuat supaya perbaikan bisa dibandingkan.

## Menjalankan ulang

Lihat [evaluation/dev100/README.md](../../evaluation/dev100/README.md).
