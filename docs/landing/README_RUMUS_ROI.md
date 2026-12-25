# README — Rumus Kalkulator ROI Pelanggan & Copy Handoff Landing Page (ManualMechanic)

**Status:** **Draft Konsolidasi Bisnis (Siap Review Teknis Farras & Yafi)** · **Tanggal Revisi:** 26 Desember 2026  
**Tujuan:** Acuan tunggal formula & copy kalkulator ROI untuk **Yafi (`FE-04`)**, Proposal KLIKSTART 4.0, dan spreadsheet **`BUS-03`**, selaras dengan hasil audit konsistensi 26 Desember 2026 serta README_PRICING_DAN_IOT_MANUALMECHANIC.md (dokumen internal, tidak disimpan di repo).

---

## 1. Dua Keputusan Utama UI & Logika Produk

1. **Perangkat Sensor IoT TIDAK Menampilkan Harga di Landing Page / Kalkulator UI:**
   - Aplikasi saat ini belum memiliki jalur penerima (*ingest*) data sensor fisik (masih berbasis simulator) dan board Node Sensor HPU Rev 0.1 belum diuji fisik.
   - Di Landing Page, Proposal, dan Kalkulator UI cukup tulis: **"Integrasi Sensor IoT: Tahap Berikutnya (Roadmap Pilot)"** tanpa nominal harga. *(Simulasi BOM & opsi Beli/Sewa IoT hanya disimpan sebagai model perencanaan internal di `BUS-03`).*
2. **Metrik Manfaat Menggunakan *"Waktu Selesai Lebih Cepat per Kejadian"* (Reduksi MTTR):**
   - Tanpa sensor fisik, software ManualMechanic **tidak diklaim mencegah mesin rusak**, melainkan **mempercepat proses penanganan & pengadaan saat gangguan terjadi** (pencarian manual seri lebih cepat, cek kecocokan sparepart & stok gudang tidak keliru, serta persetujuan PR/PO supervisor tidak tertahan di chat manual).
   - Narasi ini selaras dengan kemampuan aplikasi hari ini dan lebih mudah dipertanggungjawabkan di hadapan juri.

---

## 2. Rumus ROI & Balik Modal Resmi *(Periode Analisis 12 Bulan)*

### A. Input Contoh Simulasi *(Editable oleh Pengguna)*
> **Wajib diberi label "Contoh simulasi (bukan hasil survei lapangan) — ubah sesuai kondisi pabrik Anda".**

- **Jumlah mesin ($m$):** wajib bilangan bulat `>= 1` (default contoh `6 mesin`). Jika pengguna memilih `1 mesin`, default paket diarahkan ke **`Free (Rp0)`** dengan *toggle* opsional *"Simulasikan dengan Paket Pro"* bila membutuhkan fitur penuh & procurement permanen pasca bulan ke-3.
- **Siklus pembayaran (`billingCycle`):** `'annual'` (kontrak tahunan dibayar di muka, diskon 2 bulan) atau `'monthly'` (bayar rutin bulanan, tanpa pembayaran 12 bulan di muka).
- **Frekuensi gangguan per tahun ($N_{\text{kejadian}}$):** contoh `12 kejadian/tahun` (`>= 0`).
- **Rata-rata lama berhenti per kejadian ($T_{\text{henti}}$):** contoh `4 jam/kejadian` *(dipakai sebagai batas validasi agar menit yang dihemat tidak melebihi durasi berhenti)*.
- **Kerugian per jam berhenti ($M_{\text{rugi/jam}}$):** contoh `Rp5.000.000/jam` *(dijelaskan sebagai **margin kontribusi per jam yang dapat dipulihkan**, bukan seluruh omzet penjualan)*.
- **Perkiraan selesai lebih cepat per kejadian ($\Delta t_{\text{menit}}$):** *slider* asumsi pengguna dalam menit (contoh `30` atau `36` menit lebih cepat; dibatasi $0 \le \Delta t_{\text{menit}} \le T_{\text{henti}} \times 60$).
- **Manfaat tambahan opsional *(toggle, default `Rp0`)*:**
  - `Penghematan_Part_Opsional`: selisih biaya salah beli / pengadaan darurat yang dicegah per tahun.
  - `Penghematan_Staf_Opsional`: nilai jam kerja administratif di luar jam *downtime* *(jangan dihitung ganda dengan $M_{\text{rugi/jam}}$)*.

