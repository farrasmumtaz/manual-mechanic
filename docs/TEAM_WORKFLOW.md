# Workflow tim dan lingkungan Docker

## Alur Git

1. Update main dengan `git switch main` lalu `git pull --ff-only origin main`.
2. Buat branch tugas, misalnya `git switch -c feat/procurement-guidance` atau `fix/session-expiry`. Branch farras tetap didukung CI untuk transisi.
3. Ubah satu tujuan per PR. Jalankan test dan build pada service terkait. Gunakan `npm ci` agar versi mengikuti package-lock.json.
4. Push branch dengan `git push -u origin HEAD`, buat PR ke main, dan minta satu rekan review.
5. Merge squash setelah pemeriksaan CI hijau. Hapus branch tugas sesudah merge.
6. Periksa deployment Vercel dan uji login, dashboard 3D, serta halaman fitur yang berubah.

## GitHub Actions

`CI` berjalan pada PR ke main, push main/farras, dan manual. Ada empat pemeriksaan: frontend test/build, backend test/build, ML tests, dan build image Docker. Tes backend memakai PGlite terisolasi. CI tidak memerlukan akses database production atau API LLM. Node 22 dipakai CI, .nvmrc, dan image Node. Python 3.12 dipakai CI serta ML Docker. npm ci mengikuti lockfile; paket ML runtime dan alat tes memakai versi eksplisit.

Tag image dan versi mayor Node/Python masih menerima pembaruan patch. Untuk reproduksi byte-identik, tim perlu memperbarui dan mengunci digest image lewat proses terpisah.

## Aktifkan proteksi main

Maintainer membuka GitHub Settings → Rules → Rulesets, membuat aturan untuk main, lalu mengaktifkan PR wajib, satu approval, penyelesaian percakapan, serta required status checks. Setelah CI pertama berjalan, pilih seluruh check dari workflow CI. Larang force push dan penghapusan main. Pengaturan remote ini belum diterapkan oleh file repository.

## Aktifkan CD Vercel

Deployment production sudah terhubung ke Git Vercel. Untuk menggunakan gerbang CI dari workflow baru:

1. Di masing-masing proyek Vercel frontend dan backend, buat Deploy Hook untuk branch main melalui Settings → Git.
2. Buat GitHub Environment `production`. Simpan URL hook sebagai secret `VERCEL_FRONTEND_DEPLOY_HOOK` dan `VERCEL_BACKEND_DEPLOY_HOOK`. Jangan commit URL tersebut.
3. Setelah secrets tersedia, matikan automatic Git deployments Vercel untuk kedua proyek agar jalur otomatis lama tidak menerbitkan commit sebelum CI selesai. Pertahankan branch production main.
4. Workflow `Deploy Vercel` dipicu hanya setelah CI push main sukses. Jika secret belum terisi, workflow gagal dengan petunjuk konfigurasi. Hook memulai build main terbaru di Vercel. Proteksi main wajib aktif agar setiap perubahan di branch tersebut sudah lulus CI melalui PR.
5. Workflow mengonfirmasi penerimaan request hook. Status Ready dan health aplikasi tetap diperiksa di Vercel. Hook tidak menunggu build selesai dan tidak menjalankan migration database production.

ML tetap dikelola lewat proses deployment layanan ML yang ada. Untuk rollback, gunakan deployment sehat sebelumnya di Vercel. Migration database harus ditinjau dan diterapkan sebagai langkah rilis tersendiri karena rollback aplikasi tidak membatalkan migration.

## Docker lokal

Prasyarat Docker Desktop dengan Linux containers dan Compose v2.

```powershell
Copy-Item .env.docker.example .env.docker
# Ganti JWT_SECRET dengan nilai acak privat sebelum menjalankan.
docker compose --env-file .env.docker config --quiet
docker compose --env-file .env.docker up --build -d
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker logs -f backend ml
```

Buka http://localhost:8080. API di http://localhost:8000/api/health dan ML di http://localhost:8100/health. Coba Demo menggunakan sesi terisolasi. Untuk akun biasa, gunakan mekanisme bootstrap akun aplikasi dan simpan hash kredensial hanya dalam env privat.

Compose selalu memakai database container lokal. Data berada di volume pgdata. Backend menerapkan migration lokal ketika container dimulai. Profil simulator disalin oleh ML ke volume bersama. Jika validasi artefak model gagal, latih/ekspor model memakai versi pada ml/requirements.txt, lalu build ulang. Build image tidak mengunduh dataset atau melatih model secara otomatis.

```powershell
docker compose --env-file .env.docker down
```

Perintah ini mempertahankan volume. Jangan gunakan `down -v` jika data lokal masih diperlukan. Image frontend adalah build production sehingga perubahan source membutuhkan build ulang.

## Pemeriksaan tanpa Docker

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run build
npm.cmd --prefix backend ci
npm.cmd --prefix backend test
npm.cmd --prefix backend run build
python -m pip install -r ml/requirements-dev.txt
python -m pytest ml/tests -q
```

Gunakan Python 3.12 di virtual environment tersendiri dan Node 22. Hasil GitHub Actions serta image Docker harus diverifikasi setelah push. Konfigurasi repo saja tidak membuktikan layanan Docker berhasil start atau deployment production sehat.
