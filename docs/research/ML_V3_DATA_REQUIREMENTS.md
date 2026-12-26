# Kebutuhan data untuk ML V3

26 Desember 2026. Untuk tim IoT, backend, dan maintenance yang akan mengumpulkan data baru.

Dokumen ini menerjemahkan temuan V2.1–V2.5 menjadi kebutuhan data. Rangkuman penelitiannya ada di [laporan akhir V2](ML_RELIABILITY_V2_FINAL.md). Tidak ada bagian yang sudah diimplementasikan.

**Ini bukan spesifikasi hardware final.** Seluruh bukti berasal dari satu rig laboratorium dengan siklus beban yang selalu sama. Angka untuk mesin pabrik harus diuji dulu di mesin itu.

## Cara membaca label

| Label | Arti |
| --- | --- |
| **TERBUKTI** | Diukur langsung pada dataset UCI dan bisa diulang. Berlaku untuk rig itu |
| **LITERATUR** | Dinyatakan makalah pembuat rig, tidak diukur ulang di sini |
| **REKOMENDASI** | Pertimbangan engineering. Masih perlu diuji |

## 1. Yang paling penting

Bila hanya sebagian yang bisa dikerjakan, dahulukan urutan ini:

1. Rekam **waktu perintah valve dari PLC** dengan jam yang sama dengan sensor.
2. Simpan **sinyal mentah** di sekitar perpindahan valve dan perubahan beban, bukan hanya rata-rata.
3. Kumpulkan **siklus sehat dari banyak sesi**, dengan identitas mesin dan sesi.
4. Catat **hasil inspeksi teknisi** untuk tiap kasus, lalu minta supervisor memverifikasi.
5. Kunci **satu mesin atau lokasi sebagai holdout** sejak awal.

## 2. Sensor per komponen

| Komponen | Sinyal yang diperlukan | Dasar | Tambahan yang disarankan |
| --- | --- | --- | --- |
| Valve | Tekanan tepat sesudah valve (setara PS2), tekanan sebelum valve (PS1), debit kerja (FS1), dan waktu perintah | **TERBUKTI**: tanpa PS2 kandidat E gagal; satu sensor saja tidak cukup; PS3 tidak diperlukan | **REKOMENDASI**: sinyal posisi spool atau arus solenoid |
| Pump | Debit kerja (FS1), daya motor (EPS1) bersama tekanan untuk efisiensi, dan suhu minyak | **TERBUKTI**: model bertumpu pada FS1 dan SE. Suhu minyak: **REKOMENDASI**, karena skor memburuk pada cooler yang belum dilihat | **REKOMENDASI**: debit bocoran dari saluran pembuangan pompa |
| Accumulator | Tekanan di sisi accumulator (PS1) selama pengisian, suhu minyak, dan debit | **TERBUKTI**: laju kenaikan PS1 mengikuti tekanan accumulator tetapi bergeser menurut kondisi cooler | **REKOMENDASI**: tekanan pre-charge gas yang diukur langsung saat inspeksi |
| Cooler | Suhu masuk dan keluar cooler (TS3, TS4), debit sirkuit pendingin (FS2) | **TERBUKTI**: suhu dan turunannya mendominasi model cooler | **REKOMENDASI**: suhu ruangan dan status kipas |
| Deteksi anomali | Semua sinyal di atas dari mesin yang sama saat sehat | **TERBUKTI**: 21 siklus sehat tidak cukup untuk menilai alarm palsu | Lihat bagian 9 |

Letak sensor harus dicatat pada skema pipa mesin. Nama yang sama, misalnya PS2, tidak menjamin letak yang sama di mesin lain.

## 3. Sampling rate

| Sinyal | Bukti | Usulan awal untuk diuji |
| --- | --- | --- |
| Tekanan di sekitar valve | **TERBUKTI**: empat tingkat valve masih terpisah pada 10 Hz, tidak pada 5 Hz. Model 100 Hz masih lulus dengan masukan 20 Hz dan gagal pada 10 Hz; bila dilatih ulang, 10 Hz lulus | Pertahankan 100 Hz sampai ada bukti dari mesin nyata |
| Tekanan pengisian accumulator | **LITERATUR**: laju sampel lebih rendah menurunkan akurasi valve dan accumulator, terutama tanpa filter anti-aliasing (Schneider dkk. 2018, hal. 2–3) | 100 Hz, dengan filter anti-aliasing |
| Debit | Dataset hanya punya 10 Hz | 10 Hz atau lebih |
| Pump dan cooler | **LITERATUR**: gejalanya statis dan tidak terpengaruh laju sampel (sumber sama) | Laju rendah kemungkinan cukup |
| Suhu | Dataset hanya punya 1 Hz | 1 Hz |

