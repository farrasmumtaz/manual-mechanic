import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { queryClient } from '../queryClient';
import type { AssetComponentDetail, ComponentDisplayState } from '../types';
import { errorMessage } from '../usePolling';
import { FAULT, guess, num } from '../plain';
import { SENSORS_3D } from '../scene/hydraulicConfig';
import SimulationReference from './SimulationReference';
import { Badge } from './ui';
import { locale, translate, translateList } from '../i18n/translate';

/** Same words and symbols as every other condition in the app. */
export const PART_STATE: Record<ComponentDisplayState, ['ok' | 'warn' | 'bad' | 'info', string, string]> = {
  hijau: ['ok', 'Normal', '●'],
  kuning: ['warn', 'Waspada', '▲'],
  merah: ['bad', 'Kritis', '✖'],
  'abu-abu': ['info', 'Belum bisa dinilai', '◆'],
};

const SOURCE_LABEL: Record<string, string> = { model: 'Dugaan sistem dari data sensor', rule: 'Batas nilai sensor', technician: 'Pemeriksaan teknisi' };
export const CONFIRM_LABEL: Record<string, string> = {
  unconfirmed: 'Belum diperiksa teknisi',
  confirmed_part: 'Teknisi memastikan suku cadangnya perlu diganti',
  needs_investigation: 'Teknisi belum yakin, perlu diperiksa lagi',
  rejected_false_alarm: 'Teknisi menyatakan bagian ini normal',
};
const QUALITY_LABEL: Record<string, string> = { fresh: 'Terbaru', stale: 'Sudah lama', invalid: 'Sensor tidak bisa dipercaya', missing: 'Belum ada data' };

function explain(data: AssetComponentDetail): string {
  if (data.display_state === 'hijau') return 'Tidak ada tanda gangguan di bagian ini.';
  if (data.display_state === 'abu-abu') return data.status_text;
  if (data.status_source === 'technician' && !data.severity) return 'Tanda ini berasal dari pemeriksaan teknisi, bukan dari sensor.';
  return (data.ml_target && FAULT[data.ml_target]?.symptom) || data.status_text;
}
/** Excerpts arrive cut at a fixed length; end on a whole word instead of half of one. */
const cut = (text: string) => /[.!?:]$/.test(text.trim()) ? text : `${text.replace(/\s+\S*$/, '')}…`;
const age = (sec: number) => sec < 90 ? `${Math.round(sec)} detik lalu` : sec < 5400 ? `${Math.round(sec / 60)} menit lalu` : `${Math.round(sec / 3600)} jam lalu`;

