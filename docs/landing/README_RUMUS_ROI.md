# README — Rumus Kalkulator ROI Pelanggan & Spesifikasi Halaman Pricing / Demo (ManualMechanic)

**Tujuan:** Acuan tunggal bagi tim pengembang landing page, kalkulator ROI, dan tim bisnis agar rumus ROI, skema paket, serta narasi di website (`manualmechanic.vercel.app`), Proposal KLIKSTART 4.0, dan Pitch Deck **100% seragam dan dapat dipertanggungjawabkan di depan juri maupun calon pelanggan**.  
**Rujukan:** [Hasil_Revisi_Bisnis_dan_Proposal_Rafi.md](Hasil_Revisi_Bisnis_dan_Proposal_Rafi.md) & [ManualMechanic-Brief-Revisi-Bisnis-Rafi.md](ManualMechanic-Brief-Revisi-Bisnis-Rafi.md) §8.

---

## 1. Evaluasi Rumus Usulan Awal vs Rumus ROI yang Direkomendasikan

### Mengapa rumus usulan awal perlu disesuaikan?
Pada rumus usulan awal:
- `Biaya langganan = harga per mesin per bulan × jumlah mesin × 12` → **Tidak sinkron dengan struktur paket per pabrik kita** (`Free Pilot / Pro / Max / Enterprise`), karena paket Pro/Max memakai tarif dasar per pabrik (ditambah *add-on* hanya untuk mesin ke-7 s.d. ke-15).
- `Kerugian per jam` → Jika pelanggan memasukkan **total omzet/penjualan per jam**, estimasi ROI akan terlalu besar dan tidak kredibel (karena bahan baku yang tidak terpakai saat mesin berhenti tidak ikut hilang). Harus memakai **margin kontribusi per jam yang dapat dipulihkan**.
- `Biaya pasang sensor & pelatihan` → Jika pelanggan mengaktifkan sensor IoT atau ada biaya *onboarding*, tidak memasukkannya membuat ROI terlalu optimistis. Sebaliknya, jika pelanggan mulai **tanpa sensor** (hanya modul manual + alur kerja), biaya sensor otomatis `Rp0`.
- `Salah beli suku cadang & penghematan waktu staf` → Sebaiknya menjadi **input opsional (default Rp0)** dengan peringatan **tidak menghitung ganda** waktu staf yang sudah tercakup di kerugian *downtime*.

---

## 2. Rumus ROI Resmi ManualMechanic (Periode Tahunan — 12 Bulan)

> **Prinsip utama:** Semua komponen dihitung pada **periode yang sama (12 bulan / 1 tahun)**, seluruh angka persentase pengurangan *downtime* adalah **asumsi input pengguna (*slider*)**, dan kalkulator **wajib menampilkan label simulasi + Syarat Titik Impas (*Break-Even*)** (bukan klaim jaminan penghematan lapangan).

### A. Sisi Manfaat Tahunan (Estimasi Tambahan yang Dapat Dikaitkan)

1. **Biaya Mesin Berhenti Tahunan (Baseline Pelanggan):**
   $$\text{Biaya Downtime/Tahun} = N_{\text{kejadian/thn}} \times T_{\text{henti (jam)}} \times M_{\text{kerugian/jam}}$$
   - $M_{\text{kerugian/jam}}$ = **margin kontribusi per jam yang dapat dipulihkan** (bukan seluruh omzet), termasuk biaya lembur/scrap relevan jika dihitung pelanggan.

2. **Perkiraan Manfaat dari Pengurangan Downtime:**
   $$\text{Manfaat Downtime} = \text{Biaya Downtime/Tahun} \times p_{\text{pengurangan}}$$
   - $p_{\text{pengurangan}}$ = persentase asumsi pengguna (misal *slider* `5%–30%`, default konservatif `15%`, berlabel *"Asumsi simulasi pengguna, bukan jaminan"*).

3. **Manfaat Tambahan Opsional (Toggle / Default `Rp0`):**
   - **Penghematan Salah Beli / Beli Darurat Suku Cadang *(Opsional)*:**
     $$\text{Manfaat Part} = N_{\text{salah beli/thn}} \times C_{\text{selisih biaya/kejadian}}$$
   - **Nilai Waktu Staf Dihemat *(Opsional)*:**
     $$\text{Manfaat Waktu Staf} = H_{\text{jam dihemat/bln}} \times W_{\text{biaya tenaga kerja/jam}} \times 12$$
     *(Aturan wajib: jangan hitung ulang waktu staf yang sudah masuk di $M_{\text{kerugian/jam}}$!)*

