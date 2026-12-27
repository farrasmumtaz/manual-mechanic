# Membership

Sumber aturan: BUS-04 dan README pricing dari Rafi, 26 Desember 2026.

## Yang sudah ada

- `backend/src/membership/`: daftar paket, aturan paket, dan `GET /api/membership` (owner dan supervisor, ditutup untuk sesi demo).
- Halaman **Paket** (`/membership`) di frontend.
- Pilihan paket hanya Pro, Max, dan Enterprise. Free tidak dijual karena akun baru langsung memakainya.
- Tombol Enterprise membuka aplikasi email pengguna dengan alamat tujuan, subjek "Subscription Enterprise", dan isi berupa form yang tinggal dilengkapi (perusahaan, kontak, kebutuhan) dalam bahasa yang dipilih pengguna. Alamat dan isi form ada di `frontend/src/quoteEmail.ts`. Tautan email hanya bisa memuat teks biasa dan harus di bawah 2.000 karakter supaya tidak terpotong di Outlook.
- Form langganan (`/membership/pro`, `/membership/max`). Isinya belum dikirim atau disimpan. Saat gateway dipasang, kolom kartu harus diganti milik gateway supaya nomor kartu dan CVV tidak melewati server kita.
- Paket diatur lewat env `MEMBERSHIP_PLAN`, `MEMBERSHIP_STARTED_ON`, dan `MEMBERSHIP_MACHINES`. Kosong berarti mati.
- `allows()` di `membership.policy.ts` menjawab apakah satu tindakan masih muat di paket. Laporan dan inspeksi bahaya, persetujuan, penyelesaian pekerjaan dan PO, serta pemantauan sensor selalu diizinkan.

Belum ada yang dibatasi. `allows()` belum dipanggil oleh alur mana pun, dan pemakaian AI belum dihitung.

## Perlu disetujui Farras sebelum dikerjakan

| Area | Usulan |
| --- | --- |
| Prisma dan migrasi | Satu env berlaku untuk satu server, sedangkan database belum punya tabel organisasi. Untuk satu server per pelanggan, env cukup. Untuk banyak pelanggan di satu server, perlu tabel organisasi dan penanda pemilik di data yang ada. |
| Chat dan AI | Tambah satu hitungan setelah jawaban LLM berhasil. Saat kuota habis, lewati LLM dan pakai jalur aturan yang sudah ada. Pemeriksaan tanda bahaya tetap jalan lebih dulu. Hitungan bisa memakai tabel `counters` yang ada, tanpa migrasi. |
| Work order | Batas 10 per bulan di Free dasar hanya untuk perintah kerja baru yang biasa. Tiket inspeksi dan bahaya tidak ikut dihitung. |
| Pengadaan | Free dasar hanya menutup pembuatan PO baru. PO yang sudah berjalan tetap bisa diselesaikan. |

## Belum diputuskan

- Arti "1 sesi AI". Rafi mengusulkan satu percakapan sampai 33.000 token, lalu tambah satu sesi tiap kelipatannya.
- Tanggal reset kuota paket berbayar: tanggal 1 atau tanggal tagihan.
- Masa tenggang gagal bayar, langganan berakhir, dan pembatalan (BUS-04 bagian 2.2).
