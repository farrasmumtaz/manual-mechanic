# Phase W.5 ? Scientific quarantine review

Baseline 13c9929. Lima paper dan 301 chunk sumber W.2 diproses ulang secara offline. Hasil lama disimpan pada output/scientific-rag-pilot, hasil koreksi pada output/scientific-rag-pilot-v2.

## Penyebab dominan

Alasan bersifat tumpang tindih sehingga hitungannya tidak dijumlahkan sebagai total penolakan.

| Alasan karantina | Sebelum | Sesudah |
|---|---:|---:|
| Penanda tabel/gambar/persamaan di halaman | 210 | 210 |
| Baris numerik yang memerlukan pemeriksaan layout | 182 | 166 |
| Simbol/layout matematika | 66 | 66 |
| Total chunk dikarantina | 253 | 237 |
| Total chunk diterima | 48 | 64 |

Gate tingkat halaman menyebabkan chunk naratif ikut tertahan ketika halaman memuat penanda risiko. Triage tetap konservatif untuk menjaga validasi tabel dan rumus.

## Issue terkonfirmasi dan koreksi

Penghitung baris numerik sebelumnya menghitung digit registrant DOI pada footer publikasi dan pecahan nomor hibah Funding sebagai kandidat nilai sel. Contoh pemicu pada sumber asli mencakup URL DOI di footer Sensors dan identifier hibah LO748/11-1 serta OB384/5-1. Pemicu diperiksa terhadap halaman PDF dan span teks yang sudah direkam.

Koreksi hanya menormalkan token metadata sebelum menghitung kandidat nilai numerik. URL HTTP(S) dan DOI yang ditandai doi: dikeluarkan dari hitungan. Identifier hibah berformat huruf kapital + angka/slash/hyphen hanya dikeluarkan dalam field Funding. Ambang empat angka tetap berlaku terhadap nilai lainnya. Baris numerik aktual, numeric prose yang belum ditinjau, serta gate tabel/gambar/persamaan dan matematika tetap diterapkan.

Tidak ada teks chunk, ID, offset, nomor halaman, hash sumber, metadata lisensi atau snapshot DOI yang diganti. Review baru memverifikasi kembali hash kelima PDF, seluruh artefak preprocessing, metadata/lisensi dari bukti registrasi offline, dan sitasi seluruh 301 chunk sebelum klasifikasi.

## Sebelum dan sesudah per paper

| DOI | Diterima sebelum | Diterima sesudah |
|---|---:|---:|
| 10.3390/s21020433 | 15 | 22 |
| 10.3390/s22072479 | 11 | 15 |
| 10.3390/app10175933 | 1 | 4 |
| 10.3390/s20113307 | 9 | 11 |
| 10.3390/s23167152 | 12 | 12 |
| **Total** | **48** | **64** |

Enam belas chunk yang dipulihkan berasal dari halaman 1 s21020433 (4), halaman 20 s21020433 (3), halaman 1 s22072479 (4), halaman 1 app10175933 (3), dan halaman 1 s20113307 (2). Seluruhnya semula hanya memiliki flag numerik. Semua chunk yang memiliki flag tabel/gambar/persamaan atau matematika tetap dikarantina. Seluruh 48 chunk yang diterima sebelumnya tetap diterima.

## Verifikasi

Enam tes Python terarah lulus, termasuk regresi footer DOI, identifier Funding, nilai numerik yang tetap harus ditahan, dan gate layout. Satu tes integrasi C3 terarah lulus dan memeriksa seluruh perubahan keputusan, keutuhan hash/page/lisensi, deduplikasi rebuild, serta sitasi. Total **7 tes unik**.

Eksekusi fungsi RAG existing menghasilkan **49 chunk manual + 64 ilmiah = 113**. Rebuild tetap 113 ID unik. Research tersedia, permintaan teknis tanpa manual spesifik tetap abstain, dan query tak didukung tetap abstain. Hash korpus pabrikan dan staging W.2 tetap sama. Source TypeScript produksi tidak berubah sehingga build backend tidak diulang.

Bukti tersedia pada [analisis sebelum/sesudah](../../output/scientific-rag-pilot-v2/quarantine-analysis.json), [301 keputusan review](../../output/scientific-rag-pilot-v2/review.json), dan [hasil eksekusi C3](../../output/scientific-rag-pilot-v2/integration-results.json).

## Reproduksi

Dari root worktree:

~~~powershell
python -m unittest discover -s backend/test -p test_scientific_layout_review.py -v
python backend/scripts/review-scientific-pilot.py --source output/scientific-pilot --corpus C:/Papers --out-dir output/scientific-rag-pilot-v2
node backend/scripts/run-scientific-rag-pilot.mjs --source=output/scientific-pilot --review=output/scientific-rag-pilot-v2/review.json --out-dir=output/scientific-rag-pilot-v2
~~~

Dari backend:

~~~powershell
node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand --config ./test/scientific-rag.jest.config.cjs --runTestsByPath test/scientific-rag-pilot.spec.ts --testNamePattern='metadata identifier false positives' --silent
~~~

237 chunk masih memerlukan peninjauan layout. Koreksi ini memulihkan false positive metadata yang terkonfirmasi dan belum menyelesaikan keterbatasan ekstraksi visual tabel/rumus. Seluruh eksekusi tetap terisolasi pada lima paper yang sama, memakai bukti lisensi tersimpan dan tools existing. Tidak ada API live, corpus expansion, frontend, dependency baru, benchmark performa atau ingestion produksi.
