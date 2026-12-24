# Akun dan penugasan tim

Owner mendapat seluruh akses supervisor serta dapat membuat dan menonaktifkan supervisor. Supervisor hanya dapat membuat akun teknisi. Teknisi tidak dapat membuat akun lain atau mengubah perannya melalui Profil. Agent tidak memiliki tool pengelolaan akun.

## Membuat akun

1. Login sebagai Owner atau supervisor dan buka **Tim** di navbar.
2. Isi nama, username, kata sandi awal minimal 12 karakter. Untuk teknisi, pilih keahlian dan tingkat junior/senior.
3. Klik **Buat akun teknisi**. Owner juga dapat memilih **Supervisor** pada peran akun baru.
4. Bagikan kredensial secara pribadi. Pemilik akun dapat mengganti kata sandinya melalui Profil.

Kata sandi tidak ditampilkan kembali setelah akun dibuat. Username yang sudah dipakai ditolak; akun dan profil teknisi dibuat dalam satu transaksi.

## Akun teknisi lama

Profil demo seperti Andi/Budi/Citra terpisah dari akun login. Pada **Tim → Hubungkan akun yang sudah ada**, pilih profil dan akun teknisi aktif yang benar. Penautan membawa riwayat penugasan profil tersebut ke akun itu. Satu akun hanya dapat terhubung ke satu profil. Owner/supervisor tidak dapat ditautkan sebagai teknisi.

Profil lama tetap dipertahankan untuk riwayat. Pada mode autentikasi, profil tanpa akun aktif tidak menerima penugasan baru. Tidak ada pemetaan nama yang ditebak otomatis.

## Menguji penugasan

1. Owner/supervisor membuka WO aktif lalu **Tugaskan teknisi**.
2. Pilih teknisi dengan akun aktif, keahlian sesuai, tingkat sesuai, dan tersedia.
3. Logout lalu login sebagai teknisi tersebut. Buka **Tugas saya**; daftar berasal dari penugasan akun yang login.
4. Isi hasil pemeriksaan dan selesaikan WO. Teknisi lain tidak dapat menyelesaikannya melalui UI maupun permintaan API langsung.
5. Jika WO mencantumkan part, penyelesaian mengurangi satu unit stok dan menyimpan riwayat mutasi. Stok kosong menolak penutupan.

## Owner pertama

Operator instalasi menjalankan migrasi terlebih dahulu, kemudian dari folder backend:

```powershell
npm.cmd run db:migrate
npm.cmd run owner:setup -- <username-supervisor>
```

Jalankan pada database yang telah diverifikasi sebagai target instalasi. Setup pertama hanya berlaku jika belum ada Owner dan target adalah supervisor aktif. Sesi lama target dicabut sehingga perlu login ulang. Tidak ada endpoint publik untuk membuat Owner. Owner terakhir tidak dapat dihapus, dan endpoint penonaktifan supervisor tidak menerima akun Owner.

Pembuatan akun, penautan profil, penonaktifan supervisor, dan setup Owner tercatat di audit. Penonaktifan supervisor mencabut seluruh sesi akun target. Migrasi tidak menghapus akun, profil teknisi, maupun WO lama.

## Akun untuk juri

- Pilihan utama: **Coba Demo**. Tidak perlu akun, dapat berganti peran, dan perubahan hanya tersimpan di sandbox sesi.
- Bila login diperlukan: Owner atau supervisor membuat akun baru berperan **Teknisi** di **Kelola tim**, lalu mengirim kata sandinya secara pribadi. Teknisi tidak dapat menyetujui kasus atau PO, mengubah inventaris secara langsung, maupun mengelola akun.
- Akun Teknisi tetap mengubah data operasional (misalnya chat, verifikasi, dan draf PO) serta dapat mengganti kata sandinya sendiri. Belum ada peran hanya-baca.
- Jangan memberikan akun Owner atau Supervisor kepada juri.

## Mengganti kata sandi yang bocor

Menghapus kata sandi dari file tidak cukup karena nilainya tetap ada di riwayat git. Ganti kata sandi di setiap deployment yang memakainya.

1. Login sebagai akun tersebut, buka **Profil → Ubah kata sandi**, lalu isi kata sandi baru yang unik, minimal 12 karakter. Semua sesi akun itu langsung dicabut.
2. Ulangi untuk setiap akun yang kata sandinya bocor. Tidak ada fitur reset oleh Owner, jadi pemilik akun harus login sendiri.
3. Sebagai Owner, buka **Kelola tim** dan nonaktifkan supervisor yang tidak dikenal. Periksa juga akun teknisi yang tidak dikenal.

Mengubah `AUTH_*_PASSWORD_HASH` di environment tidak mengganti kata sandi akun yang sudah ada; nilai itu hanya dipakai saat tabel `app_users` kosong.

Jika tidak bisa login lagi, buat hash dengan `scripts/hash-password.ps1`, lalu jalankan di SQL editor database deployment:

```sql
BEGIN;
UPDATE app_users SET "passwordHash" = '<hash-baru>' WHERE username = '<username>';
UPDATE refresh_sessions SET "revokedAt" = now()
WHERE "userId" = (SELECT id FROM app_users WHERE username = '<username>') AND "revokedAt" IS NULL;
COMMIT;
```