Angka 10 Hz hanya berlaku bila jamnya tepat. Jangan menurunkan sampling dan mutu jam bersamaan.

## 4. Timestamp dan sinkronisasi

**Yang terbukti**

- Jarak waktu respons antara valve sehat dan valve 90 hanya sekitar 0,07 detik.
- Pada jam tetap, celah antara valve sehat paling lambat dan valve 90 paling cepat adalah 57 ms. Terhadap acuan perubahan beban, celahnya tinggal 25 ms.
- Fitur dengan jam tetap (E) gagal ketika semua sinyal terbaca 10 ms lebih awal.
- Dengan acuan perubahan beban (C), pergeseran bersama sampai ±100 ms tidak menjadi masalah. Selisih satu sensor ±10 ms masih lulus, dan mulai gagal pada 20 ms.

**Kebutuhan**

| Hal | Nilai | Label |
| --- | --- | --- |
| Selisih jam antar-sensor cepat | Tidak lebih dari 10 ms | **TERBUKTI** sebagai batas yang masih lulus di rig ini. Bukan jaminan untuk mesin lain |
| Resolusi timestamp | Lebih halus dari satu sampel. Usulan awal 1 ms | **REKOMENDASI** |
| Sumber jam | Satu jam bersama untuk PLC dan semua sensor cepat | **REKOMENDASI**. Cara menyinkronkannya dipilih setelah perangkat diketahui |
| Bukti mutu jam | Simpan perkiraan selisih jam dan waktu sinkron terakhir di setiap rekaman | **REKOMENDASI** |
| Waktu kirim dan waktu ukur | Dua kolom terpisah. Waktu data diterima server tidak boleh dipakai sebagai waktu ukur | **REKOMENDASI** |

Definisi fitur waktu juga harus tahan pembulatan. Di V2.4 dan V2.5, sampel yang tepat di batas ambang bisa bergeser satu langkah (10 ms) hanya karena urutan hitungan.

## 5. Perintah valve dan kondisi beban

**Mengapa wajib. TERBUKTI:** keterlambatan valve dan pergeseran jam tidak dapat dipisahkan dari sinyal valve saja. Tiga pendekatan tanpa waktu perintah tidak memenuhi seluruh syarat V2.5.

Rekam dari PLC untuk setiap kejadian:

- identitas valve dan arah perpindahan (buka atau tutup);
- waktu perintah keluar;
- waktu umpan balik posisi, bila tersedia;
- setelan beban sebelum dan sesudah perubahan, termasuk setelan katup pembatas tekanan;
- mode operasi, resep, atau langkah program.

**Kondisi beban harus bervariasi.** Dataset UCI hanya punya satu jadwal beban. Data baru perlu beberapa tingkat beban dan urutan yang diacak. Pada mesin produksi, catat variasi alaminya; jangan mengubah operasi hanya demi data tanpa persetujuan pemilik mesin.

**Pelajaran dari 240 siklus. TERBUKTI:** sebagian siklus cooler 3 bertahan di sekitar 188 bar dengan debit hampir nol. Penyebabnya tidak dapat dipastikan karena perintah dan posisi katup beban tidak direkam.

## 6. Penyimpanan sinyal mentah

**TERBUKTI:** rata-rata dan simpangan baku per siklus menghapus hampir seluruh tanda valve.

| Pilihan | Ukuran per mesin per hari | Catatan |
| --- | --- | --- |
| Rata-rata dan simpangan baku, seperti sekarang | sekitar 0,2 MB | Tidak cukup untuk valve |
| 200 fitur transien | sekitar 1,2 MB | Tidak bisa dihitung ulang bila definisi fiturnya berubah |
| Mentah PS1–PS3 100 Hz dan FS1 10 Hz | sekitar 107 MB | Angka biner 4 byte, mesin jalan terus |
| Mentah semua 17 sinyal, laju UCI | sekitar 252 MB | 43.680 nilai per siklus 60 detik |

**REKOMENDASI**

- Selama pengumpulan data penelitian, simpan semua sinyal mentah.
- Setelah fitur stabil, pertimbangkan menyimpan jendela di sekitar kejadian saja, ditambah contoh acak siklus sehat.
- Simpan versi rumus fitur bersama hasilnya.
- Tandai celah data. Jangan mengisinya diam-diam.

## 7. Metadata

Semua baris di bawah adalah **REKOMENDASI**, kecuali yang diberi label lain.