### B. Rumus Perhitungan Manfaat & Biaya Software

1. **Total Waktu Henti yang Dipangkas per Tahun (Jam):**
   $$\text{Jam\_Dihemat/Tahun} = N_{\text{kejadian}} \times \frac{\Delta t_{\text{menit}}}{60}$$

2. **Perkiraan Manfaat Kotor Tahunan (`Manfaat_Kotor`):**
   $$\text{Manfaat\_Kotor} = (\text{Jam\_Dihemat/Tahun} \times M_{\text{rugi/jam}}) + \text{Penghematan\_Part\_Opsional} + \text{Penghematan\_Staf\_Opsional}$$

3. **Biaya Langganan (`Biaya_SaaS` — Diskon Kontrak 1 Tahun = 2 Bulan):**
   - **`1 mesin` (Default `Free`):** **`Rp0`** *(3 bulan pertama fitur penuh, bulan ke-4+ mode dasar terbatas selamanya — catatan teknis: fitur pembatasan & auto-downgrade berstatus `planned`)*.
   - **`1–6 mesin` (`Pro`):** Tahunan = **`Rp30.000.000/thn`** (dibayar di muka); Bulanan = **`Rp3.000.000/bln`** (`Rp36.000.000/thn`).
   - **`7–15 mesin` (`Pro + Add-on`):** Tahunan = `Rp30.000.000 + (m − 6) × Rp3.500.000`; Bulanan = `Rp3.000.000 + (m − 6) × Rp350.000` per bulan.
   - **`16–20 mesin` (`Max`):** Tahunan = **`Rp75.000.000/thn`** (dibayar di muka); Bulanan = **`Rp7.500.000/bln`** (`Rp90.000.000/thn`).
   - **`>20 mesin` (`Enterprise`):** Penawaran khusus *(arahkan ke tombol "Minta Demo")*.

4. **Total Biaya Tahun 1 (`Total_Biaya_Thn1`):**
   $$\text{Total\_Biaya\_Thn1} = \text{Biaya\_SaaS\_Tahunan\_atau\_12Bln} + \text{Biaya\_Setup}$$
   *(dengan `Biaya_Setup` = biaya pelatihan/onboarding awal, default `Rp0`).*

### C. Output Utama *(Memisahkan Logika Bayar Tahunan di Muka vs Bayar Bulanan — Selaras `BUS-03`)*

1. **Manfaat Bersih Tahunan (`Manfaat_Bersih`):**
   $$\text{Manfaat\_Bersih} = \text{Manfaat\_Kotor} - \text{Total\_Biaya\_Thn1}$$
2. **ROI Tahun 1 (%):**
   $$\text{ROI (\%)} = \frac{\text{Manfaat\_Bersih}}{\text{Total\_Biaya\_Thn1}} \times 100\%$$
