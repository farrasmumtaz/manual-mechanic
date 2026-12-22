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
  power_vibration: 'Daya dan getaran (2)',
  virtual: 'Hasil hitungan (3)',
  all: 'Semua sensor (17)',
};

/** Starting camera height above the floor, in degrees. */
export const DEFAULT_TILT = Math.atan2(12, Math.hypot(10, 12)) * 180 / Math.PI;
/** Lower than this, the machines on the factory floor hide each other. */
export const MIN_OVERVIEW_TILT = 15;

export const EXPLODED_BOUNDS = {
  centerY: 1.52,
  width: 4.0,
  height: 2.85,
  depth: 3.8,
} as const;

export const PARTS_3D: readonly Part3DConfig[] = [
  // Splitting casing / reservoir cover (animate in 'opening' phase)
  { id: 'casing_shell_left', label: 'Pelindung kiri', role: 'shell', mlTarget: null, explodeOffset: [0, -0.08, 1.65], staggerIndex: 0 },
  { id: 'casing_shell_right', label: 'Pelindung kanan', role: 'shell', mlTarget: null, explodeOffset: [0, -0.08, -1.65], staggerIndex: 0 },
  { id: 'reservoir_cover', label: 'Tutup tangki oli', role: 'shell', mlTarget: null, explodeOffset: [-0.20, 0.55, 1.15], staggerIndex: 0 },

  // Base frame (stays anchored)
  { id: 'part_reservoir_base', label: 'Rangka dan tangki oli', role: 'neutral', mlTarget: null, explodeOffset: [0, 0, 0], staggerIndex: 0 },

  // 4 ML-predicted main sparepart assemblies (staggered along assembly axes)
  { id: 'comp_pump', label: 'Pompa hidrolik', role: 'component', mlTarget: 'pump', assetComponentKey: 'pump', explodeOffset: [-0.25, 1.42, 0.72], staggerIndex: 1 },
  { id: 'comp_valve', label: 'Katup proporsional', role: 'component', mlTarget: 'valve', assetComponentKey: 'valve', explodeOffset: [1.18, 1.52, 0.65], staggerIndex: 2 },
  { id: 'comp_cooler', label: 'Pendingin oli', role: 'component', mlTarget: 'cooler', assetComponentKey: 'cooler', explodeOffset: [-1.05, 1.38, -1.05], staggerIndex: 3 },
  { id: 'comp_accumulator', label: 'Akumulator', role: 'component', mlTarget: 'accumulator', assetComponentKey: 'accumulator', explodeOffset: [1.15, 1.45, -1.02], staggerIndex: 4 },

  // Neutral auxiliary mechanical parts (no dedicated ML component prediction -> always neutral color)
  { id: 'part_motor', label: 'Motor listrik', role: 'neutral', mlTarget: null, explodeOffset: [-1.18, 0.72, 0.0], staggerIndex: 5 },
  { id: 'part_coupling', label: 'Kopling motor ke pompa', role: 'neutral', mlTarget: null, explodeOffset: [-0.62, 0.88, 0.28], staggerIndex: 6 },
  { id: 'part_filter', label: 'Filter oli', role: 'neutral', mlTarget: null, explodeOffset: [-1.02, 0.62, 0.92], staggerIndex: 7 },
  { id: 'part_piping', label: 'Pipa dan selang', role: 'neutral', mlTarget: null, explodeOffset: [0.05, 0.48, 0.0], staggerIndex: 8 },
];

