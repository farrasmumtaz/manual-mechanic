import { useEffect, useState, type FormEvent } from 'react';
import {
  api,
  type KnowledgeAskResponse,
  type KnowledgeDocumentSummary,
  type KnowledgeExploreResponse,
} from '../api';
import { errorMessage } from '../usePolling';

const APP_STATUS_LABEL: Record<KnowledgeDocumentSummary['applicability_status'], string> = {
  general_reference: 'Referensi umum (non-spesifik aset)',
  unverified_runtime_empty: 'Belum berlaku pada aset mana pun (applicability kosong)',
  verified_assets_mapped: 'Terpetakan ke aset terverifikasi',
};

export default function KnowledgeBase() {
  const [docs, setDocs] = useState<KnowledgeDocumentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');

  const [query, setQuery] = useState('nitrogen 99,99% akumulator HAB');
  const [manufacturer, setManufacturer] = useState('');
  const [model, setModel] = useState('');
  const [series, setSeries] = useState('');
  const [docNo, setDocNo] = useState('');
  const [busy, setBusy] = useState(false);
  const [searchErr, setSearchErr] = useState('');
  const [exploreRes, setExploreRes] = useState<KnowledgeExploreResponse | null>(null);
  const [askRes, setAskRes] = useState<KnowledgeAskResponse | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    api
      .knowledgeDocuments(ctrl.signal)
      .then((list) => {
        setDocs(list);
        setLoadErr('');
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name !== 'AbortError') setLoadErr(errorMessage(err));
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, []);

  const payload = () => ({
    query: query.trim(),
    k: 5,
    manufacturer: manufacturer.trim() || undefined,
    model: model.trim() || undefined,
    series: series.trim() || undefined,
    document_number: docNo.trim() || undefined,
  });

  const runSearch = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!query.trim() || busy) return;
    setBusy(true);
    setSearchErr('');
    try {
      const res = await api.knowledgeSearch(payload());
      setExploreRes(res);
      setAskRes(null);
    } catch (err: unknown) {
      setSearchErr(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const runAsk = async () => {
    if (!query.trim() || busy) return;
    setBusy(true);
    setSearchErr('');
    try {
      const res = await api.knowledgeAsk(payload());
      setAskRes(res);
      setExploreRes({
        context: res.context,
        read_only: res.read_only,
        applicability_disclaimer: res.applicability_disclaimer,
        hits: res.hits,
      });
    } catch (err: unknown) {
      setSearchErr(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const totalChunks = docs.reduce((s, d) => s + d.chunk_count, 0);
  const specificDocs = docs.filter((d) => d.scope === 'specific').length;
  const generalDocs = docs.filter((d) => d.scope === 'general').length;

  return (
    <div className="page">
      <div className="head-row">
        <div>
          <h1>Basis Pengetahuan &amp; Referensi Manual</h1>
          <p className="sub">
            Konteks eksplorasi <strong>read-only</strong>: menampilkan referensi dokumen teknis tanpa mengklaim
            applicability terhadap aset pabrik dan tanpa memicu work order atau pengadaan.
          </p>
        </div>
      </div>

      <p className="notice warn" role="note">
        <strong>Pemisahan Konteks:</strong> Diagnosis aset tetap mewajibkan verifikasi identitas komponen dan bukti
        applicability. Dokumen pabrikan berstatus <code>applicability: []</code> hanya dapat ditelusuri di halaman ini.
      </p>

      {/* Document Overview */}
      <section className="grid-4" aria-label="Ringkasan Basis Pengetahuan" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="sub">Total Dokumen</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{docs.length}</div>
        </div>
        <div className="card">
          <div className="sub">Referensi Umum / Spesifik</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{generalDocs} / {specificDocs}</div>
        </div>
        <div className="card">
          <div className="sub">Total Bagian Terindeks</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalChunks}</div>
        </div>
        <div className="card">
          <div className="sub">Mode Eksplorasi</div>
          <div style={{ fontSize: '1rem', fontWeight: 600 }}>Read-only · Non-aset</div>
        </div>
      </section>

      {/* Search Playground & Evidence Q&A */}
      <section className="card" style={{ marginTop: 16 }} aria-label="Search Playground dan Tanya Berbasis Bukti">
        <h2>Eksplorasi Referensi &amp; Tanya Jawab Berbasis Bukti</h2>
        <form onSubmit={runSearch} className="col" style={{ gap: 10, marginTop: 10 }}>
          <div className="row wrap" style={{ gap: 8 }}>
            <input
              className="inp"
              style={{ flex: '2 1 280px' }}
              aria-label="Pertanyaan atau kata kunci referensi"
              placeholder="Contoh: nitrogen 99,99% akumulator HAB atau jadwal pemeriksaan berkala"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <input
              className="inp"
              style={{ flex: '1 1 130px' }}
              aria-label="Filter produsen"
              placeholder="Produsen (mis. Bosch Rexroth)"
              value={manufacturer}
              onChange={(e) => setManufacturer(e.target.value)}
            />
            <input
              className="inp"
              style={{ flex: '1 1 100px' }}
              aria-label="Filter model"
              placeholder="Model (mis. HAB)"
              value={model}
              onChange={(e) => setModel(e.target.value)}
            />
            <input
              className="inp"
              style={{ flex: '1 1 90px' }}
              aria-label="Filter seri"
              placeholder="Seri (mis. 4X)"
              value={series}
              onChange={(e) => setSeries(e.target.value)}
            />
            <input
              className="inp"
              style={{ flex: '1 1 120px' }}
              aria-label="Filter nomor dokumen"
              placeholder="No. Dok (RE 50170-B)"
              value={docNo}
              onChange={(e) => setDocNo(e.target.value)}
            />
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <button type="submit" className="btn pri" disabled={busy || !query.trim()}>
              {busy ? 'Memproses...' : 'Cari Referensi'}
            </button>
            <button type="button" className="btn" disabled={busy || !query.trim()} onClick={runAsk}>
              Tanya Berbasis Bukti
            </button>
          </div>
        </form>

        {searchErr && <p className="notice err" role="alert" style={{ marginTop: 10 }}>{searchErr}</p>}

        {askRes && (
          <div className="card" style={{ marginTop: 12, borderLeft: '4px solid var(--acc)' }}>
            <div className="row wrap" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>{askRes.abstained ? 'Abstention (Bukti Tidak Mencukupi)' : 'Jawaban Berbasis Bukti'}</strong>
              <span className="sub">Mode: <code>{askRes.mode}</code> · Read-only</span>
            </div>
            <p style={{ whiteSpace: 'pre-wrap', marginTop: 8 }}>{askRes.answer}</p>
            <p className="notice warn" style={{ marginTop: 8 }}>{askRes.safety_notice}</p>
          </div>
        )}

        {exploreRes && (
          <div style={{ marginTop: 12 }}>
            <div className="sub" style={{ marginBottom: 8 }}>{exploreRes.applicability_disclaimer}</div>
            {exploreRes.hits.length === 0 ? (
              <p className="sub">Tidak ada bagian referensi yang cocok dengan query dan filter saat ini.</p>
            ) : (
              <div className="col" style={{ gap: 8 }}>
                {exploreRes.hits.map((h, idx) => (
                  <article key={`${h.source}-${h.locator}-${idx}`} className="card">
                    <div className="row wrap" style={{ justifyContent: 'space-between', gap: 8 }}>
                      <strong>{h.heading}</strong>
                      <span className="sub">Skor: <code>{h.score.toFixed(3)}</code> · {h.scope ?? 'general'}</span>
                    </div>
                    <p style={{ marginTop: 6 }}>{h.text}</p>
                    <div className="sub" style={{ marginTop: 6 }}>
                      <strong>Sitasi:</strong> {h.citation}
                      {h.document?.url && (
                        <>
                          {' · '}
                          <a href={h.document.url} target="_blank" rel="noreferrer">
                            Tautan sumber resmi
                          </a>
                        </>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Document Library, Metadata, Provenance & Applicability Status */}
      <section style={{ marginTop: 16 }} aria-label="Pustaka Dokumen">
        <h2>Pustaka Dokumen &amp; Provenance</h2>
        {loading && <p className="sub">Memuat daftar dokumen...</p>}
        {loadErr && <p className="notice err">{loadErr}</p>}
        <div className="col" style={{ gap: 10, marginTop: 10 }}>
          {docs.map((d) => (
            <article key={d.file} className="card">
              <div className="row wrap" style={{ justifyContent: 'space-between', gap: 8 }}>
                <div>
                  <strong>{d.title}</strong>
                  <div className="sub">
                    File: <code>{d.file}</code> · Bagian: {d.chunk_count} · Scope: <code>{d.scope}</code>
                  </div>
                </div>
                <span className={`pill ${d.applicability_status === 'verified_assets_mapped' ? 'ok' : ''}`}>
                  {APP_STATUS_LABEL[d.applicability_status]}
                </span>
              </div>

              {(d.manufacturer || d.document_number || d.rights_status) && (
                <div className="sub" style={{ marginTop: 8, display: 'grid', gap: 4 }}>
                  <div>
                    <strong>Produsen / Penerbit:</strong> {d.manufacturer ?? '-'} / {d.publisher ?? '-'}
                    {d.source_host && <> · <strong>Host salinan:</strong> {d.source_host}</>}
                  </div>
                  <div>
                    <strong>Dokumen:</strong> {d.document_number ?? '-'} (rev. {d.revision ?? '-'}) ·{' '}
                    <strong>Hak konten:</strong> <code>{d.rights_status ?? '-'}</code>
                  </div>
                  {d.source_sha256 && (
                    <div>
                      <strong>SHA-256 sumber:</strong> <code>{d.source_sha256}</code>
                    </div>
                  )}
                  {d.url && (
                    <div>
                      <strong>Sumber resmi:</strong>{' '}
                      <a href={d.url} target="_blank" rel="noreferrer">
                        {d.url}
                      </a>
                    </div>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