3. **Estimasi Balik Modal (*Payback*) — WAJIB Dibedakan Menurut Siklus Bayar:**
   - **Kasus 1 — Kontrak Tahunan (dibayar lunas di muka):**
     - Kas yang dikeluarkan di awal (`Investasi_Awal_Kas`) = `Biaya_SaaS_Tahunan + Biaya_Setup`.
     - $\text{Payback Kas (bulan)} = \dfrac{\text{Biaya\_SaaS\_Tahunan} + \text{Biaya\_Setup}}{\text{Manfaat\_Kotor} / 12}$ *(jika `Manfaat_Kotor > 0`)*.
     - Bila `Manfaat_Kotor <= 0` atau `Payback > 12 bulan` → tampilkan **`"Belum balik modal dalam 12 bulan"`** *(sertakan syarat menit/rupiah minimum agar impas)*.
   - **Kasus 2 — Bayar Bulanan (tidak bayar 12 bulan di muka):**
     - Pelanggan tidak mengeluarkan biaya 12 bulan di depan; evaluasi memakai **arus kas bersih bulanan** sesuai kaidah `BUS-03`:
       $$\text{Manfaat\_Bersih\_Bulanan} = \frac{\text{Manfaat\_Kotor}}{12} - \text{Biaya\_SaaS\_Bulanan}$$
     - Jika `Manfaat_Bersih_Bulanan < 0` → **`"Payback tidak tercapai (manfaat bulanan < biaya bulanan)"`**.
     - Jika `Manfaat_Bersih_Bulanan == 0` dan `Biaya_Setup == 0` → **`"Impas setiap bulan sejak bulan ke-1"`**.
     - Jika `Manfaat_Bersih_Bulanan > 0` dan `Biaya_Setup == 0` → **`"Arus kas bulanan positif sejak bulan ke-1 (tanpa biaya awal)"`**.
     - Jika `Manfaat_Bersih_Bulanan > 0` dan `Biaya_Setup > 0` → $\text{Payback Setup (bulan)} = \dfrac{\text{Biaya\_Setup}}{\text{Manfaat\_Bersih\_Bulanan}}$ *(tepat mengikuti rumus `BUS-03`: `Investasi Awal ÷ Manfaat Bersih`)*.
4. **Syarat Impas Sederhana (*Break-Even* dalam Menit per Kejadian):**
   $$\text{Menit Lebih Cepat Minimum agar Impas} = \frac{\text{Total\_Biaya\_Thn1}}{N_{\text{kejadian}} \times M_{\text{rugi/jam}}} \times 60$$

---

## 3. Contoh Simulasi Siap Pakai untuk UI & Penjelasan Juri

*Input Contoh Simulasi (bukan data survei):* **6 mesin** · `12 kejadian/tahun` · lama berhenti contoh `4 jam` · kerugian `Rp5.000.000/jam` · biaya setup `Rp0`:

### A. Skenario Kontrak Tahunan Pro (`Rp30.000.000/tahun` dibayar di muka)

| Asumsi Selesai Lebih Cepat / Kejadian | Jam Dihemat / Thn | Manfaat Kotor / Thn | Manfaat Bersih Thn 1 | Balik Modal Kas Kontrak | ROI Thn 1 |
| --- | :---: | ---: | ---: | :---: | :---: |
| **20 menit lebih cepat** | 4,0 jam | Rp20.000.000 | −Rp10.000.000 | Belum impas dlm 12 bln *(18,0 bln)* | −33,3% |
| **30 menit lebih cepat *(Titik Impas)*** | **6,0 jam** | **Rp30.000.000** | **Rp0 (Impas)** | **Sekitar 12 bulan** | **0,0%** |
| **36 menit lebih cepat** | **7,2 jam** | **Rp36.000.000** | **+Rp6.000.000** | **Sekitar 10 bulan** | **+20,0%** |
| **45 menit lebih cepat** | **9,0 jam** | **Rp45.000.000** | **+Rp15.000.000** | **Sekitar 8 bulan** | **+50,0%** |

### B. Skenario Bayar Bulanan Pro (`Rp3.000.000/bulan`, tanpa biaya awal)

| Asumsi Selesai Lebih Cepat / Kejadian | Manfaat Kotor / Bln | Biaya / Bln | Manfaat Bersih / Bln | Status Arus Kas Bulanan |
| --- | ---: | ---: | ---: | --- |
| **30 menit lebih cepat** | Rp2.500.000 | Rp3.000.000 | −Rp500.000 | Payback tidak tercapai (kurang Rp500 rb/bln; butuh ≥36 mnt) |
| **36 menit lebih cepat *(Titik Impas)*** | **Rp3.000.000** | **Rp3.000.000** | **Rp0** | **Impas setiap bulan sejak bulan ke-1** |
| **45 menit lebih cepat** | **Rp3.750.000** | **Rp3.000.000** | **+Rp750.000** | **Arus kas bulanan positif sejak bulan ke-1 (+25,0%)** |

