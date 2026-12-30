# ManualMechanic

ManualMechanic membantu tim perawatan pabrik menangani gangguan mesin hidrolik, dari tanda pertama di sensor sampai suku cadang pengganti diterima di gudang. Agen AI memeriksa data sensor, buku manual, riwayat perbaikan, dan stok. Keputusan berisiko tinggi dan pembelian tetap disetujui manusia.

**Coba langsung:** [manualmechanic.vercel.app](https://manualmechanic.vercel.app), lalu klik **Coba demo**. Tidak perlu akun.

![Ruang kendali dengan enam mesin hidrolik dalam 3D. Pump-03 ditandai kritis karena katupnya lambat bereaksi.](docs/images/ruang-kendali.jpg)

> **Yang masih simulasi:** data sensor berasal dari simulator berbasis dataset UCI, dan ketiga supplier di demo adalah contoh. Model belum diuji pada mesin pabrik sungguhan. Rinciannya ada di [Batasan](#batasan).

## Apa yang bisa dilakukan

### Memantau dan mendiagnosis

- **Ruang kendali 3D** menampilkan enam mesin beserta statusnya. Mesin dapat dibuka untuk melihat pompa, katup, pendingin, dan akumulator.
- **Model ML** mendeteksi pembacaan yang tidak wajar dan memperkirakan bagian mana yang bermasalah. Data sensor yang rusak atau kedaluwarsa ditandai, tidak dianggap normal.
- **Tanya asisten** menjawab pertanyaan teknisi dengan rujukan ke manual dan riwayat perbaikan. Asisten menerima teks dan foto.

![Jawaban asisten untuk permintaan analisis Pump-03](docs/images/tanya-asisten.png)

### Bertindak dalam batas aman

Agen memilih langkah berdasarkan bukti, keyakinan model, dan tingkat risiko. Keyakinan model saja tidak pernah cukup untuk menjalankan perbaikan:

| Keadaan | Tindakan agen |
| --- | --- |
| Keyakinan minimal 80%, atau risiko tinggi | Menyusun rekomendasi, lalu menunggu supervisor sebelum membuat perintah kerja, jadwal, atau pembelian |
| Keyakinan 50–80%, atau bukti saling bertentangan | Bertanya dulu ke teknisi |
| Model menyebut normal, tetapi teknisi melaporkan gejala | Membuka inspeksi fisik dan bertanya, tidak menutup kasus sebagai normal |
| Keyakinan di bawah 50% | Meneruskan ke teknisi senior |
| Pembacaan di luar rentang data latih | Memberi peringatan dan meminta peninjauan manusia |

Aturan ini diperiksa di backend, jadi tetap berlaku walaupun usulannya datang dari LLM.

![Halaman masalah mesin tempat supervisor menugaskan teknisi](docs/images/masalah-mesin.png)

### Membeli suku cadang

- Setelah teknisi memastikan suku cadang yang dibutuhkan, sistem mengecek stok. Jika stok cukup, barang disisihkan tanpa pembelian.
- Jika stok habis, harga, ongkos kirim, waktu tiba, dan garansi tiap supplier dibandingkan. Totalnya dihitung oleh kode, bukan oleh AI.
- Persetujuan terikat pada isi pesanan. Jika pesanan diubah, persetujuan lama batal.
- Stok baru bertambah setelah barang dicatat diterima.
- Surat pesanan dapat diunduh sebagai PDF, dan pemberitahuan dikirim lewat Telegram.

| Membandingkan supplier | Menyetujui pembelian |
| --- | --- |
| ![Perbandingan penawaran tiga supplier](docs/images/pilih-supplier.png) | ![Halaman persetujuan pembelian oleh supervisor](docs/images/persetujuan.png) |

## Coba demo

Setiap pengunjung mendapat ruang demo sendiri yang terpisah dari data operasional dan pengunjung lain.

1. Di halaman masuk, klik **Coba demo**, pilih **Katup rusak, stok habis**, lalu **Mulai demo**. Tutup kotak sambutan dengan **Mulai bekerja**.
2. Sebagai **Teknisi**, klik **Periksa kebutuhan suku cadang**. Pilih **Perlu ganti suku cadang**, isi temuan Anda, lalu klik **Simpan dan cek stok**.
3. Pilih salah satu supplier dan klik **Ajukan pembelian**.
4. Di bilah demo, ubah **Coba sebagai** menjadi **Supervisor**. Buka pembelian tadi dan klik **Setujui pembelian**, lalu **Kirim pesanan ke supplier**.
5. Klik **Catat barang diterima**. Stok gudang bertambah pada langkah ini.
6. Untuk melihat kerja agen, buka **Tanya asisten** dan ketik `Analisis Pump-03`. Karena risikonya tinggi, agen menunggu keputusan supervisor.

Enam keadaan lain juga tersedia: pompa bocor dengan stok tersedia, selang bocor yang menyemburkan oli, sensor mati, suku cadang belum pasti, penawaran kedaluwarsa, dan pesan ke supplier yang gagal. Untuk mencoba perintah kerja sampai selesai, pilih **Pompa bocor, stok ada**: demonya dimulai sebagai **Supervisor** yang memilih teknisi, lalu ubah **Coba sebagai** menjadi **Teknisi** untuk menyelesaikannya. **Ulangi demo** mengembalikan keadaan awal, maksimal 10 kali per sesi.

## Akun demo

Tidak ada username atau password yang perlu diisi. **Coba demo** langsung memberi akses, dan peran diganti lewat **Coba sebagai**:

| Peran | Yang bisa dicoba |
| --- | --- |
| Teknisi | Memeriksa mesin, bertanya ke asisten, memastikan suku cadang, mengajukan pembelian, menyelesaikan perintah kerja |
| Supervisor | Menugaskan atau mengganti teknisi, menutup laporan bahaya, menyetujui atau menolak pembelian |
| Pengadaan | Mengirim pesanan yang sudah disetujui dan mencatat barang diterima |

## Teknologi

| Lapisan | Teknologi |
| --- | --- |
| Frontend | React 18, TypeScript, Vite 8, TanStack Query, Three.js dengan React Three Fiber |
| Backend | NestJS 12, Prisma 7, PostgreSQL |
| Layanan ML | Python 3.12, FastAPI, scikit-learn 1.9 (`IsolationForest` dan empat `RandomForestClassifier`) |
| AI | Gemini dengan pemanggilan tool dan pencarian dokumen TF-IDF. Tanpa Gemini, agen berjalan dengan aturan tetap |
| Pengujian | Vitest, Jest, Supertest, PGlite, pytest |

## Menjalankan di komputer sendiri

### Prasyarat

- Dengan Docker: Docker Desktop saja.
- Tanpa Docker: Node.js 24, Python 3.12, dan PostgreSQL 15 atau lebih baru.

### Dengan Docker

```powershell
Copy-Item .env.docker.example .env.docker
# Isi JWT_SECRET di .env.docker dengan teks acak minimal 32 karakter
docker compose --env-file .env.docker up --build
```

Buka `http://localhost:8080`.

### Mulai di Windows / PowerShell

Jalankan tiap layanan di terminal terpisah, mulai dari folder utama proyek.

**1. Layanan ML, port 8100**

```powershell
Set-Location .\ml
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app:app --port 8100
```

**2. Backend, port 8000**

```powershell
Set-Location .\backend
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# Isi DATABASE_URL dan DIRECT_URL di backend/.env.
# Untuk pertama kali, set SEED_DEMO_DATA=true agar data contoh dibuat, lalu kembalikan ke false.
npm.cmd run db:migrate
npm.cmd run auth:setup
npm.cmd run start:dev
```

**3. Frontend, port 5173**

```powershell
Set-Location .\frontend
npm.cmd ci
npm.cmd run dev
```

Buka `http://localhost:5173`.

### Pengaturan backend

Tabel ini memuat pengaturan yang paling sering dipakai. Daftar lengkapnya ada di [backend/.env.example](backend/.env.example).

| Variabel | Wajib | Fungsi |
| --- | --- | --- |
| `DATABASE_URL`, `DIRECT_URL` | Ya | Koneksi PostgreSQL untuk aplikasi dan migrasi |
| `JWT_SECRET`, `AUTH_ENABLED` | Ya di produksi | Login; secret minimal 32 karakter |
| `FRONTEND_ORIGIN` | Ya di produksi | Alamat frontend yang diizinkan, tanpa wildcard |
| `ML_URL`, `ML_API_KEY` | Tidak | Alamat dan kunci layanan ML |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Tidak | Mengaktifkan LLM |
| `GEMINI_BACKUP_MODELS` | Tidak | Model Gemini cadangan saat model utama terkena limit, dipisah koma |
| `LLM_FALLBACK_PROVIDER` | Tidak | Penyedia LLM cadangan selain Gemini |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Tidak | Mengirim Telegram sungguhan; jika kosong, pesan hanya dicatat |
| `AUTO_AGENT` | Tidak | Agen memeriksa gangguan secara otomatis (bawaan `true`) |
| `SIM_ENABLED`, `SIM_ON_READ` | Tidak | Simulator sensor; `SIM_ON_READ` untuk hosting serverless seperti Vercel |
| `DATA_STALE_SECONDS` | Tidak | Umur data sensor sebelum dianggap kedaluwarsa (bawaan 600 detik) |
| `RAG_ENGINE` | Tidak | Mesin pencari dokumen (bawaan `typescript-c3`) |
| `SEED_DEMO_DATA` | Tidak | Mengisi mesin, suku cadang, dan supplier contoh |

Frontend hanya memakai `VITE_API_URL` (bawaan `/api`). Jangan menaruh rahasia di variabel frontend.

## Pengujian

Hasil per 25 Desember 2026:

| Bagian | Perintah | Hasil |
| --- | --- | --- |
| Backend | `npm.cmd test` | 803 tes lulus, 1 dilewati |
| Frontend | `npm.cmd test` | 392 tes lulus |

Tes backend mencakup alur lengkap dengan layanan ML yang berjalan, jadi nyalakan layanan ML dulu. [CI](.github/workflows) menjalankan tes backend, frontend, dan ML serta membangun image Docker pada setiap perubahan di `main`. Gemini dan pengiriman Telegram juga sudah dicoba langsung di situs produksi.

## Batasan

- **Akurasi pada kondisi baru belum cukup untuk semua bagian.** Saat model diuji pada data yang urutan waktunya lebih baru, akurasi katup turun menjadi 34,78% dan akumulator 27,72%. Pada pembagian acak keduanya di atas 98%. Lihat [audit model](docs/ML_RELIABILITY.md).
- **Persentase keyakinan bukan persentase kerusakan.** Angka itu menunjukkan seberapa yakin model pada tebakannya.
- **Belum terhubung ke sistem pabrik.** Sensor lewat MQTT atau OPC-UA, ERP, dan pembayaran belum tersedia.
- **Pembelian dari supplier asli belum bisa dijalankan penuh.** Penawaran asli sudah dapat dicatat, tetapi baru bisa dipakai setelah ada mesin asli dengan suku cadang yang sudah diverifikasi.
- **Telegram di demo selalu simulasi.** Pengiriman ke supplier lewat email belum ada.

## Dokumentasi

- [Panduan pengguna](docs/USER_GUIDE.md)
- [Penjelasan teknis](docs/TECHNICAL.md)
- [Referensi API](docs/API.md)
- [Cara deploy](docs/DEPLOY.md)
- [Alur kerja tim](docs/TEAM_WORKFLOW.md)

## Sumber dan lisensi

- **Dataset:** Helwig, N., Pignanelli, E., & Schütze, A. (2015), *Condition monitoring of hydraulic systems*, UCI Machine Learning Repository, DOI [10.24432/C5CW21](https://doi.org/10.24432/C5CW21).
- **Model 3D:** mesin hidrolik dibuat sendiri dengan [skrip Blender](frontend/scripts/build_hydraulic_model.py), tanpa aset pihak ketiga. Bentuk bagian dalamnya adalah gambaran, bukan CAD.
- **Kode:** lisensi belum ditetapkan.
