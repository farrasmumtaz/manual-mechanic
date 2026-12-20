# Usulan redesign — "Industrial" (pengganti tema Jalur)

Status: usulan, belum ada kode yang diubah.

## 0. Temuan dari kode sekarang

- Tampilan sekarang = tema "Jalur" (`DESIGN.md`): `jalur.css` menimpa `styles.css`, ditambah `baru.css`, `auth.css`, `facility-overview.css`. Lima lapis CSS yang saling timpa.
- Sebagian besar kerangka yang diminta sudah ada: rail kiri, topbar, palet Ctrl+K, toggle tema, lonceng notifikasi, drawer di bawah 900px, nav bawah ponsel (hanya peran teknisi), stepper kasus `Terdeteksi → … → Selesai` dan PO `Draf → … → Diterima` (`Route.tsx`), biaya downtime di `Procurement.tsx`, hash snapshot di `types.ts`.
- Belum ada: strip 4 pertanyaan, kalimat "bukan persentase kerusakan", pemisahan visual yang tegas untuk `source` (model/rule/technician).
- 46 file test memakai nama class dan teks. Karena itu redesign dikerjakan sebagai **reskin + restrukturisasi**: token dan CSS ditulis ulang dari nol, markup diubah seperlunya, nama class/teks yang dipakai test dan semua handler dipertahankan. Menulis ulang semua komponen dari nol akan mematahkan sebagian besar test tanpa menambah nilai.
- Font: `DESIGN.md` menyebut Overpass, padahal `package.json` memuat IBM Plex Sans/Mono dan Inter. Usulan: Inter Variable (UI) + IBM Plex Mono (angka/ID). Keduanya sudah terpasang, tidak ada dependensi baru.

## 1. Token (CSS custom properties)

Satu file baru `frontend/src/tokens.css`, dimuat paling awal. `jalur.css` dan `baru.css` dilebur dan dihapus.

### Kontras — penyesuaian wajib

| Warna dari referensi | Di atas putih | Akibat |
|---|---|---|
| `#CE4E25` | 4,4 : 1 | gagal AA untuk teks normal dan untuk teks putih di atas tombol |
| `#7475AA` | 4,3 : 1 | gagal AA untuk teks normal |
| `#BAC0C8` | 1,9 : 1 | gagal 3 : 1 untuk garis komponen UI |

Maka warna referensi dipakai untuk isian/garis/grafik, dan varian yang lebih gelap dipakai untuk teks dan tombol. Status stale tidak pernah mengandalkan garis `#BAC0C8` saja; selalu ada label teks dan ikon.

### Light

```css
:root {
  /* permukaan */
  --canvas: #F5F6F7;
  --surface: #FFFFFF;
  --surface-sunken: #EEEFF1;
  --border: #DBDCDE;
  --border-strong: #BAC0C8;

  /* tinta */
  --ink: #090606;            /* teks utama, tombol utama (lihat keputusan A) */
  --ink-2: #5B4745;          /* teks sekunder, 8,6 : 1 */
  --ink-3: #6B6F76;          /* keterangan, 4,9 : 1 */

  /* aksi & kritis */
  --accent: #CE4E25;         /* isian non-teks: ikon, garis, titik, grafik */
  --accent-fill: #B9441F;    /* latar tombol, teks putih 5,4 : 1 */
  --accent-fill-hover: #A33A18;
  --accent-ink: #B03F1A;     /* teks/link berwarna, 5,9 : 1 */
  --accent-soft: #FBEAE3;

  /* analitik / ML */
  --insight: #7475AA;        /* garis grafik, meter keyakinan */
  --insight-ink: #5A5B91;    /* teks, 6,3 : 1 */
  --insight-soft: #ECECF5;

  /* status semantik */
  --ok: #1E7A46;      --ok-bg: #E6F3EB;      --ok-line: #2F9E5E;
  --warn: #8F5600;    --warn-bg: #FBF0D9;    --warn-line: #D9930D;   /* menunggu persetujuan */
  --bad: var(--accent-ink); --bad-bg: var(--accent-soft); --bad-line: var(--accent);
  --stale: #5E636B;   --stale-bg: #F0F1F3;   --stale-line: #BAC0C8;  /* stale/invalid/missing: garis putus-putus + arsir */

  /* garis komponen (lihat keputusan B) */
  --line-pump: #3F5C8C;  --line-valve: #7475AA;  --line-cooler: #3D7F86;  --line-accumulator: #8C4A5E;

  /* bentuk */
  --radius-sm: 3px; --radius: 6px; --radius-lg: 8px;
  --shadow-pop: 0 8px 24px rgb(9 6 6 / 0.10);   /* hanya untuk popover, dialog, palet */
  --focus-ring: 0 0 0 3px rgb(206 78 37 / 0.35);

  /* tipografi */
  --font-sans: 'Inter Variable', system-ui, sans-serif;
  --font-mono: 'IBM Plex Mono', ui-monospace, monospace;
  --fs-xs: 12px; --fs-sm: 13px; --fs-base: 14px; --fs-md: 16px;
  --fs-lg: 20px; --fs-xl: 24px; --fs-2xl: 32px;
}
```