| Kelompok | Isi minimum |
| --- | --- |
| Mesin | ID mesin tetap, lokasi, tipe HPU, jenis minyak, skema pipa beserta versinya |
| Komponen | ID komponen, nomor part, tanggal pasang, jam operasi. Penggantian komponen membuat ID baru |
| Sensor | ID sensor, letak pada skema, satuan, rentang ukur, laju sampel, versi firmware |
| Kalibrasi | Tanggal, hasil, selisih terhadap acuan, pelaksana, tanggal berikutnya |
| Sesi | ID sesi, waktu mulai dan selesai, alasan mulai atau berhenti, status pemanasan |
| Perubahan | Penggantian sensor, perubahan setelan, atau perubahan pipa, beserta waktunya |

**Mengapa sesi dan kalibrasi penting. TERBUKTI:** PS4 berubah dari hampir nol menjadi sekitar 10 bar di tengah dataset UCI, dan tidak ada catatan yang menjelaskan sebabnya. Dataset itu juga tidak punya identitas sesi, sehingga ketahanan antar-sesi tidak bisa dinilai.

## 8. Ground truth dan verifikasi

Label harus berasal dari pemeriksaan fisik. Tebakan model tidak boleh menjadi label.

**Alur yang disarankan**

1. Teknisi memeriksa mesin dan mengisi temuan **sebelum** melihat hasil model, bila memungkinkan. Ini mencegah label mengikuti tebakan model.
2. Teknisi mencatat komponen, kondisi, cara ukur, nilai ukur, foto, dan waktu.
3. Supervisor menerima, menolak, atau meminta pemeriksaan ulang.
4. Label baru dipakai untuk ML setelah diverifikasi. Label yang ditolak tetap disimpan beserta alasannya.

| Status label | Boleh melatih | Boleh menguji |
| --- | --- | --- |
| Diukur dan diverifikasi supervisor | Ya | Ya |
| Dilihat saja, diverifikasi | Ya, ditandai | Tidak sebagai bukti utama |
| Belum diverifikasi | Tidak | Tidak |
| Tidak diketahui | Tidak | Tidak. Jangan dianggap sehat |

**Sebelum dan sesudah maintenance.** Untuk setiap perbaikan, simpan sinyal mentah beberapa sesi sebelum dan sesudahnya, tindakan yang dilakukan, part yang diganti, dan hasil pemeriksaan akhir. Pasangan ini memberi label yang kuat karena mesinnya sama. Siklus sesudah perbaikan baru boleh disebut sehat setelah diperiksa.

**Yang sudah ada di aplikasi:** `CaseHistory` menyimpan penyebab, tindakan, part, hasil pemeriksaan akhir, dan pemverifikasi. `TechnicalVerification` menyimpan temuan dan koreksi tingkat keparahan. `sensor_readings` menyimpan satu waktu dan satu paket fitur.

**Yang belum ada:** sinyal mentah, waktu perintah, ID sesi, mutu jam, data kalibrasi, versi fitur, dan kaitan langsung antara label terverifikasi dan rentang sinyal yang dilabeli.

## 9. Data sehat

**TERBUKTI:** hanya 21 dari 2.205 siklus UCI yang sehat seluruhnya, dalam tiga kelompok berdekatan. Alarm palsunya 10 dari 10 pada satu kelompok dan 0 dari 10 pada kelompok lain. Angka seperti itu tidak bisa dipakai menetapkan ambang.

Data sehat perlu mencakup beberapa sesi per mesin, mesin dingin dan panas, beberapa tingkat beban, dan masa sebelum serta sesudah servis.

**Berapa banyak?** Hitungan statistik berikut menunjukkan orde besarnya. Angkanya berlaku untuk pengamatan yang benar-benar terpisah.

| Klaim yang ingin dibuktikan, keyakinan 95% | Pengamatan sehat terpisah tanpa satu pun alarm palsu |
| --- | ---: |
| Alarm palsu di bawah 10% | 29 |
| Alarm palsu di bawah 5% | 59 |
| Alarm palsu di bawah 1% | 299 |

Siklus yang berurutan sangat mirip, jadi satu sesi sebaiknya dihitung mendekati satu pengamatan, bukan ratusan. **TERBUKTI** di UCI: 2.205 siklus setara median sekitar 232 sampel efektif.

**Syarat membuka V2.6 (DEFERRED).** Penelitian detektor anomali dilanjutkan hanya bila ada data sehat yang diverifikasi, berasal dari sesi yang tercatat, dan jumlah sesinya cukup untuk menilai alarm palsu pada sesi yang tidak dilatih. Target alarm palsunya ditetapkan bersama pemilik mesin sebelum pengujian.

## 10. Pembagian data