4. **Total Perkiraan Manfaat Tahunan:**
   $$\text{Total Manfaat} = \text{Manfaat Downtime} + \text{Manfaat Part} + \text{Manfaat Waktu Staf}$$

---

### B. Sisi Biaya Pelanggan Tahunan (Menyesuaikan Skema Paket Per Pabrik)

1. **Biaya Langganan Tahunan (`Biaya_SaaS`) — Otomatis dari Jumlah Mesin ($m$) & Siklus Bayar:**

   | Jumlah Mesin ($m$) | Paket Otomatis | Tarif Bulanan ($\times 12$) | Kontrak Tahunan *(Hemat 2 Bln)* |
   | :---: | --- | ---: | ---: |
   | `1 – 2` *(mode pilot)* | **Free Pilot** *(maks. 6 bln)* | `Rp0` *(6 bln)* | Tidak berlaku |
   | `1 – 6` | **Pro** | `Rp36.000.000 / thn` (`Rp3 jt/bln`) | **`Rp30.000.000 / thn`** (`Rp2,5 jt/bln`) |
   | `7 – 15` | **Pro + Add-on** | `(Rp3.000.000 + (m − 6) × Rp350.000) × 12` | *Diskon tahunan add-on belum final — pakai tarif bulanan add-on* |
   | `16 – 20` | **Max** | `Rp108.000.000 / thn` (`Rp9 jt/bln`) | **`Rp90.000.000 / thn`** (`Rp7,5 jt/bln`) |
   | `> 20` | **Enterprise** | Penawaran khusus *(tampilkan tombol Minta Demo)* | Penawaran khusus |

2. **Biaya Non-Langganan Tahun 1 *(Input Opsional / Terpisah)*:**
   - **Biaya Pelatihan & Onboarding (`Biaya_Setup`):** `Rp0` (default standar) atau sesuai input penawaran.
   - **Alokasi Biaya Sensor & Instalasi IoT (`Biaya_IoT`):**
     - Jika pelanggan mulai **tanpa sensor IoT** (hanya modul manual + alur kerja): `Rp0`.
     - Jika pelanggan menyertakan perangkat sensor IoT: masukkan alokasi biaya hardware + instalasi pada periode analisis (mis. dibagi masa pakai 3 tahun atau dibebankan penuh di Tahun 1 — beri label transparan!).
   - **Biaya Operasional Tambahan (`Biaya_Ops`):** `Rp0` jika tidak ada biaya jaringan/server tambahan khusus.

3. **Total Biaya Pelanggan Tahun 1:**
   $$\text{Total Biaya} = \text{Biaya\_SaaS} + \text{Biaya\_Setup} + \text{Biaya\_IoT} + \text{Biaya\_Ops}$$

---

### C. Output Utama Kalkulator (Wajib Tampilkan 3 Metrik Ini Bersamaan)

1. **Estimasi ROI Tahun 1 (%):**
   $$\text{ROI (\%)} = \frac{\text{Total Manfaat} - \text{Total Biaya}}{\text{Total Biaya}} \times 100\%$$

2. **Estimasi Periode Balik Modal (*Payback Period*, bulan):**
   $$\text{Payback (bulan)} = \frac{\text{Total Biaya}}{\text{Total Manfaat} / 12}$$

3. **Syarat Titik Impas (*Break-Even Point*) — Wajib Ditampilkan:**
   $$\text{Manfaat Minimum/Bulan untuk Impas} = \frac{\text{Total Biaya}}{12}$$
   - Contoh **Pro (6 mesin, kontrak tahunan Rp30 jt, tanpa sensor):** cukup menghasilkan manfaat terukur **≥ Rp2.500.000/bulan** (atau **≥ Rp3.000.000/bulan** pada tarif bulanan) agar impas (`ROI = 0%`).
   - Contoh **Max (20 mesin, kontrak tahunan Rp90 jt, tanpa sensor):** cukup menghasilkan manfaat terukur **≥ Rp7.500.000/bulan** (atau **≥ Rp9.000.000/bulan** pada tarif bulanan) agar impas.

