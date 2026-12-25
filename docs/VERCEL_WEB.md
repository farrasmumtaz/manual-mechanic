# Deployment web dan koneksi layanan ML

> Kondisi terbaru: 26 Desember 2026, setelah layanan ML pindah ke Singapore. Bagian "Kondisi saat ini" dan "Panduan operasional" adalah acuan aktif. "Catatan rilis lama" menggambarkan keadaan pada tanggalnya, termasuk domain lama. Untuk arsitektur lihat [dokumentasi teknis](TECHNICAL.md#deployment).

## Kondisi saat ini

| Bagian | Project Vercel | Alamat | Root | Region fungsi |
| --- | --- | --- | --- | --- |
| Frontend | `manualmechanic` | https://manualmechanic.vercel.app | `frontend` | Statis; `/api/*` diteruskan ke API |
| API | `manualmechanic-api` | https://manualmechanic-api.vercel.app/api | `backend` | `sin1` (Singapore) |
| ML | `manualmechanic-ml-sg` | https://manualmechanic-ml-sg.vercel.app | `ml` | `sin1` (Singapore) |

- Domain lama `manualmechanic-gtnic.vercel.app` dialihkan (307) ke `manualmechanic.vercel.app`.
- Frontend hanya memanggil `/api` pada origin yang sama, sehingga cookie tetap satu origin. Browser tidak pernah memanggil ML langsung; ML hanya dipanggil backend.
- Push ke `main` men-deploy ketiga project ke Production. Push ke branch lain membuat Preview.
- Semua project memakai paket Hobby tanpa add-on berbayar.

### Kepemilikan

| Layanan | Pemilik | Status |
| --- | --- | --- |
| Repo GitHub dan tiga project Vercel di atas | `farrasmumtaz` | Terverifikasi 26 Desember 2026 |
| Database PostgreSQL di Supabase | Belum dicatat | Pemilik akun perlu dikonfirmasi |
| API key Gemini dan bot Telegram | Belum dicatat | Dipasang `farrasmumtaz` di Vercel; pemilik akun penyedianya perlu dikonfirmasi |
| Layanan ML lama | Akun Vercel anggota tim lain | Tidak dipakai produksi; hanya cadangan rollback. Jangan diubah atau dihapus |

### Environment Production

Nilai secret hanya ada di Vercel, bertipe Sensitive. Jangan menulisnya di repo, log, atau chat.

| Project | Variabel |
| --- | --- |
| `manualmechanic-ml-sg` | `ML_API_KEY` |
| `manualmechanic-api`, secret | `DATABASE_URL`, `JWT_SECRET`, `ML_API_KEY`, `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` |
| `manualmechanic-api`, konfigurasi | `ML_URL`, `GEMINI_MODEL`, `FRONTEND_ORIGIN`, `AUTH_ENABLED`, `SESSION_COOKIE_SECURE`, serta flag simulator di bawah |
| `manualmechanic` | Tidak perlu apa pun. `API_UPSTREAM_URL` dan `API_UPSTREAM_BYPASS_SECRET` hanya untuk Preview |

- `ML_API_KEY` harus sama di project ML dan API. Tanpa key yang benar, semua endpoint ML kecuali `/health` menjawab 401.
- Frontend tidak membaca `ML_URL`, `DATABASE_URL`, `GEMINI_API_KEY`, atau `GEMINI_MODEL`. Jangan memasangnya di sana.
- Preview project ML tidak punya `ML_API_KEY`, jadi endpoint-nya tidak meminta key. Aksesnya ditutup login Vercel; jangan matikan perlindungan itu.
- Jangan mengimpor `backend/.env` ke project ML atau frontend.
- Setiap deployment menyimpan environment saat dibuat. Perubahan variabel baru berlaku setelah redeploy, dan deployment lama tetap membawa nilai lama.

### Layanan ML

- Model dibekukan (ML FREEZE). Fingerprint model diawali `a4e92f73ec09`.
- Ukuran paket melewati batas biasa, jadi Vercel memasang dependensi saat cold start. Panggilan pertama setelah lama menganggur terukur sekitar 4,3 detik di Preview; prediksi berikutnya sekitar 0,2 detik. Backend memberi batas 10 detik untuk `/predict`, 6 detik untuk endpoint lain, dan satu kali percobaan ulang.
- `/docs` dan `/openapi.json` terbuka untuk umum dan hanya berisi skema API.

### Mengganti URL atau key ML

1. Pasang key baru di `manualmechanic-ml-sg`, pastikan waktu "Updated" berubah, lalu redeploy ML. Prediksi dari backend gagal (401) sampai langkah 3 selesai.
2. Pasang key yang sama, dan `ML_URL` bila berubah, di `manualmechanic-api`. Jangan redeploy sebelum keduanya benar: key bisa terkirim ke alamat yang salah.
3. Redeploy API satu kali, lalu periksa hasilnya.
4. Hapus salinan key di luar Vercel.

### Pemeriksaan setelah deploy

1. `/api/health` lewat domain frontend menjawab 200.
2. `/meta` pada layanan ML tanpa key menjawab 401.
3. Setelah masuk, **Status layanan** menampilkan "ML sensor: Terhubung".
4. Di **Coba demo**, periksa Pump-03, buka masalah barunya, lalu klik **Lihat alasan model**. Tiga sensor teratas harus tampil. Keluar dari demo setelah selesai; data sesinya ikut terhapus.

Kasus yang dibuat sebelum fitur SHAP tidak menyimpan sidik model dan skor, jadi penjelasannya memang tidak tersedia. Itu bukan kegagalan ML.

### Rollback

- **Kode API atau frontend bermasalah:** di Vercel, buka Deployments pada project itu lalu pilih rollback ke deployment Production sebelumnya. Environment ikut kembali ke saat deployment itu dibuat.
- **Layanan ML Singapore bermasalah karena rilis baru:** rollback project `manualmechanic-ml-sg` ke deployment sebelumnya yang memakai key yang sama. Deployment sebelum `dpl_AKZ4gF9PGSsK5ZnB4uLjaKBkcxvG` memakai key lain, jadi jangan dipakai.
- **Kembali ke layanan ML lama:** rollback `manualmechanic-api` ke `dpl_71zoKpxLvjV94ELBZkLhZPWAjkLn`. Deployment itu memakai URL lama tanpa key baru, sehingga URL dan key kembali sekaligus. Cara ini hanya berhasil selama layanan lama masih hidup.
- Setelah rollback, push baru ke `main` tidak otomatis mengganti Production sampai rollback dibatalkan atau sebuah deployment dipromosikan. Betulkan environment dulu, karena deploy berikutnya memakai nilai terbaru di project.
- Rollback tidak mengembalikan perubahan skema atau isi database.

# Catatan rilis lama

## Pemulihan koneksi database — 9 November 2026

Gangguan 500/503 pada sesi, overview, inbox, dan layanan dikonfirmasi berasal dari Supabase session pool yang penuh: diagnostik `P2039`, SQLSTATE `XX000`, kategori `session_pool_full`. Runtime Vercel sebelumnya memakai mode session dengan pool maksimum dua per instance. Source `46cd7a5` mengalihkan shared pooler Supabase dari port 5432 ke transaction mode 6543 hanya saat `VERCEL=1`, tanpa mengambil atau mengganti kredensial; koneksi lokal/direct tidak berubah.

Backend production: `dpl_JD37MeEDg9D4uJ4hmZvNmd1LbPkw`, READY pada `manualmechanic-api.vercel.app`. Log runtime setelah deploy mengonfirmasi `mode=transaction`. Seluruh 101 tes backend (17 suite) dan build Vercel lulus; integrasi tes memakai ML yang sudah dideploy.

Verifikasi live: login supervisor dan teknisi, dashboard `/`, buka profil, dan logout berhasil tanpa exception JavaScript. Filter arsip kasus juga sudah diverifikasi: `C-0058` tetap tersimpan dan dapat dibaca melalui ID, tetapi tidak muncul pada pencarian maupun kedua endpoint daftar; 31 kasus operasional tampil saat pemeriksaan. Ini smoke test, bukan uji beban atau jaminan ketersediaan jangka panjang. Frontend tidak diubah pada pemulihan ini.

## Redeploy perbaikan agent — 8 November 2026

### Rilis terbaru: kebijakan sesi 30 menit / 8 jam

Source backend dan frontend: `5782bdc`, sudah berada pada `farras` serta `main`. Rilis ini tidak memerlukan migrasi atau perubahan environment. Sesi versi lama yang memakai deadline tujuh hari harus login ulang.

| Project | Deployment terbaru | Hasil |
| --- | --- | --- |
| API | `dpl_5iY6EDADPpHAWFn98W4y4CFQscKY` | READY, alias `manualmechanic-api.vercel.app` |
| Frontend | `dpl_EnaNm31XgskEJ1pqib7VhbHeMWeS` | READY, alias `manualmechanic-gtnic.vercel.app` |

Verifikasi HTTP production dengan akun demo supervisor dan teknisi: login berhasil; cookie access/refresh memakai Secure/HttpOnly tanpa Max-Age/Expires; `/auth/session` mengembalikan idle 30 menit serta batas absolut delapan jam dari login; dua pembacaan sesi dan rotasi refresh mempertahankan deadline; `/auth/activity` memperpanjang idle tanpa mengubah batas absolut. Seluruh sesi uji diakhiri dengan logout. Kasus, WO, stok, dan akun tidak diubah.

Browser production juga berhasil login sebagai supervisor lalu teknisi, masing-masing kembali ke dashboard `/`, membuka Profil, dan logout tanpa exception JavaScript. Waktu login hingga dashboard pada satu run sekitar 5,4 dan 5,2 detik; ini bukan benchmark cold start. Pemeriksaan kedaluwarsa yang menunggu 30 menit/delapan jam penuh dan perilaku pemulihan sesi setelah browser ditutup tidak dilakukan di production. Penolakan sesi idle/absolut dan batasan antar-tab sudah diuji pada database tes serta fixture browser lokal. Validasi source: 93 tes backend dan 75 frontend, build Node/Vercel/frontend lulus.

### Rilis sebelumnya: supervisor, chat, dan sesi

Branch `farras` berhasil digabung ke `main` melalui `fed2402`. Source backend production adalah commit tersebut; frontend final memakai `974575c`, termasuk perbaikan sinkronisasi sesi `49e0be2` dan pengaman login saat cleanup logout masih berjalan. Kedua branch kemudian diselaraskan. Rilis memakai checkout terpisah agar edit chat lokal dan penghapusan model lokal tidak ikut terpublikasi.

| Project | Deployment terbaru | Hasil |
| --- | --- | --- |
| API | `dpl_4UjZ8od2VoJnTB9vCM45a4bM9W3r` | READY, alias `manualmechanic-api.vercel.app` |
| Frontend | `dpl_HckCTmok52j5dJEv5iicAbcn6Q8u` | READY, alias `manualmechanic-gtnic.vercel.app` |

Verifikasi HTTP production melalui domain frontend berhasil: `/`, `/tasks`, `/assistant`, `/profile`, health, model GLB, login/logout kedua peran, sesi, layanan database, overview enam unit dengan ML `uci_real`, antrean supervisor, dan penolakan akses endpoint penugasan bagi teknisi. Simulator dan agent otomatis tetap nonaktif. Satu pertanyaan stok dalam Mode LLM menjawab langsung dari inventaris sekitar 2,48 detik, membawa `action_summary`, tanpa fallback LLM, tanpa perubahan kasus atau penambahan WO. Pengujian ini tidak memberi persetujuan atau mengganti penugasan pekerjaan production.

Uji browser production final benar-benar login sebagai supervisor, membuka Profil dan logout, lalu login sebagai teknisi: keduanya kembali ke `/` dengan dashboard tampil; kedua sesi diakhiri dan tidak ada exception JavaScript. Waktu login sampai dashboard tampil dalam satu run sekitar 10,9 dan 5,9 detik. Ini mencakup pembacaan data dan pemuatan/render UI; bukan benchmark cold start atau jaminan latensi. Pada percobaan awal sebelum fix sesi, terdapat request dibatalkan serta respons 500/503; log runtime mencatat kode database `P2039` yang disanitasi. Penyebab internal kode tersebut belum dipastikan dan kestabilan database tetap perlu dipantau. Smoke final yang berhasil bukan uji beban.

Bug tambahan yang ditemukan saat smoke: publisher BroadcastChannel memakai objek channel berbeda sehingga tab yang sama menerima pemberitahuannya sendiri dan menghapus cache saat login. Pesan sekarang membawa penanda sumber tab, dan penerima mengabaikan sumbernya sendiri. Perubahan dari tab lain tetap diterima. Tombol Masuk juga menunggu cleanup logout selesai. Validasi frontend akhir: 69 tes lulus, build lokal/cloud lulus. Backend terakhir: 88 tes serta build Node/Vercel lulus.

### Rilis sebelumnya

Source aplikasi yang dideploy: `7b11c9b` pada checkout `farras`, melalui Vercel CLI.

| Project | Deployment | Hasil |
| --- | --- | --- |
| API | `dpl_G6Xapiw833wEQynYoiUoW3niXNTB` | READY, alias `manualmechanic-api.vercel.app` |
| Frontend | `dpl_FaNvLzhuG9jXBWRVVD1FXMpyKQ3T` | READY, alias `manualmechanic-gtnic.vercel.app` |

Pemeriksaan melalui domain frontend mengonfirmasi health 200, login 201 dan sesi 200 untuk supervisor/teknisi, overview enam unit dengan ML `uci_real` tersedia, serta simulator/agent otomatis tetap nonaktif. Route `/assistant`, aset JavaScript yang dirujuk HTML production, dan `/models/hydraulic-unit.glb` merespons 200. Bundle production memuat pembatasan tiga pratinjau foto; hash bundle cloud dapat berbeda dari build lokal.

Chat live pada kasus existing `C-0052` diuji berurutan dengan “kenapa gitu?” dan “Stok seal kit pompa”. Keduanya merespons 201 tanpa fallback LLM; jawaban alasan berbeda dari ringkasan lama dan jawaban stok membaca inventaris. Snapshot kasus tetap sama serta tidak ada WO baru untuk kasus itu. Sesi uji logout setelah selesai. Persetujuan dan unggahan foto belum diuji ulang pada production ini; verifikasi HTTP/asset tidak menggantikan pemeriksaan visual browser.

Environment production API berisi `DATABASE_URL`, `JWT_SECRET`, `AUTH_ENABLED=true`,
`SESSION_COOKIE_SECURE=true`, dan `FRONTEND_ORIGIN=https://manualmechanic-gtnic.vercel.app`.
Secret dikelola di Vercel dan tidak disimpan dalam repo atau bundle frontend.

Simulator, agent otomatis, skenario, dan seeding dinonaktifkan lewat konfigurasi
deployment. Backend mengakses layanan ML melalui `ML_URL`;
redeploy web tidak melakukan training.
Pada pemeriksaan 8 November 2026, metadata ML production melaporkan `uci_real`,
training `2026-11-07 02:07:53`, serta 2.205 siklus dan 552 siklus uji.
Overview melaporkan Gemini tersedia dengan model `gemini-3.1-flash-lite`.
Data operasional berasal dari database; simulator dan agent otomatis tetap nonaktif.
Nilai model yang dipakai ditentukan environment deployment, sehingga contoh default
di `.env.example` dapat berbeda.

`GEMINI_API_KEY` dan `GEMINI_MODEL` dipasang pada environment **Production** project
`manualmechanic-api`. File `.env` lokal diabaikan saat upload. Mengubah `ML_URL`
memperbarui layanan sensor ML, sedangkan koneksi Gemini diatur terpisah.

Pertahankan pula pengaturan project Production berikut, sesuai `backend/vercel.json`:

```text
SIM_ENABLED=false
AUTO_AGENT=true
DEMO_SCENARIO=false
SCENARIO_CONTROLS_ENABLED=false
SEED_DEMO_DATA=false
DB_POOL_MAX=2
```

Pada pemulihan 7 November 2026, runtime hasil redeploy sempat menjalankan simulator
dan mengalami timeout database. Flag di atas kemudian dipasang pada environment
project, diikuti deployment dari source terbaru. Setelah setiap redeploy, pastikan
overview melaporkan `auto: true`, log tidak menunjukkan simulator bertimer berjalan, dan periksa log jika muncul 503.
Limiter memakai database; respons 503 dapat terjadi sebelum request mencapai Gemini.

# Panduan operasional

## Update dari PowerShell

Repo GitHub sudah terhubung ke Vercel: push ke `main` memicu deployment Production, dan push ke branch lain memicu Preview. Langkah CLI di bawah hanya diperlukan untuk deploy manual.
Jalankan dari root repo setelah commit perubahan:

```powershell
Set-Location backend
npm.cmd ci
npm.cmd run build:vercel
npx.cmd --yes vercel@64.5.0 deploy --prod --yes
Set-Location ../frontend
npm.cmd ci
npm.cmd run build
npx.cmd --yes vercel@64.5.0 deploy --prod --yes
```

Build backend menghasilkan `api/index.mjs` sebelum upload. Bundle ini memakai ESM
untuk NestJS 12, menyertakan metadata decorator, dan memakai aset/certificate yang
dibutuhkan pada runtime. Bundle hasil build, `.env*`, dan metadata `.vercel` tidak
di-commit. `.vercelignore` mengecualikan semua file secret lokal dari upload.

Untuk checkout baru, lakukan `vercel login` lalu `vercel link --project
manualmechanic-api` dari backend dan `vercel link --project manualmechanic`
dari frontend. Jangan mengaktifkan paket Pro atau add-on berbayar untuk deployment ini.

Jalankan **Status layanan → Uji Gemini** melalui akun yang login untuk menguji
koneksi dari backend. Uji satu pesan teks dan satu gambar kecil setelah perubahan
chat. Lampiran JPG/PNG/WebP dibatasi 2 MiB, dengan batas JSON chat 3 MiB.

## Verifikasi

```powershell
Set-Location backend
npm.cmd run build
$env:VERIFY_API_BASE='https://manualmechanic.vercel.app/api'
$env:VERIFY_ORIGIN='https://manualmechanic.vercel.app'
node dist/scripts/verify-web.js
```

Smoke test membuat akun dan data uji sementara, menguji login/cookie serta izin
operasional, lalu menghapus fixture dalam `finally`. Akun pengguna asli dipertahankan.
Perubahan skema tetap harus melalui Prisma Migrate, bukan startup Function.

## Gangguan koneksi database pada startup

Jika semua route termasuk `/api/health` gagal, periksa log runtime project API
di Vercel. Error shared pooler `tenant/user ... not found` berarti host/username
tidak dapat dipetakan ke project; cek status project dan salin ulang connection
string dari dialog Connect Supabase. Jangan menebak indeks host pooler atau
mereset password sebelum memastikan penyebabnya.

Jika status project Paused, pemilik project perlu menjalankan Restore/Resume
dan menunggu status Active. Jika connection string berubah, perbarui
`DATABASE_URL` production Vercel secara privat lalu redeploy API.
Tidak perlu mengubah schema, menghapus data, atau menjalankan seeding.

Adapter serverless menutup aplikasi yang gagal startup dan mengembalikan HTTP
503, `Retry-After`, serta ID permintaan tanpa detail database. Aplikasi akan
mencoba inisialisasi kembali pada request berikutnya setelah koneksi pulih.