### Dark

```css
/* sama untuk [data-theme="dark"] dan untuk
   @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { … } } */
[data-theme="dark"] {
  --canvas: #0E0C0C;  --surface: #171414;  --surface-sunken: #110F0F;
  --border: #2C2726;  --border-strong: #433D3B;
  --ink: #F3F1EF;     --ink-2: #C7BBB8;    --ink-3: #9B9EA4;
  --accent: #E0663D;  --accent-fill: #C9502A; --accent-fill-hover: #DB5E35;
  --accent-ink: #F28C66; --accent-soft: rgb(224 102 61 / 0.14);
  --insight: #9A9BCF; --insight-ink: #B2B3E0; --insight-soft: rgb(154 155 207 / 0.14);
  --ok: #5BC58F; --ok-bg: rgb(91 197 143 / 0.13); --ok-line: #5BC58F;
  --warn: #F0B44C; --warn-bg: rgb(240 180 76 / 0.14); --warn-line: #F0B44C;
  --stale: #A3A8B0; --stale-bg: rgb(163 168 176 / 0.10); --stale-line: #5A6068;
}
```

Angka dan ID: `.num, .plate, td.num { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }`.

## 2. Grid dan layout

- **Shell**: rail kiri 232px; 1024–1279px rail menyempit jadi ikon 64px dengan tooltip; di bawah 1024px drawer. Topbar 56px: judul halaman, pencarian Ctrl+K, panduan, pengaturan, tema, notifikasi.
- **Konten**: 12 kolom, gutter 16px, padding 24px (16px di bawah 768px), lebar maks 1600px. Kartu bertepi 1px, tanpa bayangan; bayangan hanya untuk lapisan melayang.
- **Ruang Kendali**: baris 1 = strip 4 pertanyaan (4 kolom × 3). Baris 2 = peta 3D 8 kolom + Inspektur Unit 4 kolom, sticky di `top: 72px`. Di bawah 1200px bertumpuk.
- **Kasus / PO / WO / Inventaris**: filter chip di atas, tabel penuh lebar, detail di panel samping (`Sheet`) dengan stepper di kepala panel.
- **Di bawah 768px**: nav bawah untuk semua peran (sekarang hanya teknisi), maksimal 5 item, sisanya lewat drawer. Tabel berubah jadi daftar kartu.
- Jarak berbasis 4px: 4, 8, 12, 16, 24, 32, 48.

## 3. Inventaris komponen

Primitif baru/ditulis ulang di `components/ui.tsx`:

