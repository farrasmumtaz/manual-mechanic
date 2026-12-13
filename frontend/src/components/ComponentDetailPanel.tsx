import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { queryClient } from '../queryClient';
import type { ComponentDisplayState } from '../types';
import { errorMessage } from '../usePolling';
import { pct } from './ui';

const STATE_CLASS: Record<ComponentDisplayState, string> = {
  hijau: 'b-ok',
  kuning: 'b-warn',
  merah: 'b-bad',
  'abu-abu': 'b-info',
};

const SOURCE_LABEL: Record<string, string> = {
  model: 'Model ML',
  rule: 'Aturan ambang',
  technician: 'Konfirmasi teknisi',
};

const CONFIRM_LABEL: Record<string, string> = {
  unconfirmed: 'Belum dikonfirmasi teknisi',
  confirmed_part: 'Kebutuhan sparepart terkonfirmasi',
  needs_investigation: 'Perlu investigasi lanjutan',
  rejected_false_alarm: 'Dinyatakan normal oleh teknisi',
};

const QUALITY_LABEL: Record<string, string> = {
  fresh: 'Segar / valid',
  stale: 'Kedaluwarsa (stale)',
  invalid: 'Sensor tidak valid',
  missing: 'Data belum tersedia',
};

export default function ComponentDetailPanel({
  componentId,
  onClose,
  onOpenProcurement,
}: {
  componentId: string;
  onClose: () => void;
  onOpenProcurement?: (pumpId: string, compId: string) => void;
}) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['component-detail', componentId],
    queryFn: ({ signal }) => api.componentDetail(componentId, signal),
    staleTime: 10000,
  }, queryClient);

  return (
    <section className="component-detail card card-b" aria-label={`Detail komponen ${componentId}`}>
      <div className="facility-panel-head">
        <div>
          <h3>Detail Komponen</h3>
          <span className="sub">ID stabil: <code>{componentId}</code></span>
        </div>
        <button type="button" className="btn sm" onClick={onClose}>Tutup komponen</button>
      </div>

      {isLoading && <p className="sub">Memuat detail komponen…</p>}
      {error && (
        <div className="notice bad" role="alert">
          {errorMessage(error)}{' '}
          <button type="button" className="btn sm" onClick={() => void refetch()}>Muat ulang</button>
        </div>
      )}

      {data && (
        <div className="component-detail-body">
          <div className="row wrap">
            <strong>{data.name}</strong>
            <span className={`badge ${STATE_CLASS[data.display_state]}`}>
              <span aria-hidden="true">{data.status_icon}</span> {data.display_state.toUpperCase()} · {data.severity_label}
            </span>
            <span className="badge b-info">Visualisasi representatif</span>
          </div>
          <p className="sub">{data.status_text}</p>

          <dl className="facility-facts">
            <div><dt>Unit HPU</dt><dd>{data.pump_id} · {data.pump_model ?? 'Model belum teridentifikasi'} {data.is_demo && '· Simulator'}</dd></div>
            <div><dt>Identitas unit</dt><dd>{[data.pump_manufacturer, data.pump_configuration_code, data.pump_identity_source].filter(Boolean).join(' · ') || 'Belum didokumentasikan'}</dd></div>
            <div><dt>Posisi · Jenis · Peran</dt><dd>{[data.position_code, data.component_key, data.component_role].filter(Boolean).join(' · ')}</dd></div>
            <div><dt>Model dan seri komponen</dt><dd>{[data.manufacturer, data.model, data.series].filter(Boolean).join(' · ') || 'Belum teridentifikasi'}</dd></div>
            <div><dt>Sumber identitas</dt><dd>{data.identity_source ?? 'Belum didokumentasikan'}</dd></div>
            <div><dt>Part number terpasang</dt><dd>{data.installed_part_number ? <code>{data.installed_part_number}</code> : 'Belum teridentifikasi'}</dd></div>
            <div><dt>{data.is_demo ? 'Part pengganti simulasi' : 'Part dikonfirmasi teknisi'}</dt><dd>{data.confirmed_part_number ? <code>{data.confirmed_part_number}</code> : 'Belum dikonfirmasi'}</dd></div>
            <div><dt>Sumber status</dt><dd>{data.status_source === 'unknown' ? 'Belum diketahui' : SOURCE_LABEL[data.status_source] ?? data.status_source}</dd></div>
            <div><dt>Jenis gangguan</dt><dd>{data.fault_type}</dd></div>
            <div><dt>Keyakinan prediksi</dt><dd>{data.model_confidence != null ? pct(data.model_confidence) : '—'} <span className="sub">({data.confidence_disclaimer})</span></dd></div>
            <div><dt>Konfirmasi teknisi</dt><dd>{CONFIRM_LABEL[data.technician_confirmation] ?? data.technician_confirmation}</dd></div>
            <div><dt>Kualitas &amp; kebaruan data</dt><dd>{QUALITY_LABEL[data.data_quality] ?? data.data_quality}{data.data_age_sec != null ? ` (${data.data_age_sec} dtk lalu)` : ''}</dd></div>
            <div><dt>Pemeriksaan terakhir</dt><dd>{data.last_checked_at ? new Date(data.last_checked_at).toLocaleString('id-ID') : 'Belum pernah'}</dd></div>
          </dl>

          {data.stock_availability && (
            <div className="component-section">
              <h4>Ketersediaan Stok Sparepart Terkait</h4>
              <p>
                <strong>{data.stock_availability.name}</strong> (<code>{data.stock_availability.part_number ?? data.stock_availability.part_id}</code>) · Lokasi: {data.stock_availability.location}
              </p>
              <div className="row wrap">
                <span className="badge b-info">Fisik: {data.stock_availability.physical_stock}</span>
                <span className="badge b-info">Direservasi: {data.stock_availability.reserved_stock}</span>
                <span className={`badge ${data.stock_availability.available_stock > 0 ? 'b-ok' : 'b-bad'}`}>
                  Tersedia: {data.stock_availability.available_stock}
                </span>
              </div>
            </div>
          )}

          {data.sensor_evidence && (
            <div className="component-section">
              <h4>Pembacaan Sensor Unit</h4>
              <div className="sensor-pills">
                {Object.entries(data.sensor_evidence.readings).slice(0, 6).map(([k, v]) => (
                  <span key={k} className="badge b-info">{k}: {Number(v).toFixed(2)}</span>
                ))}
              </div>
            </div>
          )}

          {data.manual_references.length > 0 && (
            <div className="component-section">
              <h4>Referensi Manual (RAG)</h4>
              <ul className="compact-list">
                {data.manual_references.map((ref) => (
                  <li key={ref.citation}>
                    <span className="badge b-info">{ref.scope === 'specific' ? 'Berlaku untuk instance ini' : 'Referensi umum'}</span>{' '}
                    <strong>{ref.citation}</strong>
                    {ref.document?.manufacturer && <span> · {ref.document.manufacturer}</span>}
                    {' '}{ref.excerpt}
                    {ref.document?.url && /^https?:\/\//i.test(ref.document.url) && <> <a href={ref.document.url} target="_blank" rel="noreferrer">Buka dokumen</a></>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data.maintenance_history.length > 0 && (
            <div className="component-section">
              <h4>Riwayat Maintenance</h4>
              <ul className="compact-list">
                {data.maintenance_history.map((h) => (
                  <li key={h.id}>
                    <strong>{h.id}</strong> ({h.verified ? 'Ditinjau teknisi' : 'Belum ditinjau'}): {h.root_cause} — {h.action}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="row wrap">
            {onOpenProcurement && (
              <button
                type="button"
                className="btn sm primary"
                onClick={() => onOpenProcurement(data.pump_id, data.id)}
              >
                Verifikasi Teknis &amp; Pengadaan
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
