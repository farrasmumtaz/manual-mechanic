export type MlComponentTarget = 'pump' | 'valve' | 'cooler' | 'accumulator';
export type MlTarget = MlComponentTarget | 'anomaly';
export type SensorGroup = 'pressure' | 'flow' | 'temperature' | 'power_vibration' | 'virtual';

export interface Sensor3DConfig {
  readonly id: `sensor_${string}`;
  readonly key: string;
  readonly label: string;
  readonly unit: string;
  readonly features: readonly [string, string];
  readonly virtual: boolean;
  readonly group: SensorGroup;
  readonly targets: readonly MlTarget[];
  readonly mountPoint: string;
  readonly explodeOffset: readonly [number, number, number];
  readonly staggerIndex: number;
}

export interface Part3DConfig {
  readonly id: string;
  readonly label: string;
  readonly role: 'shell' | 'component' | 'neutral';
  readonly mlTarget: MlComponentTarget | null;
  readonly assetComponentKey?: MlComponentTarget;
  readonly explodeOffset: readonly [number, number, number];
  readonly staggerIndex: number;
}

export const SENSOR_GROUP_LABELS: Record<SensorGroup | 'all', string> = {
  pressure: 'Tekanan (6)',
  temperature: 'Suhu (4)',
  flow: 'Aliran (2)',
  power_vibration: 'Daya & Getaran (2)',
  virtual: 'Virtual ML (3)',
  all: 'Semua Sensor (17)',
};

export const PARTS_3D: readonly Part3DConfig[] = [
  // Splitting casing / reservoir cover (animate in 'opening' phase)
  { id: 'casing_shell_left', label: 'Casing Pelindung Kiri', role: 'shell', mlTarget: null, explodeOffset: [0, 0, 0.85], staggerIndex: 0 },
  { id: 'casing_shell_right', label: 'Casing Pelindung Kanan', role: 'shell', mlTarget: null, explodeOffset: [0, 0, -0.85], staggerIndex: 0 },
  { id: 'reservoir_cover', label: 'Tutup Tangki Reservoir', role: 'shell', mlTarget: null, explodeOffset: [0, 0.42, 0], staggerIndex: 0 },

  // Base frame (stays anchored)
  { id: 'part_reservoir_base', label: 'Rangka & Tangki Reservoir', role: 'neutral', mlTarget: null, explodeOffset: [0, 0, 0], staggerIndex: 0 },

  // 4 ML-predicted main sparepart assemblies (staggered along assembly axes)
  { id: 'comp_pump', label: 'Pompa Hidrolik (Impeller & Flange)', role: 'component', mlTarget: 'pump', assetComponentKey: 'pump', explodeOffset: [-0.25, 0.95, 0.55], staggerIndex: 1 },
  { id: 'comp_valve', label: 'Katup Proporsional (Spool & Pegas)', role: 'component', mlTarget: 'valve', assetComponentKey: 'valve', explodeOffset: [0.85, 1.05, 0.45], staggerIndex: 2 },
  { id: 'comp_cooler', label: 'Pendingin Oli (Sirip & Port)', role: 'component', mlTarget: 'cooler', assetComponentKey: 'cooler', explodeOffset: [-0.75, 0.90, -0.80], staggerIndex: 3 },
  { id: 'comp_accumulator', label: 'Akumulator (Bladder & Katup N2)', role: 'component', mlTarget: 'accumulator', assetComponentKey: 'accumulator', explodeOffset: [0.85, 0.95, -0.75], staggerIndex: 4 },

  // Neutral auxiliary mechanical parts (no dedicated ML component prediction -> always neutral color)
  { id: 'part_motor', label: 'Motor Listrik Penggerak', role: 'neutral', mlTarget: null, explodeOffset: [-0.85, 0.45, 0], staggerIndex: 5 },
  { id: 'part_coupling', label: 'Kopling Poros Motor-Pompa', role: 'neutral', mlTarget: null, explodeOffset: [-0.45, 0.55, 0.15], staggerIndex: 6 },
  { id: 'part_filter', label: 'Filter Oli Hidrolik', role: 'neutral', mlTarget: null, explodeOffset: [-0.70, 0.45, 0.65], staggerIndex: 7 },
  { id: 'part_piping', label: 'Pipa & Selang Sirkuit', role: 'neutral', mlTarget: null, explodeOffset: [0, 0.28, 0], staggerIndex: 8 },
];

