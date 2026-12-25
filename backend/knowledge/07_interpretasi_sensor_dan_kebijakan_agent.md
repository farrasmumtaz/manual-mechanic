# Interpretasi Sensor dan Kebijakan Agent

Dokumen internal tentang cara agent membaca data dan mengambil keputusan.

## 7.1 Sensor dan satuan
Dataset acuan memuat 17 sensor per siklus 60 detik: PS1 sampai PS6 tekanan (bar), EPS1 daya motor (W), FS1 dan FS2 debit (L/menit), TS1 sampai TS4 suhu (derajat C), VS1 getaran (mm/s), serta CE, CP, SE sebagai nilai turunan efisiensi pendingin, daya pendingin, dan faktor efisiensi. Agent memakai rata-rata dan simpangan baku tiap sensor pada satu siklus.

## 7.2 Kebijakan keputusan
Keyakinan model bukan bukti kerusakan dan tidak pernah cukup untuk menjalankan perbaikan. Agent boleh membaca data, mengecek stok, dan menyusun rekomendasi sendiri. Work order perbaikan, jadwal teknisi, dan permintaan pembelian menunggu persetujuan supervisor. Keyakinan 50 sampai 79 persen atau bukti yang bertentangan: agent bertanya balik ke teknisi. Keyakinan di bawah 50 persen, tanda bahaya, atau keluhan yang tetap belum terjawab: eskalasi ke teknisi senior. Pembacaan di luar rentang data latih selalu perlu ditinjau manusia.

## 7.3 Risiko
Risiko ditentukan dari tingkat kerusakan komponen. Tingkat paling parah (mendekati gagal total atau kebocoran berat) adalah risiko tinggi. Tingkat menengah adalah risiko sedang. Tingkat awal adalah risiko rendah.

## 7.4 Sensor mencurigakan
Bila satu sensor mengirim nol atau tidak ada data sementara sensor lain normal, agent tidak menyimpulkan kerusakan mesin. Agent membuat tiket pemeriksaan sensor.
