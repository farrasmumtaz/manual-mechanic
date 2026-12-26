# Progres V2.4
Satu sesi Claude Code, bukan Ralph Loop.

- US-101: rancangan dikunci di tasks/prd-ml-reliability-v2-4-accumulator.md sebelum model dijalankan.
  - Skema resmi rig tidak didapat: repositori Saarland memakai proteksi anti-bot (tidak dilewati), server AMA tidak merespons. Posisi sensor = NOT_EVALUABLE.
  - arXiv 2308.06987 (ZeMA/LMT) mengonfirmasi label accumulator adalah penurunan tekanan pre-charge.
- US-102: tidak ada kebocoran. Valve E tidak robust: gagal pada pergeseran jam (FNR 17,5% pada 0,01 detik lebih awal). PS2 mendominasi. Dua eksperimen selesai; kode keluar 1 hanya dari perintah tail sesudahnya.
- US-103: 27,72% = selalu menebak 90. Sebelas alarm palsu = satu blok, siklus 1757-1767. Keadaan tekanan tinggi khusus cooler 3 pada 240 siklus; hitungan pertama 1,8 detik salah karena jendela terpotong, yang benar sekitar 29 detik.
- US-104: 180 pelatihan. Tidak ada konfigurasi yang layak; cooler terburuk 0,23-0,37. Kriteria tidak diubah dan tidak ada konfigurasi tambahan.
- US-105: alarm palsu 11 ke 10; 148 dari 396 tidak berubah; 106 deteksi hilang di cooler 3.
- US-106: kelayakan dan laporan selesai. Berhenti sebelum V2.5.