export default function ComponentDetailPanel({ componentId, onClose, onOpenProcurement }: {
  componentId: string;
  onClose: () => void;
  onOpenProcurement?: (pumpId: string, compId: string) => void;
}) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['component-detail', componentId],
    queryFn: ({ signal }) => api.componentDetail(componentId, signal),
    staleTime: 10000,
  }, queryClient);
  const stock = data?.stock_availability;
  const join = (...parts: (string | null | undefined)[]) => translateList(parts);

  return (
    <section className="component-detail card card-b" aria-label={data ? `Detail ${data.name}` : 'Detail bagian mesin'}>
      <div className="facility-panel-head">
        <div className="row wrap"><h3>{data?.name ?? 'Bagian mesin'}</h3>{data && <Badge tone={PART_STATE[data.display_state][0]} symbol={PART_STATE[data.display_state][2]}>{PART_STATE[data.display_state][1]}</Badge>}</div>
        <button type="button" className="btn sm" onClick={onClose}>Tutup komponen</button>
      </div>

      {isLoading && <p className="sub">Memuat bagian mesin…</p>}
      {error && (
        <div className="notice bad" role="alert">
          {errorMessage(error)}{' '}
          <button type="button" className="btn sm" onClick={() => void refetch()}>Coba lagi</button>
        </div>
      )}

      {data && (
        <div className="component-detail-body">
          <p>{explain(data)}</p>
          <dl className="facility-facts">
            {['kuning', 'merah'].includes(data.display_state) && <div><dt>Skor model (eksperimental)</dt><dd>{guess(data.model_confidence)}</dd></div>}
            <div><dt>Pemeriksaan teknisi</dt><dd>{CONFIRM_LABEL[data.technician_confirmation] ?? data.technician_confirmation}</dd></div>
            {stock && <div><dt>Suku cadang di gudang</dt><dd>{stock.name}: {stock.available_stock > 0 ? `${num(stock.available_stock)} tersedia di ${stock.location}` : 'stok kosong'}{stock.reserved_stock > 0 ? ` (${num(stock.reserved_stock)} sudah disisihkan)` : ''}</dd></div>}
          </dl>
          {onOpenProcurement && <button type="button" className="btn primary" onClick={() => onOpenProcurement(data.pump_id, data.id)}>Periksa kebutuhan suku cadang</button>}

          {data.manual_references.length > 0 && (
            <div className="component-section">
              <h4>Panduan di buku manual</h4>
              <ul className="compact-list">
                {data.manual_references.map((ref) => (
                  <li key={ref.citation}>
                    <strong>{ref.citation.replace(/, referensi (umum|khusus).*$/, '')}</strong> {ref.provenance === 'VERIFIED_OEM' ? '(manual pabrikan, kecocokan terverifikasi)' : '(umum)'}
                    {ref.excerpt ? <div>{cut(ref.excerpt)}</div> : <div className="sub">Isinya belum ditinjau orang yang berwenang, jadi hanya judul dan halamannya yang ditampilkan.</div>}
                    {ref.document?.url && /^https?:\/\//i.test(ref.document.url) && <a href={ref.document.url} target="_blank" rel="noreferrer">Buka dokumen{ref.document.manufacturer ? ` ${ref.document.manufacturer}` : ''}</a>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data.simulation_reference && <SimulationReference reference={data.simulation_reference} />}

          {data.maintenance_history.length > 0 && (
            <div className="component-section">
              <h4>Riwayat perbaikan</h4>
              <ul className="compact-list">
                {data.maintenance_history.map((h) => (
                  <li key={h.id}><span className="plate">{h.id}</span> {h.root_cause}. {h.action}{h.verified ? '' : ' (belum ditinjau)'}</li>
                ))}
              </ul>
            </div>
          )}

          <details className="component-section">
            <summary>Data teknis</summary>
            <dl className="facility-facts">
              <div><dt>Merek dan model</dt><dd>{join(data.manufacturer, data.model, data.series) || 'Belum teridentifikasi'}</dd></div>
              <div><dt>Nomor barang terpasang</dt><dd>{data.installed_part_number ? <code>{data.installed_part_number}</code> : 'Belum teridentifikasi'}</dd></div>
              <div><dt>{data.is_demo ? 'Pengganti untuk simulasi' : 'Pengganti yang dipastikan teknisi'}</dt><dd>{data.confirmed_part_number ? <code>{data.confirmed_part_number}</code> : 'Belum dipastikan'}</dd></div>
              <div><dt>Mesin</dt><dd>{join(data.pump_id, data.pump_manufacturer, data.pump_model, data.pump_configuration_code)}{data.is_demo ? ' (simulasi)' : ''}</dd></div>
              <div><dt>Posisi</dt><dd>{data.position_code}</dd></div>
              <div><dt>Asal data identitas</dt><dd>{data.identity_source ?? 'Belum dicatat'}</dd></div>
              <div><dt>Kondisi dinilai dari</dt><dd>{SOURCE_LABEL[data.status_source] ?? 'Belum diketahui'}</dd></div>
              <div><dt>Data sensor</dt><dd>{QUALITY_LABEL[data.data_quality] ?? data.data_quality}{data.data_age_sec != null ? `, ${translate(age(data.data_age_sec))}` : ''}</dd></div>
              <div><dt>Terakhir diperiksa</dt><dd>{data.last_checked_at ? new Date(data.last_checked_at).toLocaleString(locale()) : 'Belum pernah'}</dd></div>
              {data.sensor_evidence && Object.entries(data.sensor_evidence.readings).slice(0, 6).map(([k, v]) => {
                const sensor = SENSORS_3D.find((s) => s.key === k);
                return <div key={k}><dt>{sensor?.label ?? k}</dt><dd className="num">{num(Number(v), 1)} {sensor?.unit}</dd></div>;
              })}
            </dl>
          </details>
        </div>
      )}
    </section>
  );
}
