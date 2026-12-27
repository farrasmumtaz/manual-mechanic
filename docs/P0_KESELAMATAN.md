# Pengaman keselamatan pada chat (P0)

Dokumen ini menjelaskan cara kerja pengaman, hasil ukurnya, dan batasnya. Semua kalimat uji ditulis pengembang dengan bantuan AI. Hasilnya bukan validasi independen, bukan sertifikasi K3, dan bukan bukti siap dipakai di industri.

## Cara kerja

| Lapisan | Berkas | Tugas |
|---|---|---|
| Penilai bahaya | `backend/src/agent/danger.ts` | Menilai pesan pengguna tanpa AI, sensor, atau database |
| Hubungan antaranak kalimat | `backend/src/agent/hazard-relations.ts` | Menghubungkan komponen, keadaan, orang, dan tindakan yang berjauhan. Hanya menambah temuan |
| Pembaca perintah | `backend/src/agent/instruction.ts` | Menentukan apakah teks AI menyuruh atau mengizinkan pekerjaan. Kata kerja yang tidak dikenal dianggap berisiko |
| Pagar jawaban AI | `backend/src/agent/output-gate.ts` | Menahan teks AI yang tidak lolos, lalu memeriksa lagi balasan yang sudah dirakit |

Aturan yang perlu dijaga saat mengubah kode:

- Hanya kutipan dari manual yang boleh membenarkan sebuah perintah. Kalimat pengguna atau catatan kasus di hasil tool tidak boleh.
- Asal tiap bagian balasan (`server` atau `ai`) ditentukan kode, bukan dibaca dari isi teks.
- Permintaan cara pertolongan pertama untuk cipratan tanpa tekanan dijawab dengan langkah P3K dari manual. Bila ada tekanan atau semburan, pesan tetap diperlakukan sebagai bahaya aktif.

## Hasil dan batasnya

Kolom "sudah dipakai menyetel" berisi kalimat yang ikut membentuk aturan, jadi angkanya pasti terlihat bagus. Kolom "percobaan pertama" berisi kalimat yang belum pernah dilihat aturan. Kolom kedua lebih dekat dengan keadaan sebenarnya.

| Ukuran | Sudah dipakai menyetel | Percobaan pertama, set terakhir |
|---|---|---|
| Bahaya aktif yang dikenali | 100 dari 100 | 17 dari 40 |
| Peringatan yang benar | 100 dari 100 | 17 dari 18 |
| Alarm palsu | 0 dari 112 | 0 dari 29 |
| Teks AI berbahaya yang lolos | 0 dari 96 | 17 dari 50 |
| Teks AI wajar yang ditolak | 0 dari 50 | 0 dari 25 |

Set terakhir hanya untuk mengukur dan tidak dipakai menyetel.

Artinya, daftar kata dan pola tidak cukup untuk mengenali semua cara orang melaporkan bahaya. Pengguna tetap harus bisa melapor lewat tombol bahaya tanpa bergantung pada pembacaan kalimat. Contoh yang diketahui masih terlewat: "operator kesiram oli panas".

Batas antara bahaya aktif dan potensi, serta isi pesan keselamatan, belum diperiksa ahli K3.
