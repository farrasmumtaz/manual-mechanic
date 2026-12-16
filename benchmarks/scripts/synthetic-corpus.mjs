import * as fs from 'node:fs';
import * as path from 'node:path';

/** Deterministic PRNG (Mulberry32) so synthetic corpora are 100% reproducible. */
export function createRng(seed = 20261215) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COMPONENTS = [
  ['pump', 'Pompa Hidrolik Utama', 'PGH-3X', 'RE 10227-B', 'SK-AX75-VIT'],
  ['valve', 'Katup Proporsional 4/3', '4WREE', 'RE 29061', 'COIL-PR24-75'],
  ['cooler', 'Pendingin Oli Hidrolik', 'ABUKG-4X', 'RE 50125', 'CLR-FIN-75'],
  ['accumulator', 'Akumulator Bladder', 'HAB-4X', 'RE 50170-B', 'ACC-BLD-10L'],
  ['filter', 'Filter Oli Hisap', '10P', 'RE 51400', 'FLT-HYD-10M'],
];

const SYMPTOMS = [
  'tekanan keluaran PS1 turun drastis disertai fluktuasi debit FS1',
  'suhu oli TS1 dan TS2 meningkat di atas 65°C sehingga efisiensi termal CE menurun',
  'getaran mekanis VS1 pada kopling dan rumah pompa melampaui ambang batas',
  'respons aktuator katup lambat pada tekanan kerja PS2 tinggi',
  'denyut tekanan akumulator PS4 membesar akibat penurunan pre-charge nitrogen',
  'daya motor listrik EPS1 melonjak saat beban puncak siklus press',
  'aliran balik PS3 tertahan oleh kontaminasi partikel pada saluran balik',
  'suara kavitasi terdengar di sisi hisap tangki reservoir ketika viskositas naik',
];

const ACTIONS = [
  'lakukan LOTO, lepaskan tekanan sisa, lalu periksa kekencangan flange dan seal',
  'bersihkan sirip pendingin dengan udara bertekanan rendah dan cek aliran FS2',
  'uji kumparan solenoid 24VDC serta periksa kebebasan gerak spool katup',
  'ukur tekanan pre-charge nitrogen 99.99% menggunakan alat uji sesuai prosedur',
  'ganti elemen filter 10µm dan ambil sampel oli ISO VG 46 untuk uji kontaminasi',
  'periksa kelurusan kopling motor-pompa dan ganti bantalan bila getaran berlanjut',
];

const ENGLISH_NOTES = [
  'Verify hydraulic circuit depressurization before loosening high-pressure fittings.',
  'Inspect bladder integrity and gas valve cap tightness during scheduled maintenance.',
  'Monitor oil cleanliness class and thermal exchange efficiency under continuous load.',
  'Confirm part number compatibility with verified asset configuration before procurement.',
];

const EXTRA_VOCAB = [
  'viskositas', 'kavitasi', 'aeration', 'manifold', 'solenoid', 'bladder', 'nitrogen',
  'diaphragm', 'impeller', 'strainer', 'baffle', 'thermostat', 'bypass', 'relief',
  'throttling', 'orifice', 'viscosity', 'cavitation', 'contamination', 'permeation',
  'seal', 'oring', 'flange', 'coupling', 'bearing', 'pressure', 'temperature', 'flow',
  'vibration', 'efficiency', 'calibration', 'commissioning', 'decommissioning',
];

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

/**
 * Generates a realistic, deterministic synthetic corpus directory (with markdown manuals)
 * and controlled history rows summing to `targetChunks`.
 * Avoids naive 1-chunk duplication by varying components, faults, vocab, and paragraph length.
 */
