# Pemetaan Fitur ML → Sensor Sumber → Objek 3D → Target Prediksi

Sumber kontrak fitur: [`ml/data.py`](../ml/data.py) dan [`ml/app.py`](../ml/app.py) — dataset UCI *Condition Monitoring of Hydraulic Systems*.
- **Jumlah sensor sumber:** **17 sensor** (`PS1`–`PS6`, `EPS1`, `FS1`–`FS2`, `TS1`–`TS4`, `VS1`, `CE`, `CP`, `SE`).
- **Jumlah fitur input model:** **34 fitur** (`<SENSOR>_mean`, `<SENSOR>_std` untuk masing-masing dari 17 sensor).
- **Statistik turunan (`mean`, `std`):** ditampilkan di panel detail sensor masing-masing, bukan sebagai objek 3D terpisah.
- **Target prediksi model (`ml/app.py`):**
  1. `cooler` — Pendingin oli (`levels: [100, 20, 3]`)
  2. `valve` — Katup proporsional (`levels: [100, 90, 80, 73]`)
  3. `pump` — Pompa / kebocoran internal (`levels: [0, 1, 2]`)
  4. `accumulator` — Akumulator hidrolik (`levels: [130, 115, 100, 90]`)
  5. `anomaly` — Isolation Forest di atas 34 fitur (`score`, `threshold`, `is_anomaly`)
- **Fitur yang tidak dapat dipetakan:** **0 (semua 34 fitur / 17 sensor terpetakan lengkap)**. Sensor virtual/terhitung (`CE`, `CP`, `SE`) ditandai `virtual: true` dan direpresentasikan sebagai modul telemetri/probe pada pendingin dan panel kontrol.

---

## Tabel Pemetaan 34 Fitur ML (17 Sensor)

| No | Fitur ML (Input Model) | Sensor Sumber | Objek Mesh 3D | Tipe | Satuan | Titik Pemasangan Sirkuit | Target Prediksi Terkait |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `PS1_mean`, `PS1_std` | `PS1` | `sensor_PS1` | Fisik | `bar` | Saluran keluaran pompa menuju manifold katup | `pump`, `valve`, `accumulator`, `anomaly` |
| 2 | `PS2_mean`, `PS2_std` | `PS2` | `sensor_PS2` | Fisik | `bar` | Port A/B sisi kerja katup proporsional | `valve`, `pump`, `anomaly` |
| 3 | `PS3_mean`, `PS3_std` | `PS3` | `sensor_PS3` | Fisik | `bar` | Jalur balik (*return line*) sebelum pendingin | `valve`, `cooler`, `anomaly` |
| 4 | `PS4_mean`, `PS4_std` | `PS4` | `sensor_PS4` | Fisik | `bar` | Jalur akumulator / *charge pressure* | `accumulator`, `valve`, `anomaly` |
| 5 | `PS5_mean`, `PS5_std` | `PS5` | `sensor_PS5` | Fisik | `bar` | Manifold tekanan rendah / jalur pendingin | `cooler`, `accumulator`, `anomaly` |
| 6 | `PS6_mean`, `PS6_std` | `PS6` | `sensor_PS6` | Fisik | `bar` | Saluran hisap/tangki dekat filter | `pump`, `cooler`, `anomaly` |
| 7 | `EPS1_mean`, `EPS1_std` | `EPS1` | `sensor_EPS1` | Fisik | `W` | Terminal daya motor listrik penggerak pompa | `pump`, `anomaly` |
| 8 | `FS1_mean`, `FS1_std` | `FS1` | `sensor_FS1` | Fisik | `L/mnt` | Saluran debit utama (*flow meter* pompa→katup) | `pump`, `valve`, `anomaly` |
| 9 | `FS2_mean`, `FS2_std` | `FS2` | `sensor_FS2` | Fisik | `L/mnt` | Saluran aliran sirkuit pendingin (*cooler loop*) | `cooler`, `anomaly` |
| 10 | `TS1_mean`, `TS1_std` | `TS1` | `sensor_TS1` | Fisik | `°C` | Sisi masuk (*inlet*) pendingin oli | `cooler`, `pump`, `anomaly` |
| 11 | `TS2_mean`, `TS2_std` | `TS2` | `sensor_TS2` | Fisik | `°C` | Sisi keluar (*outlet*) pendingin oli | `cooler`, `anomaly` |
| 12 | `TS3_mean`, `TS3_std` | `TS3` | `sensor_TS3` | Fisik | `°C` | Bodi rumah pompa / jalur drain | `pump`, `cooler`, `anomaly` |
| 13 | `TS4_mean`, `TS4_std` | `TS4` | `sensor_TS4` | Fisik | `°C` | Dinding tangki reservoir oli | `cooler`, `anomaly` |
| 14 | `VS1_mean`, `VS1_std` | `VS1` | `sensor_VS1` | Fisik | `mm/s` | Akselerometer pada rumah pompa & kopling | `pump`, `anomaly` |
| 15 | `CE_mean`, `CE_std` | `CE` | `sensor_CE` | Virtual (modul telemetri) | `%` | Modul efisiensi termal pada pendingin oli | `cooler`, `anomaly` |
| 16 | `CP_mean`, `CP_std` | `CP` | `sensor_CP` | Virtual (modul telemetri) | `kW` | Modul daya pendinginan pada manifold pendingin | `cooler`, `anomaly` |
| 17 | `SE_mean`, `SE_std` | `SE` | `sensor_SE` | Virtual (modul telemetri) | `%` | Modul faktor efisiensi sistem pada kabinet kontrol | `pump`, `valve`, `cooler`, `accumulator`, `anomaly` |

---

## Tabel Komponen & Sparepart Mekanik 3D (`hydraulic-unit-detailed.glb`)

| ID Mesh 3D | Nama Komponen / Sparepart | Peran Visual & Status | Target Prediksi ML |
| --- | --- | --- | --- |
| `casing_shell_left` | Pelindung / Casing Kiri | Terbelah saat fase `opening`, netral | `null` (netral) |
| `casing_shell_right` | Pelindung / Casing Kanan | Terbelah saat fase `opening`, netral | `null` (netral) |
| `reservoir_cover` | Tutup Tangki Reservoir | Terangkat saat fase `opening`, netral | `null` (netral) |
| `part_reservoir_base` | Rangka & Tangki Reservoir | Basis unit dengan *sight glass* oli | `null` (netral) |
| `comp_pump` | Pompa Hidrolik Utama (housing, flange, baut, impeller/gear) | Warna status dari output ML `pump` | `pump` |
| `comp_valve` | Katup Proporsional 4/3 (manifold, solenoid, spool, pegas) | Warna status dari output ML `valve` | `valve` |
| `comp_cooler` | Pendingin Oli (bodi, sirip instanced, port) | Warna status dari output ML `cooler` | `cooler` |
| `comp_accumulator` | Akumulator Hidrolik (tabung cutaway, bladder, katup N2) | Warna status dari output ML `accumulator` | `accumulator` |
| `part_motor` | Motor Listrik & Terminal Box | Netral (tanpa prediksi komponen tersendiri) | `null` (netral) |
| `part_coupling` | Kopling Poros Motor-Pompa | Netral | `null` (netral) |
| `part_filter` | Filter Oli Hidrolik | Netral | `null` (netral) |
| `part_piping` | Pipa, Selang & Port Sirkuit | Netral | `null` (netral) |