/** Exact 1-to-1 registry of all 17 UCI hydraulic sensors (34 ML features: mean + std). */
export const SENSORS_3D: readonly Sensor3DConfig[] = [
  { id: 'sensor_PS1', key: 'PS1', label: 'Tekanan keluaran pompa (PS1)', unit: 'bar', features: ['PS1_mean', 'PS1_std'], virtual: false, group: 'pressure', targets: ['pump', 'valve', 'accumulator', 'anomaly'], mountPoint: 'Saluran keluar pompa', explodeOffset: [0.18, 2.02, 0.55], staggerIndex: 2 },
  { id: 'sensor_PS2', key: 'PS2', label: 'Tekanan katup (PS2)', unit: 'bar', features: ['PS2_mean', 'PS2_std'], virtual: false, group: 'pressure', targets: ['valve', 'pump', 'anomaly'], mountPoint: 'Sisi kerja katup', explodeOffset: [1.45, 2.15, 0.85], staggerIndex: 3 },
  { id: 'sensor_PS3', key: 'PS3', label: 'Tekanan jalur balik (PS3)', unit: 'bar', features: ['PS3_mean', 'PS3_std'], virtual: false, group: 'pressure', targets: ['valve', 'cooler', 'anomaly'], mountPoint: 'Jalur balik sebelum pendingin', explodeOffset: [0.55, 1.88, -0.45], staggerIndex: 4 },
  { id: 'sensor_PS4', key: 'PS4', label: 'Tekanan akumulator (PS4)', unit: 'bar', features: ['PS4_mean', 'PS4_std'], virtual: false, group: 'pressure', targets: ['accumulator', 'valve', 'anomaly'], mountPoint: 'Jalur pengisian akumulator', explodeOffset: [1.52, 1.98, -0.82], staggerIndex: 4 },
  { id: 'sensor_PS5', key: 'PS5', label: 'Tekanan saluran pendingin (PS5)', unit: 'bar', features: ['PS5_mean', 'PS5_std'], virtual: false, group: 'pressure', targets: ['cooler', 'accumulator', 'anomaly'], mountPoint: 'Saluran tekanan rendah di pendingin', explodeOffset: [-0.45, 1.98, -1.25], staggerIndex: 5 },
  { id: 'sensor_PS6', key: 'PS6', label: 'Tekanan saluran hisap (PS6)', unit: 'bar', features: ['PS6_mean', 'PS6_std'], virtual: false, group: 'pressure', targets: ['pump', 'cooler', 'anomaly'], mountPoint: 'Saluran hisap dekat filter', explodeOffset: [-1.18, 1.32, 1.18], staggerIndex: 5 },

  { id: 'sensor_EPS1', key: 'EPS1', label: 'Daya motor (EPS1)', unit: 'W', features: ['EPS1_mean', 'EPS1_std'], virtual: false, group: 'power_vibration', targets: ['pump', 'anomaly'], mountPoint: 'Terminal daya motor listrik', explodeOffset: [-1.48, 1.38, 0.12], staggerIndex: 5 },
  { id: 'sensor_VS1', key: 'VS1', label: 'Getaran pompa (VS1)', unit: 'mm/s', features: ['VS1_mean', 'VS1_std'], virtual: false, group: 'power_vibration', targets: ['pump', 'anomaly'], mountPoint: 'Rumah pompa dan kopling', explodeOffset: [-0.35, 2.02, -0.32], staggerIndex: 2 },

  { id: 'sensor_FS1', key: 'FS1', label: 'Aliran oli utama (FS1)', unit: 'L/mnt', features: ['FS1_mean', 'FS1_std'], virtual: false, group: 'flow', targets: ['pump', 'valve', 'anomaly'], mountPoint: 'Saluran dari pompa ke katup', explodeOffset: [0.68, 1.95, 1.05], staggerIndex: 3 },
  { id: 'sensor_FS2', key: 'FS2', label: 'Aliran oli pendingin (FS2)', unit: 'L/mnt', features: ['FS2_mean', 'FS2_std'], virtual: false, group: 'flow', targets: ['cooler', 'anomaly'], mountPoint: 'Sirkuit aliran pendingin oli', explodeOffset: [-1.38, 2.02, -1.05], staggerIndex: 4 },

  { id: 'sensor_TS1', key: 'TS1', label: 'Suhu masuk pendingin (TS1)', unit: '°C', features: ['TS1_mean', 'TS1_std'], virtual: false, group: 'temperature', targets: ['cooler', 'pump', 'anomaly'], mountPoint: 'Sisi masuk pendingin oli', explodeOffset: [-1.52, 1.72, -0.65], staggerIndex: 4 },
  { id: 'sensor_TS2', key: 'TS2', label: 'Suhu keluar pendingin (TS2)', unit: '°C', features: ['TS2_mean', 'TS2_std'], virtual: false, group: 'temperature', targets: ['cooler', 'anomaly'], mountPoint: 'Sisi keluar pendingin oli', explodeOffset: [-0.62, 1.85, -1.45], staggerIndex: 4 },
  { id: 'sensor_TS3', key: 'TS3', label: 'Suhu badan pompa (TS3)', unit: '°C', features: ['TS3_mean', 'TS3_std'], virtual: false, group: 'temperature', targets: ['pump', 'cooler', 'anomaly'], mountPoint: 'Rumah pompa, dekat saluran buang', explodeOffset: [-0.35, 1.88, 1.18], staggerIndex: 3 },
  { id: 'sensor_TS4', key: 'TS4', label: 'Suhu tangki oli (TS4)', unit: '°C', features: ['TS4_mean', 'TS4_std'], virtual: false, group: 'temperature', targets: ['cooler', 'anomaly'], mountPoint: 'Dinding tangki oli', explodeOffset: [-1.42, 1.08, -0.35], staggerIndex: 6 },

  { id: 'sensor_CE', key: 'CE', label: 'Efisiensi pendingin (CE)', unit: '%', features: ['CE_mean', 'CE_std'], virtual: true, group: 'virtual', targets: ['cooler', 'anomaly'], mountPoint: 'Dihitung dari sensor lain', explodeOffset: [-1.05, 2.15, -1.45], staggerIndex: 6 },
  { id: 'sensor_CP', key: 'CP', label: 'Daya pendingin (CP)', unit: 'kW', features: ['CP_mean', 'CP_std'], virtual: true, group: 'virtual', targets: ['cooler', 'anomaly'], mountPoint: 'Dihitung dari sensor lain', explodeOffset: [-0.15, 2.18, -1.42], staggerIndex: 6 },
  { id: 'sensor_SE', key: 'SE', label: 'Efisiensi mesin (SE)', unit: '%', features: ['SE_mean', 'SE_std'], virtual: true, group: 'virtual', targets: ['pump', 'valve', 'cooler', 'accumulator', 'anomaly'], mountPoint: 'Dihitung dari sensor lain', explodeOffset: [-1.52, 1.65, 0.65], staggerIndex: 7 },
];

export const ALL_ML_FEATURES_EXPECTED: readonly string[] = SENSORS_3D.flatMap((s) => s.features);