/** Exact 1-to-1 registry of all 17 UCI hydraulic sensors (34 ML features: mean + std). */
export const SENSORS_3D: readonly Sensor3DConfig[] = [
  { id: 'sensor_PS1', key: 'PS1', label: 'Tekanan PS1 (Keluaran Pompa)', unit: 'bar', features: ['PS1_mean', 'PS1_std'], virtual: false, group: 'pressure', targets: ['pump', 'valve', 'accumulator', 'anomaly'], mountPoint: 'Saluran keluaran pompa menuju manifold', explodeOffset: [0.15, 1.35, 0.40], staggerIndex: 2 },
  { id: 'sensor_PS2', key: 'PS2', label: 'Tekanan PS2 (Sisi Kerja Katup)', unit: 'bar', features: ['PS2_mean', 'PS2_std'], virtual: false, group: 'pressure', targets: ['valve', 'pump', 'anomaly'], mountPoint: 'Port kerja katup proporsional', explodeOffset: [0.95, 1.45, 0.55], staggerIndex: 3 },
  { id: 'sensor_PS3', key: 'PS3', label: 'Tekanan PS3 (Jalur Balik)', unit: 'bar', features: ['PS3_mean', 'PS3_std'], virtual: false, group: 'pressure', targets: ['valve', 'cooler', 'anomaly'], mountPoint: 'Jalur balik sebelum pendingin', explodeOffset: [0.35, 1.25, -0.35], staggerIndex: 4 },
  { id: 'sensor_PS4', key: 'PS4', label: 'Tekanan PS4 (Akumulator)', unit: 'bar', features: ['PS4_mean', 'PS4_std'], virtual: false, group: 'pressure', targets: ['accumulator', 'valve', 'anomaly'], mountPoint: 'Jalur charge akumulator', explodeOffset: [1.05, 1.30, -0.55], staggerIndex: 4 },
  { id: 'sensor_PS5', key: 'PS5', label: 'Tekanan PS5 (Manifold Pendingin)', unit: 'bar', features: ['PS5_mean', 'PS5_std'], virtual: false, group: 'pressure', targets: ['cooler', 'accumulator', 'anomaly'], mountPoint: 'Manifold tekanan rendah pendingin', explodeOffset: [-0.35, 1.30, -0.85], staggerIndex: 5 },
  { id: 'sensor_PS6', key: 'PS6', label: 'Tekanan PS6 (Saluran Hisap)', unit: 'bar', features: ['PS6_mean', 'PS6_std'], virtual: false, group: 'pressure', targets: ['pump', 'cooler', 'anomaly'], mountPoint: 'Saluran hisap dekat filter', explodeOffset: [-0.85, 0.95, 0.85], staggerIndex: 5 },

  { id: 'sensor_EPS1', key: 'EPS1', label: 'Daya Motor EPS1', unit: 'W', features: ['EPS1_mean', 'EPS1_std'], virtual: false, group: 'power_vibration', targets: ['pump', 'anomaly'], mountPoint: 'Terminal daya motor listrik', explodeOffset: [-1.05, 0.95, 0.10], staggerIndex: 5 },
  { id: 'sensor_VS1', key: 'VS1', label: 'Getaran VS1 (Pompa & Kopling)', unit: 'mm/s', features: ['VS1_mean', 'VS1_std'], virtual: false, group: 'power_vibration', targets: ['pump', 'anomaly'], mountPoint: 'Rumah pompa & kopling', explodeOffset: [-0.25, 1.35, -0.25], staggerIndex: 2 },

  { id: 'sensor_FS1', key: 'FS1', label: 'Debit FS1 (Aliran Utama)', unit: 'L/mnt', features: ['FS1_mean', 'FS1_std'], virtual: false, group: 'flow', targets: ['pump', 'valve', 'anomaly'], mountPoint: 'Saluran debit pompa→katup', explodeOffset: [0.45, 1.30, 0.75], staggerIndex: 3 },
  { id: 'sensor_FS2', key: 'FS2', label: 'Debit FS2 (Sirkuit Pendingin)', unit: 'L/mnt', features: ['FS2_mean', 'FS2_std'], virtual: false, group: 'flow', targets: ['cooler', 'anomaly'], mountPoint: 'Sirkuit aliran pendingin oli', explodeOffset: [-0.95, 1.35, -0.75], staggerIndex: 4 },

  { id: 'sensor_TS1', key: 'TS1', label: 'Suhu TS1 (Inlet Pendingin)', unit: '°C', features: ['TS1_mean', 'TS1_std'], virtual: false, group: 'temperature', targets: ['cooler', 'pump', 'anomaly'], mountPoint: 'Sisi masuk pendingin oli', explodeOffset: [-1.15, 1.15, -0.45], staggerIndex: 4 },
  { id: 'sensor_TS2', key: 'TS2', label: 'Suhu TS2 (Outlet Pendingin)', unit: '°C', features: ['TS2_mean', 'TS2_std'], virtual: false, group: 'temperature', targets: ['cooler', 'anomaly'], mountPoint: 'Sisi keluar pendingin oli', explodeOffset: [-0.45, 1.25, -1.05], staggerIndex: 4 },
  { id: 'sensor_TS3', key: 'TS3', label: 'Suhu TS3 (Bodi Pompa)', unit: '°C', features: ['TS3_mean', 'TS3_std'], virtual: false, group: 'temperature', targets: ['pump', 'cooler', 'anomaly'], mountPoint: 'Rumah pompa / jalur drain', explodeOffset: [-0.25, 1.25, 0.85], staggerIndex: 3 },
  { id: 'sensor_TS4', key: 'TS4', label: 'Suhu TS4 (Tangki Oli)', unit: '°C', features: ['TS4_mean', 'TS4_std'], virtual: false, group: 'temperature', targets: ['cooler', 'anomaly'], mountPoint: 'Dinding tangki reservoir', explodeOffset: [-1.05, 0.75, -0.25], staggerIndex: 6 },

  { id: 'sensor_CE', key: 'CE', label: 'Efisiensi Pendingin CE (Virtual)', unit: '%', features: ['CE_mean', 'CE_std'], virtual: true, group: 'virtual', targets: ['cooler', 'anomaly'], mountPoint: 'Modul telemetri efisiensi termal pendingin', explodeOffset: [-0.75, 1.45, -1.05], staggerIndex: 6 },
  { id: 'sensor_CP', key: 'CP', label: 'Daya Pendingin CP (Virtual)', unit: 'kW', features: ['CP_mean', 'CP_std'], virtual: true, group: 'virtual', targets: ['cooler', 'anomaly'], mountPoint: 'Modul telemetri daya pendinginan', explodeOffset: [-0.15, 1.45, -1.05], staggerIndex: 6 },
  { id: 'sensor_SE', key: 'SE', label: 'Faktor Efisiensi SE (Virtual)', unit: '%', features: ['SE_mean', 'SE_std'], virtual: true, group: 'virtual', targets: ['pump', 'valve', 'cooler', 'accumulator', 'anomaly'], mountPoint: 'Modul telemetri efisiensi sistem', explodeOffset: [-1.15, 1.15, 0.45], staggerIndex: 7 },
];

export const ALL_ML_FEATURES_EXPECTED: readonly string[] = SENSORS_3D.flatMap((s) => s.features);
