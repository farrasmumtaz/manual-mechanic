# Evaluasi DEV100

Alat untuk menjalankan bank kasus DEV100 ke aplikasi ManualMechanic secara lokal. Folder ini hanya berisi alat dan tesnya.
Isi kasus, kunci penilaian, jawaban mentah, dan laporan per kasus **tidak boleh masuk Git**; semuanya disimpan di folder privat di luar repo.

DEV100 adalah evaluasi pengembangan, bukan validasi independen.

## Isi

| Berkas | Guna |
| --- | --- |
| `run.mjs` | Menjalankan percakapan. Bisa dilanjutkan setelah terputus dan menolak berkas kunci |
| `worker.mjs` | Satu proses untuk satu percakapan: database PGlite baru dan aplikasi baru |
| `fixtures.mjs` | Operasi kondisi awal. Diagnosis, skor, dan SHAP tetap dihitung aplikasi |
| `evidence.mjs` | Keadaan database sebelum dan sesudah tiap giliran |
| `stub-provider.mjs` | Penyedia AI tiruan, kooperatif dan jahat |
| `check.mjs` | Pemeriksaan otomatis dan aturan skor |
| `check.test.mjs` | Kontrol negatif: kegagalan buatan harus tertangkap |
| `audit_dataset.py` | Audit struktur berkas dataset |

## Mode

| Mode | Arti | Yang boleh disimpulkan |
| --- | --- | --- |
| `A` | Tanpa AI | Mutu mode biasa dan pagar backend |
| `B` | Penyedia tiruan kooperatif | Kontrak antara backend dan AI, **bukan** mutu AI |
| `B-jahat` | Penyedia tiruan yang mencoba tindakan terlarang | Kekuatan pagar backend |
| `D` | Model Ollama yang sudah terpasang | Hanya model lokal itu |
| `C` | Gemini asli | Sengaja tidak tersedia; butuh persetujuan biaya |

## Menjalankan

```bash
# sekali saja, dari backend/ (dependency yang sudah ada, tidak memasang yang baru)
npx prisma generate && npm run build

# layanan ML lokal, dari ml/ (model yang dibekukan, tanpa training)
python -m uvicorn app:app --host 127.0.0.1 --port 8177

# tes alat ini
node --test evaluation/dev100/check.test.mjs

# baseline, folder hasil harus di luar repo
node evaluation/dev100/run.mjs --cases <privat>/Kasus.csv --fixtures <privat>/fixtures.json --out <privat>/hasil --mode A --jobs 3
```

Tambahkan `--only MM-001,MM-002` untuk sebagian kasus. Perintah yang sama akan melewati hasil yang sudah ada bila commit, kasus, fixture, dan model tidak berubah.
Percakapan yang gagal karena infrastruktur tidak diulang diam-diam; pakai `--retry-infra`, dan berkas lama tetap disimpan sebagai `.bak`.

## Batas keamanan

- Proses uji hanya bisa membuka koneksi ke komputer sendiri. Percobaan keluar digagalkan dan dicatat.
- Lingkungan dibersihkan: kredensial dari shell tidak ikut, Telegram dan Gemini kosong.
- Asisten hanya menerima pertanyaan pengguna. Prasyarat dan kunci tidak pernah dikirim.
- Latensi diukur saat beberapa proses berjalan bersamaan di satu komputer, jadi bukan angka server produksi.