---

## 3. Contoh Simulasi Angka (Untuk Uji Kalkulator di UI)

**Skenario Contoh:** Pabrik menengah dengan **6 mesin HPU**, pilih paket **Pro (kontrak tahunan Rp30.000.000/tahun)**, mulai **tanpa sensor IoT (`Rp0`)**, tanpa biaya setup tambahan (`Rp0`):
- Kejadian gangguan/tahun: `12 kejadian` (1×/bulan)
- Lama berhenti rata-rata: `4 jam/kejadian`
- Margin kontribusi hilang per jam: `Rp5.000.000/jam` *(input pengguna)*
- Asumsi persentase waktu henti berkurang: `15%` *(input konservatif pengguna)*
- Salah beli sparepart dihindari: `Rp0` *(opsional tidak diisi)*

**Hasil Hitung:**
- `Biaya Downtime/Tahun` = `12 × 4 × Rp5.000.000` = **Rp240.000.000/tahun**
- `Perkiraan Manfaat` = `Rp240.000.000 × 15%` = **Rp36.000.000/tahun** (`Rp3.000.000/bulan`)
- `Total Biaya Pelanggan` = **Rp30.000.000/tahun** (`Rp2.500.000/bulan`)
- `Estimasi ROI` = `(Rp36 jt − Rp30 jt) / Rp30 jt × 100%` = **+20%**
- `Payback Period` = `Rp30 jt / Rp3 jt` = **10 bulan**
- `Syarat Titik Impas` = **Rp2.500.000/bulan** (setara menghemat `0,5 jam` downtime per bulan pada asumsi kerugian `Rp5 jt/jam`).

---

## 4. Snippet Logika TypeScript Siap Pakai (Frontend Kalkulator)

```ts
export interface RoiInput {
  machines: number;
  billingCycle: 'monthly' | 'annual';
  incidentsPerYear: number;
  downtimeHoursPerIncident: number;
  lossPerHourIdr: number;         // Margin kontribusi/jam yang dapat dipulihkan (bukan total omzet)
  reductionPercent: number;       // 0..100 (asumsi simulasi pengguna)
  wrongPartSavingsPerYearIdr?: number; // Opsional, default 0
  staffTimeSavingsPerYearIdr?: number; // Opsional, default 0 (jangan double-count dg downtime)
  setupAndTrainingIdr?: number;        // Opsional, default 0
  iotHardwareAnnualAllocIdr?: number;  // Opsional, default 0 jika mulai tanpa sensor
}

export function calcAnnualSubscriptionIdr(machines: number, cycle: 'monthly' | 'annual'): {
  plan: 'Pro' | 'Pro + Add-on' | 'Max' | 'Enterprise';
  annualCostIdr: number | null;
} {
  if (machines <= 6) {
    return { plan: 'Pro', annualCostIdr: cycle === 'annual' ? 30_000_000 : 36_000_000 };
  }
  if (machines <= 15) {
    const baseAnnual = cycle === 'annual' ? 30_000_000 : 36_000_000;
    const addonAnnual = (machines - 6) * 350_000 * 12; // Add-on bulanan sampai aturan diskon tahunan final
    return { plan: 'Pro + Add-on', annualCostIdr: baseAnnual + addonAnnual };
  }
  if (machines <= 20) {
    return { plan: 'Max', annualCostIdr: cycle === 'annual' ? 90_000_000 : 108_000_000 };
  }
  return { plan: 'Enterprise', annualCostIdr: null }; // Penawaran khusus
}
```

## 5. Checklist Disclaimer Wajib di Bawah Kalkulator Website
- Cantumkan teks kecil di bawah hasil: *"Angka di atas adalah simulasi matematis berdasarkan asumsi yang Anda masukkan, bukan jaminan penghematan aktual. Evaluasi manfaat nyata dilakukan bersama tim perawatan selama masa uji coba (Free Pilot)."*
- Jangan gunakan kata **"Unlimited"** pada paket Max; tuliskan tegas **"Hingga 20 mesin"**.
- Gunakan nama brand tunggal **ManualMechanic** (tanpa embel-embel `v2`).
