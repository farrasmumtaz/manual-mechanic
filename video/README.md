# Video pitch ManualMechanic

Project Remotion terpisah dari aplikasi production. Visual memakai Three.js / React Three Fiber dan model GLB aplikasi. Rekaman suara asli pengguna menjadi narasi preview; ElevenLabs bersifat opsional dan tidak diperlukan untuk merender preview.

## Hasil lokal

- `output/manualmechanic-preview.mp4`: preview 1920×1080, 30 fps, sekitar 4 menit 2 detik. Memakai rekaman asli, musik, dan catatan revisi audio pada layar.
- `output/frames/`: frame pemeriksaan tiap adegan.
- `VOICE_REVIEW.md`: kalimat yang perlu direkam ulang dan batas penggunaan cuplikan.
- `src/story.mjs`: naskah revisi, urutan adegan, dan durasi versi narasi baru.

Preview belum menjadi versi pengumpulan: rekaman asli masih menyebut beberapa hal yang perlu dikoreksi. Jangan menghapus penanda revisi sebelum narasinya diperbaiki. Subtitle ASR mentah tidak dipasang karena masih salah mengenali istilah dan angka.

## Menjalankan — PowerShell

```powershell
Set-Location C:\GTNIC-\video
npm.cmd ci
npx.cmd remotion browser ensure
npm.cmd run check
npm.cmd run studio
npm.cmd run render
node scripts/verify-export.mjs
```

Node.js 22 atau lebih baru diperlukan untuk pembacaan `.env`. Dependencies video hanya di folder ini; tidak menambah bundle website.

Asset privat tidak disertakan Git. Checkout baru perlu menyalin GLB dari `../frontend/public/models/hydraulic-unit.glb` ke `public/models/hydraulic-unit.glb`, menyediakan rekaman production dan suara sendiri, lalu membuat manifest. Script `scripts/prepare-original.mjs` menyusun manifest dari rekaman lokal yang sudah diambil:

```powershell
node scripts/prepare-original.mjs "C:\path\rekaman-suara.mp4"
```

Script tersebut membutuhkan `public/clips/dashboard.webm`, `case.webm`, `orders.webm`, screenshot terkait di `public/captures/`, dan screenshot arsip `../backend/.test-cache/team-production-owner.png`. Jalankan dari folder `video`.

## Sumber cuplikan dan batas demonstrasi

Dashboard, kasus, dan work order berasal dari production pada 10 November 2026. Cuplikan pendek diputar sekali lalu frame terakhir ditahan sambil diberi gerak kamera editorial. Ini bukan rekaman interaksi terus-menerus sepanjang narasi. Snapshot dashboard yang diambil menunjukkan enam unit Normal.

Halaman Tim memakai screenshot production yang disimpan sebelumnya pada hari yang sama. Inventaris, chat, persetujuan, dan sensor bermasalah dijelaskan sebagai diagram alur; bukan bukti eksekusi baru. Tidak ada WO, stok, penugasan, atau role production yang diubah untuk pengambilan gambar.

`scripts/capture-production.mjs` tersedia sebagai alat pengambilan ulang oleh pengguna. Script memakai browser headless, login ke akun demo dari README, dan membuat sesi login sementara. Periksa izin dan data yang akan direkam sebelum menjalankannya. Jangan merekam kredensial atau mengunggah data privat.

## Narasi tanpa biaya layanan

Gunakan rekaman asli. Untuk versi final yang sudah dikoreksi, rekam ulang kalimat di `VOICE_REVIEW.md`; tidak perlu API key atau voice clone. Penggabungan potongan pengganti perlu menyesuaikan ulang timing.

Alternatif ElevenLabs disiapkan tetapi belum diuji dengan akun berbayar. Isi `ELEVENLABS_API_KEY` dan `ELEVENLABS_VOICE_ID` secara lokal di `.env` hanya bila ingin menggunakan layanan itu. Voice ID harus clone milik sendiri dengan verifikasi selesai. `npm.cmd run narrate` memakai kredit akun dan mengirim naskah revisi ke ElevenLabs. Tidak membeli paket atau membuat clone secara otomatis. Jangan kirim key melalui chat.

## Keamanan dan lisensi

`.env`, voice clone/alignment, audio asli, cuplikan akun, model, cache, dan video hasil render diabaikan Git. Simpan dan bagikan hasil secara terpisah setelah meninjau data yang tampak. Kredit musik harus dipertahankan; lihat [CREDITS.md](CREDITS.md).

Angka 205 tes adalah snapshot hasil pemeriksaan aplikasi sebelumnya (123 backend + 82 frontend); pemeriksaan project video sendiri berisi 5 tes dan TypeScript. Jangan menganggap kedua angka itu sama atau klaim tes aplikasi dijalankan ulang oleh render video.