| Komponen | Isi |
|---|---|
| `Panel` | kartu dengan kepala (judul, aksi), pengganti kartu bertingkat |
| `StatusBadge` | `ok` / `pending` / `critical` / `stale` / `invalid` / `missing`; selalu ikon + teks, tidak hanya warna |
| `FreshnessTag` | fresh/stale/invalid/missing + umur data ("12 dtk lalu") |
| `ConfidenceMeter` | batang `--insight` + angka + teks "keyakinan model, bukan persentase kerusakan" |
| `SourceTag` | model / rule / teknisi, bentuk berbeda per sumber |
| `Plate` | ID mono (`Pump-03`, `C-0001`, `PO-…`) |
| `Money` | IDR bilangan bulat, `Rp 12.500.000`, tabular |
| `HashBadge` | SHA-256 dipotong 8 karakter + tombol salin + teks lengkap di tooltip |
| `DemoTag` | label DEMO/simulasi, dipakai di sesi demo, katalog supplier, PDF |
| `FilterChips` | chip urgensi dengan jumlah, bisa dinavigasi panah |
| `DataTable` | header sticky, baris padat 40px, kolom angka rata kanan |
| `Route` | stepper 5 tahap (dipertahankan, dirupa ulang: garis tipis, lingkaran kecil) |
| `CitationChip` | sumber manual / kasus terverifikasi, bisa diklik |
| `QuestionTile` | baru: satu tile strip 4 pertanyaan |

Layar dan file yang disentuh:

| Layar | File utama | Perubahan |
|---|---|---|
| Shell | `App.tsx`, `CommandPalette`, `NotificationBell`, `ConnectionStatus` | rupa baru, rail ikon, nav bawah semua peran |
| Ruang Kendali | `Dashboard`, `ControlSide`, `FacilityMap`, `SensorChart`, `ComponentDetailPanel`, `ExplodedCalloutOverlay` | strip 4 pertanyaan baru; `ControlSide` jadi Inspektur Unit (freshness, keyakinan + disclaimer, sparkline, stok kompatibel, CTA). Model 3D dan `.glb` tidak disentuh; hanya warna callout overlay. Daftar teks pengganti 3D tetap sinkron. |
| Kasus | `Cases`, `Route`, `PartApprovalForm` | chip urgensi, tabel, stepper di panel |
| Pengadaan | `Procurement`, `OrderDetail` | tabel banding 3 supplier, slider asumsi downtime (opsional), `HashBadge`, tombol siklus sesuai RBAC yang sudah ada |
| WO & Inventaris | `WorkOrders`, `TechnicianTasks`, `MyTasks`, `Inventory` | antrean tugas; stok cukup vs habis (SP-001 / SP-002), reservasi tanpa PO |
| Asisten | `Chat`, `ChatActionSummary` | gelembung datar, `CitationChip` |

Akurasi split kronologis `valve` dan `accumulator` tidak ditampilkan sebagai tervalidasi; bila muncul (Performance Lab), diberi label "belum tervalidasi".

## 4. Urutan kerja

1. Token + shell + primitif (semua layar ikut berubah rupa).
2. Ruang Kendali.
3. Kasus, Pengadaan, WO & Inventaris, Asisten.

Tiap tahap: `tsc --noEmit`, `vite build`, `vitest run`, cek di Brave (hanya baca), lalu satu commit. `DESIGN.md` ditulis ulang di akhir.

## 5. Keputusan yang perlu Anda ambil

**A. Warna tombol utama.** Brief meminta `#CE4E25` untuk aksi utama *dan* alert kritis. Kelebihannya: satu warna aksen, sesuai referensi. Kelemahannya: di dasbor perawatan, tombol "Buat PO" dan badge "Kritis" jadi berwarna sama, sehingga mata tidak bisa membedakan "klik ini" dari "ada bahaya". Saran: tombol utama berwarna tinta `#090606`, oranye khusus untuk kritis dan satu CTA "langkah berikutnya" di Inspektur.

**B. Warna garis komponen.** Pump/valve/cooler/accumulator butuh 4 warna yang bisa dibedakan di callout 3D dan daftar teks. Saran: 4 warna redup di atas (biru baja, violet, teal, plum) alih-alih menghapusnya demi palet yang lebih sempit.