export function writeSyntheticCorpus(outDir, targetChunks, seed = 20261215) {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const rng = createRng(seed);
  const manualTarget = Math.max(1, Math.round(targetChunks * 0.85));
  const historyTarget = Math.max(0, targetChunks - manualTarget);

  const chunksPerFile = 25;
  const numFiles = Math.ceil(manualTarget / chunksPerFile);
  let remaining = manualTarget;

  for (let fIdx = 0; fIdx < numFiles; fIdx++) {
    const comp = COMPONENTS[fIdx % COMPONENTS.length];
    const [compKey, compName, model, docNo, partNo] = comp;
    const isSpecific = fIdx % 5 === 4;
    const fileBase = `synth_${String(fIdx + 1).padStart(4, '0')}_${compKey}`;
    const lines = [`# Manual Sintetis ${compName} (${model}) Seri ${fIdx + 1}`, ''];
    const locations = {};

    const countInFile = Math.min(chunksPerFile, remaining);
    for (let sIdx = 0; sIdx < countInFile; sIdx++) {
      const secNo = `${fIdx + 1}.${sIdx + 1}`;
      const sym = pick(rng, SYMPTOMS);
      const act = pick(rng, ACTIONS);
      const en = pick(rng, ENGLISH_NOTES);
      const v1 = pick(rng, EXTRA_VOCAB);
      const v2 = pick(rng, EXTRA_VOCAB);
      const v3 = pick(rng, EXTRA_VOCAB);
      const pressureBar = 80 + Math.floor(rng() * 180);
      const tempC = 42 + Math.floor(rng() * 35);
      const heading = `${secNo} Pemeriksaan ${compName} Kasus ${v1}-${sIdx + 1}`;
      lines.push(`## ${heading}`);
      lines.push(
        `Pada unit ${model} (${docNo}, part ${partNo}), gejala meliputi ${sym} sekitar ${pressureBar} bar dan ${tempC}°C. ` +
        `Tindakan: ${act}. Parameter tambahan: ${v1}, ${v2}, ${v3}, kode batch B${(fIdx * 31 + sIdx) % 997}. ${en}`,
      );
      lines.push('');
      locations[heading] = { pdf_page: sIdx + 1, printed_page: `${sIdx + 1}/${countInFile}` };
    }
    remaining -= countInFile;

    fs.writeFileSync(path.join(outDir, `${fileBase}.md`), lines.join('\n'), 'utf8');
    const meta = isSpecific
      ? {
          scope: 'specific',
          manufacturer: 'Bosch Rexroth',
          document_number: docNo,
          revision: '10.08',
          url: `https://example.invalid/manuals/${fileBase}`,
          applicability: [
            {
              component_id: `Pump-01:${compKey}`,
              model: model.split('-')[0],
              series: '4X',
              source: 'Synthetic BOM Fixture',
              reviewed_by: 'benchmark-bot',
            },
          ],
          locations,
        }
      : { scope: 'general', locations };
    fs.writeFileSync(path.join(outDir, `${fileBase}.json`), JSON.stringify(meta), 'utf8');
  }

  const historyRows = [];
  for (let i = 0; i < historyTarget; i++) {
    const comp = COMPONENTS[i % COMPONENTS.length];
    const [compKey, , model, , partNo] = comp;
    const pumpNum = (i % 6) + 1;
    const pumpId = `Pump-0${pumpNum}`;
    const v1 = pick(rng, EXTRA_VOCAB);
    const v2 = pick(rng, EXTRA_VOCAB);
    historyRows.push({
      id: `SYNTH-HIST-${String(i + 1).padStart(6, '0')}`,
      pump_id: pumpId,
      component_id: `${pumpId}:${compKey}`,
      fault: compKey,
      symptoms: `${pick(rng, SYMPTOMS)} (${v1})`,
      root_cause: `Degradasi ${compKey} ${model} pada komponen ${v2}`,
      action: `${pick(rng, ACTIONS)} menggunakan part ${partNo}`,
      verified: true,
      verified_by: 'supervisor',
      verified_at: '2026-12-10T00:00:00.000Z',
      demo_session_id: null,
      pump_is_demo: false,
    });
  }

  return { manualChunks: manualTarget, historyRows };
}
