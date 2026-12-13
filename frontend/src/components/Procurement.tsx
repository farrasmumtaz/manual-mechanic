import GroupedNumberInput, { groupNumber } from './GroupedNumberInput';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { Route, poJourney } from './Route';
import { canSupervise, type Overview, type ProcurementComparisonResult, type PurchaseOrder, type Role } from '../types';
import AssetIdentityForm from './AssetIdentityForm';
import { errorMessage } from '../usePolling';

function idr(n: number | null | undefined): string {
  if (n == null) return '—';
  return `Rp ${Math.round(n).toLocaleString('en-US')}`;
}

export default function Procurement({
  ov,
  role,
  initialPumpId,
  initialComponentId,
  flash,
}: {
  ov: Overview;
  role: Role | 'procurement';
  initialPumpId?: string | null;
  initialComponentId?: string | null;
  flash: (msg: string) => void;
}) {
  const [pumpId, setPumpId] = useState(initialPumpId || ov.pumps[2]?.id || ov.pumps[0]?.id || 'Pump-03');
  const [componentId, setComponentId] = useState(initialComponentId || `${pumpId}:valve`);

  // Step 1: Technical Verification form state
  const [verStatus, setVerStatus] = useState<'confirmed_part' | 'needs_investigation' | 'rejected_false_alarm'>('confirmed_part');
  const [severityOverride, setSeverityOverride] = useState<'' | 'waspada' | 'kritis'>('');
  const [findings, setFindings] = useState('');
  const [selectedPartId, setSelectedPartId] = useState('');
  const [requiredQty, setRequiredQty] = useState(1);
  const [uncertaintyReason, setUncertaintyReason] = useState('');

  // Step 2-3: Deterministic Comparison state
  const [downtimeRate, setDowntimeRate] = useState('');
  const [opHours, setOpHours] = useState('8');
  const [techWaitHours, setTechWaitHours] = useState('0');
  const [installHours, setInstallHours] = useState('2');
  const [assumptionLabel, setAssumptionLabel] = useState('Asumsi demo lini produksi');
  const [includeExpired, setIncludeExpired] = useState(false);
  const [comparison, setComparison] = useState<ProcurementComparisonResult | null>(null);

  // Step 4: Draft PO & Approval state
  const [selectedPoId, setSelectedPoId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [editQty, setEditQty] = useState('');
  const [grQty, setGrQty] = useState('1');
  const [grNotes, setGrNotes] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submitLock = useRef(false);

  useEffect(() => {
    if (initialPumpId) setPumpId(initialPumpId);
    if (initialComponentId) setComponentId(initialComponentId);
  }, [initialPumpId, initialComponentId]);

  const compsQuery = useQuery({
    queryKey: ['components', pumpId],
    queryFn: ({ signal }) => api.components(pumpId, signal),
    enabled: !!pumpId,
  });

  useEffect(() => {
    if (compsQuery.data && !compsQuery.data.some((c) => c.id === componentId)) {
      setComponentId(compsQuery.data[0]?.id ?? '');
    }
  }, [compsQuery.data, componentId]);

  const compDetailQuery = useQuery({
    queryKey: ['component-detail', componentId],
    queryFn: ({ signal }) => api.componentDetail(componentId, signal),
    enabled: !!componentId,
  });

  const eligibleParts = compDetailQuery.data?.compatible_parts.filter((c) => c.eligible) ?? [];
  const activePartId = eligibleParts.find((part) => part.spare_part_id === selectedPartId)?.spare_part_id
    ?? eligibleParts[0]?.spare_part_id ?? '';

  const invCheckQuery = useQuery({
    queryKey: ['inventory-check', activePartId, requiredQty],
    queryFn: ({ signal }) => api.inventoryCheck(activePartId, requiredQty, signal),
    enabled: !!activePartId,
  });

  const verificationsQuery = useQuery({
    queryKey: ['verifications', componentId],
    queryFn: ({ signal }) => api.verifications({ component_id: componentId }, signal),
    enabled: !!componentId,
  });

  const posQuery = useQuery({
    queryKey: ['purchase-orders'],
    queryFn: ({ signal }) => api.purchaseOrders(signal),
  });

  const poDetailQuery = useQuery({
    queryKey: ['purchase-order', selectedPoId ?? ''],
    queryFn: ({ signal }) => api.purchaseOrder(selectedPoId!, signal),
    enabled: !!selectedPoId,
  });

  const latestVerification = verificationsQuery.data?.[0];
  const latestConfirmedVerification = latestVerification?.status === 'confirmed_part'
    && latestVerification.confirmed_spare_part_id === activePartId ? latestVerification : null;
  const isSupervisor = role === 'supervisor' || role === 'owner';
  const canDispatch = isSupervisor || role === 'procurement';

  const runAction = async (fn: () => Promise<void>) => {
    if (submitLock.current) return;
    submitLock.current = true;
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      submitLock.current = false;
      setBusy(false);
    }
  };

  const handleSaveVerification = () => runAction(async () => {
    await api.createVerification({
      pump_id: pumpId,
      component_id: componentId,
      status: verStatus,
      severity_override: severityOverride || undefined,
      findings: findings.trim(),
      confirmed_spare_part_id: verStatus === 'confirmed_part' ? activePartId : undefined,
      required_qty: requiredQty,
      uncertainty_reason: verStatus !== 'confirmed_part' ? uncertaintyReason.trim() || undefined : undefined,
    });
    setFindings('');
    flash('Verifikasi teknis komponen tersimpan.');
  });

  const handleReserveStock = () => runAction(async () => {
    if (!activePartId) return;
    await api.reserveStock({ part_id: activePartId, component_id: componentId, qty: requiredQty });
    flash('Stok gudang berhasil direservasi tanpa menerbitkan PO.');
  });

  const handleCompare = () => runAction(async () => {
    if (!activePartId) return;
    const rateNum = downtimeRate.trim() ? Number(downtimeRate) : undefined;
    const result = await api.compareProcurement({
      spare_part_id: activePartId,
      component_id: componentId,
      required_qty: requiredQty,
      downtime_cost_per_hour_idr: rateNum && Number.isFinite(rateNum) ? rateNum : undefined,
      operating_hours_per_day: Number(opHours) || 8,
      technician_wait_hours: Number(techWaitHours) || 0,
      installation_hours: Number(installHours) || 0,
      assumption_label: assumptionLabel.trim() || undefined,
      include_expired: includeExpired,
    });
    setComparison(result);
  });

  const handleDraftPo = (offerId: string, basis: string) => runAction(async () => {
    if (!latestConfirmedVerification) {
      setError('Konfirmasi sparepart oleh teknisi wajib dilakukan sebelum membuat draf PO.');
      return;
    }
    const created = await api.draftPurchaseOrder({
      pump_id: pumpId,
      component_id: componentId,
      verification_id: latestConfirmedVerification.id,
      offer_id: offerId,
      qty: requiredQty,
      recommendation_reason: basis,
      // One key per click: the busy flag already blocks double submits, and a fixed key would make the
      // backend return an earlier REJECTED/CANCELLED PO instead of drafting a new one.
      idempotency_key: `draft:${latestConfirmedVerification.id}:${crypto.randomUUID()}`,
    });
    setSelectedPoId(created.id);
    flash(`Draf PO ${created.po_number} dibuat.`);
  });

  const selectedPo: PurchaseOrder | null = poDetailQuery.data ?? posQuery.data?.find((p) => p.id === selectedPoId) ?? null;

  return (
    <div className="page procurement-page">
      <div className="page-head">
        <div>
          <h1>Pengadaan &amp; Verifikasi Sparepart</h1>
          <p>Alur end-to-end: verifikasi teknisi → cek stok gudang → perbandingan katalog supplier demo → draf &amp; approval PO → pengiriman &amp; penerimaan barang.</p>
        </div>
      </div>

      <div className="notice warn">
        Katalog supplier dan transaksi pengadaan pada tahap MVP ini adalah <strong>data demo simulasi nonkomersial</strong>. Tidak ada pembayaran nyata atau pemesanan otomatis tanpa persetujuan manusia.
      </div>

      {error && <div className="notice bad" role="alert">{error}</div>}

      {/* Selector Unit & Komponen */}
      <section className="card card-b">
        <div className="row wrap">
          <label className="field">Unit Aset
            <select className="sel" value={pumpId} onChange={(e) => { setPumpId(e.target.value); setSelectedPartId(''); setComparison(null); }}>
              {ov.pumps.map((p) => <option key={p.id} value={p.id}>{p.id} · {p.name} ({p.model})</option>)}
            </select>
          </label>
          <label className="field">Komponen (ID Stabil)
            <select className="sel" value={componentId} onChange={(e) => { setComponentId(e.target.value); setSelectedPartId(''); setComparison(null); }}>
              {(compsQuery.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>{c.status_icon} {c.name} ({c.id})</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {pumpId && isSupervisor && (
        <AssetIdentityForm key={pumpId} pumpId={pumpId}
          simulator={compDetailQuery.data?.is_demo ?? ov.pumps.find((pump) => pump.id === pumpId)?.is_demo ?? true}
          component={compDetailQuery.data}
          onSaved={async (id) => {
            setComparison(null); setSelectedPartId('');
            await compsQuery.refetch();
            if (id && id !== componentId) setComponentId(id);
            else if (componentId) await compDetailQuery.refetch();
          }}
        />
      )}
      {!!compDetailQuery.data?.manual_references.length && (
        <details className="card card-b">
          <summary>Referensi manual komponen terpilih</summary>
          <ul>{compDetailQuery.data.manual_references.map((ref) => (
            <li key={ref.citation}>{ref.scope === 'specific' ? 'Berlaku untuk instance ini' : 'Referensi umum'} · {ref.citation}</li>
          ))}</ul>
        </details>
      )}

      <div className="procurement-grid">
        {/* Step 1: Pemeriksaan & Verifikasi Teknis */}
        <section className="card card-b" aria-labelledby="ver-title">
          <h2 id="ver-title">1. Pemeriksaan &amp; Verifikasi Teknis</h2>
          <p className="sub">Penerbitan PO diblokir sampai teknisi memverifikasi kebutuhan sparepart yang kompatibel.</p>

          <label className="field">Keputusan Pemeriksaan
            <select className="sel" value={verStatus} onChange={(e) => setVerStatus(e.target.value as any)}>
              <option value="confirmed_part">Konfirmasi kebutuhan sparepart</option>
              <option value="needs_investigation">Perlu investigasi lanjutan (blokir PO)</option>
              <option value="rejected_false_alarm">Tidak ada kerusakan / false alarm</option>
            </select>
          </label>

          {verStatus === 'confirmed_part' && (
            <>
              <label className="field">Sparepart Kompatibel ({compDetailQuery.data?.pump_model ?? 'HPU'})
                <select className="sel" value={activePartId} onChange={(e) => { setSelectedPartId(e.target.value); setComparison(null); }}>
                  {!activePartId && <option value="">Belum ada part yang disetujui</option>}
                  {(compDetailQuery.data?.compatible_parts ?? []).map((cp) => (
                    <option key={cp.id} value={cp.spare_part_id} disabled={!cp.eligible}>
                      {cp.part_number} — {cp.part_name} ({cp.eligible ? cp.verification_status === 'simulated' ? 'Simulasi' : 'Terverifikasi' : 'Belum disetujui'})
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">Jumlah Kebutuhan
                <GroupedNumberInput className="input" min={1} max={50} value={requiredQty} onValueChange={(raw) => setRequiredQty(Math.max(1, Number(raw) || 1))} />
              </label>
            </>
          )}

          {verStatus !== 'confirmed_part' && (
            <label className="field">Alasan Ketidakpastian / Catatan
              <input className="input" value={uncertaintyReason} onChange={(e) => setUncertaintyReason(e.target.value)} placeholder="Contoh: perlu cek tekanan pilot secara manual" />
            </label>
          )}

          <label className="field">Status Keparahan (Opsional)
            <select className="sel" value={severityOverride} onChange={(e) => setSeverityOverride(e.target.value as any)}>
              <option value="">Ikuti evaluasi model/aturan</option>
              <option value="waspada">Waspada (perlu tindak lanjut)</option>
              <option value="kritis">Kritis (dikonfirmasi teknisi)</option>
            </select>
          </label>

          <label className="field">Temuan Pemeriksaan Lapangan
            <textarea className="input" rows={3} value={findings} onChange={(e) => setFindings(e.target.value)} placeholder="Catat hasil pengecekan fisik, tekanan, suhu, atau suara komponen…" />
          </label>

          <button type="button" className="btn primary" disabled={busy || !componentId || findings.trim().length < 3 || (verStatus === 'confirmed_part' && !activePartId)} onClick={handleSaveVerification}>
            Simpan Verifikasi Teknis
          </button>

          {verificationsQuery.data && verificationsQuery.data.length > 0 && (
            <div className="sub-box">
              <strong>Verifikasi Terakhir:</strong> {verificationsQuery.data[0].id} · <code>{verificationsQuery.data[0].status}</code>
              {verificationsQuery.data[0].confirmed_part_number && <> · Part: <code>{verificationsQuery.data[0].confirmed_part_number}</code> (qty {verificationsQuery.data[0].required_qty})</>}
            </div>
          )}
        </section>

        {/* Step 2: Cek Stok & Cabang Tanpa Pembelian */}
        <section className="card card-b" aria-labelledby="stock-title">
          <h2 id="stock-title">2. Ketersediaan Stok Gudang</h2>
          {invCheckQuery.data?.found ? (
            <>
              <p><strong>{invCheckQuery.data.name}</strong> (<code>{invCheckQuery.data.part_number ?? 'Nomor part belum teridentifikasi'}</code>) · Lokasi {invCheckQuery.data.location}</p>
              <div className="row wrap">
                <span className="badge b-info">Fisik: {groupNumber(invCheckQuery.data.physical_stock)}</span>
                <span className="badge b-info">Direservasi: {groupNumber(invCheckQuery.data.reserved_stock)}</span>
                <span className={`badge ${invCheckQuery.data.sufficient ? 'b-ok' : 'b-bad'}`}>Tersedia: {groupNumber(invCheckQuery.data.available_stock)}</span>
                <span className="badge b-info">Dalam Pesanan: {groupNumber(invCheckQuery.data.on_order_qty)}</span>
              </div>
              {invCheckQuery.data.low_stock_note && <p className="sub">{invCheckQuery.data.low_stock_note}</p>}
              {invCheckQuery.data.sufficient ? (
                <div className="notice ok">
                  Stok gudang mencukupi kebutuhan ({requiredQty}). Pembelian PO tidak diperlukan untuk kasus ini.
                  <div style={{ marginTop: 8 }}>
                    <button type="button" className="btn sm primary" disabled={busy} onClick={handleReserveStock}>
                      Reservasi Stok Gudang (Tanpa PO)
                    </button>
                  </div>
                </div>
              ) : (
                <div className="notice warn">
                  Stok tersedia ({groupNumber(invCheckQuery.data.available_stock)}) kurang dari kebutuhan ({requiredQty}). Lanjutkan ke perbandingan penawaran supplier di bawah.
                </div>
              )}
            </>
          ) : (
            <p className="sub">Pilih sparepart terverifikasi untuk memeriksa ketersediaan stok.</p>
          )}

          <hr />
          <h3>3. Perbandingan Penawaran Supplier (Deterministik)</h3>
          <p className="sub">Semua angka dihitung deterministik oleh backend. Biaya downtime bersifat opsional dan hanya dihitung jika tarif diisi.</p>
          <div className="row wrap">
            <label className="field">Tarif Downtime / Jam (IDR, opsional)
              <GroupedNumberInput className="input" min={0} placeholder="Kosongkan jika tidak diestimasi" value={downtimeRate} onValueChange={(raw) => setDowntimeRate(raw)} />
            </label>
            <label className="field">Jam Operasi / Hari
              <GroupedNumberInput className="input" min={1} max={24} value={opHours} onValueChange={(raw) => setOpHours(raw)} />
            </label>
            <label className="field">Tunggu Teknisi (Jam)
              <GroupedNumberInput className="input" min={0} value={techWaitHours} onValueChange={(raw) => setTechWaitHours(raw)} />
            </label>
            <label className="field">Pemasangan (Jam)
              <GroupedNumberInput className="input" min={0} value={installHours} onValueChange={(raw) => setInstallHours(raw)} />
            </label>
          </div>
          <label className="field">Label Asumsi Downtime
            <input className="input" value={assumptionLabel} onChange={(e) => setAssumptionLabel(e.target.value)} />
          </label>
          <label className="row" style={{ gap: 8, marginBottom: 8 }}>
            <input type="checkbox" checked={includeExpired} onChange={(e) => setIncludeExpired(e.target.checked)} />
            <span>Tampilkan penawaran kedaluwarsa (untuk verifikasi pemblokiran)</span>
          </label>
          <button type="button" className="btn primary" disabled={busy || !activePartId} onClick={handleCompare}>
            Bandingkan Opsi Supplier Demo
          </button>
        </section>
      </div>

      {/* Comparison Results Table */}
      {comparison && (
        <section className="card card-b" aria-labelledby="cmp-title">
          <div className="row wrap" style={{ justifyContent: 'space-between' }}>
            <h2 id="cmp-title">Hasil Perbandingan: {comparison.part_name} ({comparison.part_number})</h2>
            <span className="badge b-warn">{comparison.catalog_label}</span>
          </div>
          <p><strong>Ringkasan:</strong> {comparison.recommendation_basis.replace(/Rp\s+(\d{1,3}(?:\.\d{3})+)\b/g, (_match, amount: string) => 'Rp ' + amount.replace(/\./g, ','))}</p>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Harga Part</th>
                  <th>Ongkir</th>
                  <th>Lead Time</th>
                  <th>Estimasi Downtime</th>
                  <th>Estimasi Total</th>
                  <th>Status &amp; Aksi</th>
                </tr>
              </thead>
              <tbody>
                {comparison.options.map((opt) => (
                  <tr key={opt.offer_id}>
                    <td>
                      <strong>{opt.supplier_name}</strong><br />
                      <span className="sub">{opt.supplier_city} · Stok {opt.available_qty} · Garansi {opt.warranty_months ?? '-'} bln</span>
                    </td>
                    <td className="num">{idr(opt.purchase_cost_idr)}</td>
                    <td className="num">{idr(opt.shipping_cost_idr)}</td>
                    <td className="num">{opt.lead_time_days} hari</td>
                    <td className="num">{opt.estimated_downtime_loss_idr != null ? `${idr(opt.estimated_downtime_loss_idr)} (${opt.estimated_wait_hours} jam)` : 'Tidak diestimasi'}</td>
                    <td className="num"><strong>{idr(opt.estimated_total_idr)}</strong></td>
                    <td>
                      {opt.expired ? <span className="badge b-bad">Kedaluwarsa</span> : !opt.sufficient_qty ? <span className="badge b-warn">Stok kurang</span> : (
                        <button
                          type="button"
                          className={`btn sm ${opt.offer_id === comparison.recommended_offer_id ? 'primary' : ''}`}
                          disabled={busy || !latestConfirmedVerification}
                          onClick={() => handleDraftPo(opt.offer_id, comparison.recommendation_basis)}
                        >
                          Buat Draf PO
                        </button>
                      )}
                      {!latestConfirmedVerification && !opt.expired && <div className="sub">Perlu verifikasi teknisi dulu</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="sub-box">
            <strong>Asumsi:</strong>
            <ul className="compact-list">{comparison.assumptions.map((a, i) => <li key={i}>{a}</li>)}</ul>
            <strong>Keterbatasan:</strong>
            <ul className="compact-list">{comparison.limitations.map((l, i) => <li key={i}>{l}</li>)}</ul>
          </div>
        </section>
      )}

      {/* Step 4: Purchase Orders List & Detail */}
      <section className="card card-b" aria-labelledby="po-title">
        <h2 id="po-title">4. Daftar Purchase Order, Approval, PDF &amp; Penerimaan Barang</h2>
        {!posQuery.data?.length ? (
          <p className="sub">Belum ada draf PO pada sesi ini.</p>
        ) : (
          <div className="row wrap" style={{ marginBottom: 12 }}>
            {posQuery.data.map((po) => (
              <button
                key={po.id}
                type="button"
                className={`btn sm ${selectedPo?.id === po.id ? 'primary' : ''}`}
                onClick={() => setSelectedPoId(po.id)}
              >
                {po.po_number} (v{po.version}) · {po.status}
              </button>
            ))}
          </div>
        )}

        {selectedPo && (
          <div className="po-detail-box">
            <div className="row wrap" style={{ justifyContent: 'space-between' }}>
              <div>
                <h3>{selectedPo.po_number} · Versi {selectedPo.version}</h3>
                <span className="sub">Unit: {selectedPo.pump_id} · Komponen: {selectedPo.component_id} · Supplier: {selectedPo.supplier_name}</span>
              </div>
              <div className="row wrap">
                <span className={`badge ${selectedPo.status === 'DISPATCHED' || selectedPo.status === 'APPROVED' ? 'b-ok' : selectedPo.status === 'REJECTED' || selectedPo.status === 'CANCELLED' ? 'b-bad' : 'b-warn'}`}>
                  {selectedPo.status}
                </span>
                {selectedPo.is_demo && <span className="badge b-warn">DEMO</span>}
                <a className="btn sm" href={api.poPdfUrl(selectedPo.id)} target="_blank" rel="noreferrer">Unduh PDF PO</a>
              </div>
            </div>

            <div className="journey" style={{ margin: '12px 0' }}><div className="journey-head"><b>Posisi PO</b><span className="sub">{poJourney(selectedPo).note}</span></div><Route journey={poJourney(selectedPo)} label={`PO ${selectedPo.po_number}`} /></div>
            <dl className="facility-facts">
              <div><dt>Subtotal</dt><dd className="num">{idr(selectedPo.subtotal_idr)}</dd></div>
              <div><dt>Ongkir</dt><dd className="num">{idr(selectedPo.shipping_idr)}</dd></div>
              <div><dt>Pajak</dt><dd className="num">{idr(selectedPo.tax_idr)}</dd></div>
              <div><dt>Total ({selectedPo.currency})</dt><dd className="num"><strong>{idr(selectedPo.total_idr)}</strong></dd></div>
              <div><dt>Approval</dt><dd>{selectedPo.approved_by ? `${selectedPo.approved_by} (v${selectedPo.approved_version})` : 'Belum disetujui'}</dd></div>
              <div><dt>Status Pengiriman</dt><dd>{selectedPo.dispatch_status}</dd></div>
            </dl>

            <div className="row wrap" style={{ marginTop: 8 }}>
              {selectedPo.status === 'DRAFT' && (
                <button type="button" className="btn sm primary" disabled={busy} onClick={() => runAction(async () => { await api.submitPurchaseOrder(selectedPo.id); flash('PO diajukan untuk approval supervisor.'); })}>
                  Ajukan Approval
                </button>
              )}

              {['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(selectedPo.status) && (
                <div className="row" style={{ gap: 6 }}>
                  <GroupedNumberInput className="input" style={{ width: 90 }} min={1} max={50} placeholder="Qty baru" value={editQty} onValueChange={(raw) => setEditQty(raw)} />
                  <button
                    type="button"
                    className="btn sm"
                    disabled={busy || !editQty}
                    onClick={() => runAction(async () => {
                      const res = await api.updatePurchaseOrderDraft(selectedPo.id, { qty: Number(editQty) });
                      setEditQty('');
                      flash(res.approval_invalidated ? 'Draf diubah; approval sebelumnya dibatalkan otomatis.' : 'Draf PO diperbarui.');
                    })}
                  >
                    Ubah Qty {selectedPo.status === 'APPROVED' ? '(Batal Approval)' : ''}
                  </button>
                </div>
              )}

              {selectedPo.status === 'PENDING_APPROVAL' && isSupervisor && (
                <>
                  <button type="button" className="btn sm primary" disabled={busy} onClick={() => runAction(async () => { await api.approvePurchaseOrder(selectedPo.id, 'Disetujui melalui workbench'); flash('PO disetujui.'); })}>
                    Setujui PO
                  </button>
                  <input className="input" style={{ width: 200 }} placeholder="Alasan penolakan…" value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} />
                  <button type="button" className="btn sm" disabled={busy || !rejectNote.trim()} onClick={() => runAction(async () => { await api.rejectPurchaseOrder(selectedPo.id, rejectNote); setRejectNote(''); flash('PO ditolak.'); })}>
                    Tolak PO
                  </button>
                </>
              )}
              {selectedPo.status === 'PENDING_APPROVAL' && !isSupervisor && (
                <span className="sub">Menunggu persetujuan Supervisor/Owner. Peran Anda tidak berwenang menyetujui PO.</span>
              )}

              {selectedPo.status === 'APPROVED' && canDispatch && (
                <button
                  type="button"
                  className="btn sm primary"
                  disabled={busy}
                  onClick={() => runAction(async () => {
                    await api.dispatchPurchaseOrder(selectedPo.id, `dispatch:${selectedPo.id}:v${selectedPo.version}`);
                    flash('PO dikirim ke tujuan demo. Stok gudang belum bertambah sampai Goods Receipt dicatat.');
                  })}
                >
                  Kirim PO (Dispatch Demo)
                </button>
              )}

              {selectedPo.status === 'DISPATCHED' && selectedPo.dispatch_status === 'failed' && canDispatch && (
                <button type="button" className="btn sm" disabled={busy} onClick={() => runAction(async () => { await api.retryPoNotification(selectedPo.id); flash('Pengiriman ulang Telegram diproses.'); })}>
                  Coba Kirim Ulang Telegram
                </button>
              )}
            </div>

            {selectedPo.status === 'DISPATCHED' && selectedPo.lines[0] && (
              <div className="sub-box">
                <h4>Penerimaan Barang (Goods Receipt)</h4>
                <p className="sub">Stok gudang baru bertambah setelah penerimaan barang dicatat. Sisa belum diterima: <strong>{selectedPo.lines[0].remaining_qty}</strong> dari {selectedPo.lines[0].qty}.</p>
                {selectedPo.lines[0].remaining_qty > 0 && (
                  <div className="row wrap">
                    <GroupedNumberInput className="input" style={{ width: 90 }} min={1} max={selectedPo.lines[0].remaining_qty} value={grQty} onValueChange={(raw) => setGrQty(raw)} />
                    <input className="input" placeholder="Catatan penerimaan (surat jalan / kondisi)…" value={grNotes} onChange={(e) => setGrNotes(e.target.value)} />
                    <button
                      type="button"
                      className="btn sm primary"
                      disabled={busy}
                      onClick={() => runAction(async () => {
                        await api.recordGoodsReceipt(selectedPo.id, {
                          po_line_id: selectedPo.lines[0].id,
                          qty_received: Number(grQty) || 1,
                          idempotency_key: `gr:${selectedPo.id}:${selectedPo.receipts.length + 1}:${grQty}`,
                          notes: grNotes.trim() || undefined,
                        });
                        setGrNotes('');
                        flash('Goods Receipt dicatat dan stok diperbarui.');
                      })}
                    >
                      Catat Penerimaan Barang
                    </button>
                  </div>
                )}
              </div>
            )}

            {selectedPo.audit_events && selectedPo.audit_events.length > 0 && (
              <div className="sub-box">
                <h4>Jejak Audit PO</h4>
                <ul className="compact-list">
                  {selectedPo.audit_events.slice(0, 8).map((ev) => (
                    <li key={ev.id}>
                      <code>{ev.action}</code> ({ev.outcome}) oleh <strong>{ev.actor}</strong> [{ev.actor_role}] — {new Date(ev.created_at).toLocaleString('id-ID')}
                      {ev.reason ? ` · ${ev.reason}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