**TERBUKTI:** pembagian acak menaruh siklus dari blok yang sama di kedua sisi untuk 98% siklus uji. Akurasi valve 98,7% pada pembagian itu tidak bertahan pada kondisi yang belum dilihat.

| Bagian | Dipakai untuk | Aturan |
| --- | --- | --- |
| Training | Melatih model dan fitur | Dipisah menurut sesi atau mesin, bukan siklus |
| Validation | Memilih fitur, ambang, dan kalibrasi | Sesi atau mesin berbeda dari training |
| Holdout | Satu kali penilaian akhir | Dikunci sejak awal; akses dan sidik jarinya dicatat |

- Satu sesi, satu pasangan sebelum–sesudah maintenance, dan satu komponen tidak boleh terpecah ke dua bagian.
- Setelah holdout dibuka, statusnya berubah menjadi data yang sudah terlihat. Klaim baru membutuhkan holdout baru.
- Kriteria lulus ditulis sebelum pengujian.

## 11. Evaluasi lintas mesin dan lokasi

| Tingkat uji | Pertanyaan | Kebutuhan minimum |
| --- | --- | --- |
| Lintas sesi | Apakah model tahan di hari lain? | Beberapa sesi per kondisi di mesin yang sama |
| Lintas kondisi | Apakah model tahan pada suhu dan beban baru? | Kondisi yang berulang dan tidak bergerak searah dengan waktu |
| Lintas mesin | Apakah model berlaku di mesin lain? | Paling sedikit dua mesin; lebih banyak untuk memperkirakan sebarannya |
| Lintas lokasi | Apakah model berlaku di pabrik lain? | Paling sedikit satu lokasi yang tidak pernah dilatih |

- Laporkan hasil **per mesin dan fold terburuk**, bukan rata-rata saja.
- Laporkan hasil tiap tingkat uji terpisah. Angkanya tidak bisa dibandingkan langsung.
- Dua mesin cukup untuk menemukan kegagalan, tetapi tidak cukup untuk mengklaim model berlaku umum.

## 12. Syarat memulai ML V3

V3 dimulai hanya bila salah satu terpenuhi:

- **Data independen baru**: minimal satu mesin atau rig yang belum pernah dipakai, dengan sinyal mentah, identitas sesi, dan label terverifikasi.
- **Bukti teknis baru yang material**, misalnya waktu perintah V10 dan V11 dari pembuat rig UCI.

Pemeriksaan sebelum melatih model apa pun:

- [ ] Waktu perintah valve ada dan memakai jam yang sama dengan sensor.
- [ ] Selisih jam antar-sensor diukur, bukan diperkirakan dari spesifikasi.
- [ ] Letak sensor cocok dengan skema mesin.
- [ ] Label diverifikasi supervisor.
- [ ] Holdout dikunci dan sidik jarinya dicatat.
- [ ] Kriteria lulus ditulis.

## 13. Yang masih harus diputuskan

| Pertanyaan | Mengapa belum dijawab | Siapa |
| --- | --- | --- |
| Jenis sensor, akurasi, dan perangkat akuisisi | Belum ada data dari mesin sasaran | Teknik dan IoT |
| Metode sinkronisasi jam | Bergantung pada PLC dan jaringan yang ada | IoT |
| Apakah 100 Hz diperlukan atau berlebihan | Hanya diuji pada satu rig | IoT dan ML, lewat uji coba |
| Lama penyimpanan sinyal mentah | Menyangkut biaya dan kebijakan pabrik | Backend dan pemilik mesin |
| Target alarm palsu dan kerusakan terlewat | Keputusan risiko, bukan keputusan model | Maintenance dan keselamatan |

## Sumber

- [Laporan V2.3](ML_RELIABILITY_V2_3_VALVE.md): waktu respons dan kebutuhan sampling.
- [Laporan V2.4](ML_RELIABILITY_V2_4_ACCUMULATOR.md): stress test, ablation, dan ukuran data.
- [Laporan V2.5](ML_RELIABILITY_V2_5_TIMING_CALIBRATION.md): skema rig, sinkronisasi, dan kalibrasi pump.
- [Diagnosis V2.1–V2.2](ML_RELIABILITY_V2_DIAGNOSIS.md): pembagian data, siklus sehat, dan PS4.
- Schneider, Helwig, Klein, Schütze, [Proceedings 2(13), 781 (2018)](https://www.mdpi.com/2504-3900/2/13/781), hal. 2–3: pengaruh laju sampel.
- Angka bagian 9: jumlah pengamatan *n* terkecil dengan (1 − *p*)ⁿ ≤ 0,05.