> **Kalimat narasi ke juri:** *"Pada contoh simulasi pabrik dengan 12 gangguan setahun dan kerugian Rp5 juta/jam, mempercepat penyelesaian **30 menit per kejadian** sudah menghemat **Rp30 juta setahun** (menutup penuh biaya Pro tahunan). Jika lebih cepat **36 menit**, kas kontrak tahunan balik modal dalam **sekitar 10 bulan**—atau pada skema bayar bulanan tanpa biaya awal, langsung impas sejak bulan pertama."*

---

## 4. Snippet TypeScript Terverifikasi untuk Yafi (`FE-04`)

```ts
export interface RoiCalculatorInput {
  machines: number;                     // Wajib integer >= 1
  billingCycle: 'monthly' | 'annual';
  useProForSingleMachine?: boolean;     // Default false -> 1 mesin otomatis Free (Rp0)
  incidentsPerYear: number;             // Contoh default: 12 (>= 0)
  downtimeHoursPerIncident: number;     // Contoh default: 4 (batas atas validasi)
  lossPerHourIdr: number;               // Contoh default: 5_000_000 (margin kontribusi/jam)
  minutesSavedPerIncident: number;      // Contoh default: 36 (dibatasi <= downtimeHours * 60)
  wrongPartSavingsPerYearIdr?: number;  // Opsional, default 0
  staffTimeSavingsPerYearIdr?: number;  // Opsional, default 0
  setupCostIdr?: number;                // Opsional, default 0 (biaya awal/pelatihan)
}

export function calcSaasPlanIdr(
  machines: number,
  cycle: 'monthly' | 'annual',
  useProForSingle = false,
) {
  const safeMachines = Math.floor(machines);
  if (!Number.isFinite(safeMachines) || safeMachines < 1) {
    throw new Error('Jumlah mesin minimal 1 unit.');
  }
  if (safeMachines === 1 && !useProForSingle) {
    return {
      plan: 'Free (1 Mesin · 3 Bln Penuh, lalu Fitur Dasar)' as const,
      monthlyIdr: 0,
      annualIdr: 0,
      isFree: true,
    };
  }
  if (safeMachines <= 6) {
    return {
      plan: 'Pro' as const,
      monthlyIdr: 3_000_000,
      annualIdr: cycle === 'annual' ? 30_000_000 : 36_000_000,
      isFree: false,
    };
  }
  if (safeMachines <= 15) {
    const extra = safeMachines - 6;
    const monthlyIdr = 3_000_000 + extra * 350_000;
    const annualIdr =
      cycle === 'annual' ? 30_000_000 + extra * 3_500_000 : monthlyIdr * 12;
    return { plan: 'Pro + Add-on' as const, monthlyIdr, annualIdr, isFree: false };
  }
  if (safeMachines <= 20) {
    return {
      plan: 'Max' as const,
      monthlyIdr: 7_500_000,
      annualIdr: cycle === 'annual' ? 75_000_000 : 90_000_000,
      isFree: false,
    };
  }
  return { plan: 'Enterprise' as const, monthlyIdr: null, annualIdr: null, isFree: false };
}

export function calculateSoftwareRoi(input: RoiCalculatorInput) {
  const saas = calcSaasPlanIdr(
    input.machines,
    input.billingCycle,
    input.useProForSingleMachine,
  );
  if (saas.annualIdr === null || saas.monthlyIdr === null) {
    return { plan: saas.plan, customQuote: true as const };
  }

  const incidents = Math.max(0, input.incidentsPerYear);
  const lossPerHour = Math.max(0, input.lossPerHourIdr);
  const maxMinutes = Math.max(0, input.downtimeHoursPerIncident * 60);
  const clampedMinutes = Math.min(Math.max(0, input.minutesSavedPerIncident), maxMinutes);
  const hoursSavedPerYear = (incidents * clampedMinutes) / 60;

  const grossBenefitAnnual =
    hoursSavedPerYear * lossPerHour +
    Math.max(0, input.wrongPartSavingsPerYearIdr ?? 0) +
    Math.max(0, input.staffTimeSavingsPerYearIdr ?? 0);

  const setupCost = Math.max(0, input.setupCostIdr ?? 0);
  const totalCostYear1 = saas.annualIdr + setupCost;
  const netBenefitYear1 = grossBenefitAnnual - totalCostYear1;
  const monthlyGrossBenefit = grossBenefitAnnual / 12;

  let paybackLabel = 'Paket Free (Rp0 biaya langganan)';
  let paybackMonths: number | null = 0;

  if (totalCostYear1 > 0) {
    if (input.billingCycle === 'annual') {
      // Kontrak tahunan dibayar di muka: hitung berapa bulan sampai kas di muka kembali
      if (monthlyGrossBenefit <= 0) {
        paybackMonths = null;
        paybackLabel = 'Payback tidak tercapai pada asumsi ini';
      } else {
        paybackMonths = totalCostYear1 / monthlyGrossBenefit;
        paybackLabel =
          paybackMonths <= 12
            ? `Balik modal kas kontrak sekitar ${paybackMonths.toFixed(1)} bulan`
            : `Belum impas dalam 12 bulan (~${paybackMonths.toFixed(1)} bulan)`;
      }
    } else {
      // Bayar bulanan: tidak ada pembayaran 12 bulan di muka -> cek manfaat bersih bulanan (kaidah BUS-03)
      const monthlyNetBenefit = monthlyGrossBenefit - saas.monthlyIdr;
      if (monthlyNetBenefit < 0) {
        paybackMonths = null;
        paybackLabel = 'Payback tidak tercapai (manfaat bulanan < biaya bulanan)';
      } else if (setupCost === 0) {
        paybackMonths = monthlyNetBenefit === 0 ? 1 : 0;
        paybackLabel =
          monthlyNetBenefit === 0
            ? 'Impas setiap bulan sejak bulan ke-1'
            : 'Arus kas bulanan positif sejak bulan ke-1 (tanpa biaya awal)';
      } else if (monthlyNetBenefit === 0) {
        paybackMonths = null;
        paybackLabel = 'Payback biaya awal tidak tercapai (manfaat bersih bulanan = Rp0)';
      } else {
        paybackMonths = setupCost / monthlyNetBenefit;
        paybackLabel = `Balik modal biaya awal sekitar ${paybackMonths.toFixed(1)} bulan`;
      }
    }
  }

  const breakEvenMinutesPerIncident =
    incidents > 0 && lossPerHour > 0
      ? (totalCostYear1 / (incidents * lossPerHour)) * 60
      : null;

  return {
    plan: saas.plan,
    customQuote: false as const,
    clampedMinutes,
    hoursSavedPerYear,
    grossBenefitAnnual,
    totalCostYear1,
    netBenefitYear1,
    roiPct: totalCostYear1 > 0 ? (netBenefitYear1 / totalCostYear1) * 100 : null,
    paybackMonths,
    paybackLabel,
    breakEvenMinutesPerIncident,
  };
}
```

---

## 5. Checklist Copy & Disclaimer Wajib di Landing Page (`FE-04`)
- **Nama brand tunggal:** **ManualMechanic** (tanpa `v2`).
- **Status IoT di halaman publik:** Tulis **"Integrasi Sensor IoT: Tahap Berikutnya (Roadmap Pilot)"** tanpa nominal harga perangkat keras.
- **Label angka default kalkulator:** Cantumkan *"Contoh simulasi (bukan hasil survei) — ubah angka sesuai kondisi pabrik Anda. Hasil merupakan estimasi matematis, bukan jaminan penghematan aktual."*
- **Batas paket:** Tulis tegas **Free (1 mesin selamanya · 3 bulan pertama fitur penuh)**, **Pro (6 mesin + add-on s.d. 15)**, **Max (hingga 20 mesin — tanpa kata "Unlimited")**, dan **Enterprise (>20 mesin)**.
- **Email Form "Minta Demo":** status sementara **`TBD`**.
