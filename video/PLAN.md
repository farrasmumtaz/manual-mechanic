# Video pitch ManualMechanic

Permintaan pengguna: video MVP berbasis aplikasi production, Remotion + Three.js, naskah produk, narasi ElevenLabs, dan backsound. PPT/Canva tidak dilanjutkan.

Target awal 16:9, 1920×1080, 30 fps, sekitar 4 menit 20 detik sesuai naskah lomba. Rekaman aplikasi berasal dari production, dengan login di konteks terpisah yang tidak direkam. Pengambilan gambar hanya membaca halaman dan pertanyaan stok yang sudah diperiksa sebagai operasi baca. Tidak membuat kasus/WO, menyetujui tindakan, mengubah stok, atau menghubungkan akun production untuk kebutuhan video.

Alur video: pengantar → masalah koordinasi → solusi → batas otonomi → peta 3D → kasus/jejak → WO → akun dan tugas → inventaris → chat → evaluasi model → batasan → penutup. Transisi dan close-up memakai waktu frame yang deterministik. Intro/outro memakai aset model hidrolik proyek melalui Three.js; animasi pendukung tidak diklaim sebagai aksi yang terjadi di production.

Narasi mengikuti fitur yang telah diverifikasi. Data sensor demo bukan instalasi sensor fisik; layout 3D ilustratif; metrik model adalah benchmark satu test rig. Hasil pekerjaan menjadi riwayat retrieval, bukan pelatihan ulang model otomatis. Peran Owner/supervisor/teknisi dibatasi backend. Angka tes snapshot 10 November 2026 adalah 123 backend + 82 frontend.

Audio pengguna belum diberikan. Jangan memilih atau mengkloning identitas suara lain. Integrasi ElevenLabs harus berhenti sebelum permintaan API jika key/voice ID tidak tersedia. File suara dan key tidak masuk source control. Render awal diberi nama preview dan tidak diklaim memiliki suara pengguna. Backsound hanya dipakai setelah sumber dan lisensinya diperiksa; kredit disertakan.

Validasi: typecheck, pemeriksaan timeline, tes penanganan audio/config, render segmen pendek Three.js, render MP4, cek durasi/decode, serta inspeksi frame di tiap pergantian adegan. Bedakan preview visual dari video final bernarasi.
