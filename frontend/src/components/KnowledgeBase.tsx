import { useRef, useState, type FormEvent } from 'react';
import { api, type KnowledgeAskResponse, type KnowledgeDocumentSummary, type KnowledgeHit } from '../api';
import { useAction } from '../useAction';
import { RequestState, usePolling } from '../usePolling';
import { Empty } from './ui';
import { translate } from '../i18n/translate';

const MATCH: Record<KnowledgeDocumentSummary['applicability_status'], string> = {
  general_reference: 'Panduan umum, tidak khusus satu mesin.',
  unverified_runtime_empty: 'Belum dipastikan cocok dengan mesin di pabrik ini.',
  mapping_unverified: 'Ada catatan kecocokan, tetapi identitas mesinnya belum terverifikasi.',
  verified_assets_mapped: 'Cocok dengan komponen yang identitasnya sudah terverifikasi.',
};
const EXAMPLES = ['Cara memasang LOTO', 'Tekanan nitrogen akumulator', 'Membersihkan pendingin oli', 'Uji kebocoran pompa'];
const NO_FILTER = { document_number: '', manufacturer: '', model: '', series: '' };

interface Result { query: string; hits: KnowledgeHit[]; answer: KnowledgeAskResponse | null }

/** The passage repeats its heading, holds "Label: text" lines, and may be cut off by the server. */
function Passage({ hit }: { hit: KnowledgeHit }) {
  const text = (hit.text.startsWith(`${hit.heading}.`) ? hit.text.slice(hit.heading.length + 1) : hit.text).trim();
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  return <>{lines.map((line, i) => {
    const label = /^([A-Z][^:.]{2,28}): (.+)$/.exec(line);
    const end = i === lines.length - 1 && !/[.!?)]$/.test(line.trim()) ? '…' : '';
    return <p key={i}>{label ? <><b>{label[1]}:</b> {label[2]}</> : line}{end}</p>;
  })}</>;
}

function DocumentRow({ doc, onSearch }: { doc: KnowledgeDocumentSummary; onSearch?: () => void }) {
  return <li><details>
    <summary><span>{doc.title}</span><small>{[doc.manufacturer, doc.document_number, translate(`${doc.chunk_count} bagian`)].filter(Boolean).join(', ')}</small></summary>
    <p className="sub">{MATCH[doc.applicability_status]}</p>
    <ul className="doc-sections">{doc.sections.map((s) => <li key={`${s.section}-${s.heading}`}><span className="mono">{s.section}</span><span>{s.heading}{s.printed_page ? `, halaman ${s.printed_page}` : ''}</span></li>)}</ul>
    {(onSearch || doc.url) && <p className="row wrap">
      {onSearch && <button type="button" className="btn" onClick={onSearch}>Cari di manual ini</button>}
      {doc.url && <a href={doc.url} target="_blank" rel="noreferrer">Buka sumbernya (tab baru)</a>}</p>}
    <details className="doc-origin"><summary>Asal dokumen</summary><dl className="plain-rows">
      {([['Penerbit', doc.publisher], ['Revisi', doc.revision], ['Salinan dari', doc.source_host], ['Hak isi', doc.rights_status], ['Nama file', doc.file], ['SHA-256', doc.source_sha256]] as const)
        .map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl></details>
  </details></li>;
}

export default function KnowledgeBase({ demo = false }: { demo?: boolean }) {
  const library = usePolling(api.knowledgeDocuments, 300000, true, ['knowledge-documents'], 300000);
  const docs = library.data ?? [];
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(NO_FILTER);
  const [result, setResult] = useState<Result | null>(null);
  const [asking, setAsking] = useState(false);
  const { busy, error, run } = useAction();
  const input = useRef<HTMLInputElement>(null);
  const filtered = Object.values(filter).some((v) => v.trim());
  const numbered = docs.filter((d) => d.document_number);
  const makers = [...new Set(docs.flatMap((d) => d.manufacturer ?? []))];

  const search = (text: string, ask: boolean) => {
    const q = text.trim();
    if (!q || demo) return;
    setAsking(ask);
    const value = (v: string) => v.trim() || undefined;
    const body = { query: q, k: 5, document_number: value(filter.document_number), manufacturer: value(filter.manufacturer), model: value(filter.model), series: value(filter.series) };
    void run(async () => {
      const reply = ask ? await api.knowledgeAsk(body) : null;
      const { hits } = reply ?? await api.knowledgeSearch(body);
      setResult({ query: q, hits, answer: reply });
    });
  };
  const submit = (event: FormEvent) => { event.preventDefault(); search(query, false); };
  const set = (key: keyof typeof NO_FILTER) => (event: { target: { value: string } }) => setFilter({ ...filter, [key]: event.target.value });
  const searchIn = (number: string) => { setFilter({ ...NO_FILTER, document_number: number }); input.current?.focus(); };
  const answer = result?.answer;

  return <div className="page knowledge-page">
    <div className="page-head"><div><h1>Basis pengetahuan</h1><p>Cari isi panduan perawatan dan manual pabrikan. Halaman ini hanya untuk membaca.</p></div></div>

    <section className="card card-b knowledge-search" aria-label="Cari di manual">
      <form onSubmit={submit}>
        <label className="field" htmlFor="knowledge-query">Apa yang ingin Anda cari?</label>
        <div className="knowledge-bar">
          <input ref={input} id="knowledge-query" className="input" type="search" maxLength={500} disabled={demo} placeholder="Misalnya: tekanan nitrogen akumulator" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button type="submit" className="btn primary" disabled={demo || busy || !query.trim()}>{busy && !asking ? 'Mencari…' : 'Cari'}</button>
          <button type="button" className="btn" disabled={demo || busy || !query.trim()} onClick={() => search(query, true)}>{busy && asking ? 'Mencari jawaban…' : 'Minta jawaban'}</button>
        </div>
        {demo ? <p className="sub">Pencarian belum tersedia di mode demo. Daftar dokumen di bawah tetap bisa dibuka.</p>
          : <div className="knowledge-examples">{EXAMPLES.map((x) => <button key={x} type="button" className="chip" disabled={busy} onClick={() => { setQuery(x); search(x, false); }}>{x}</button>)}</div>}
        {!demo && <details><summary>Persempit pencarian{filtered ? ' (aktif)' : ''}</summary>
          <div className="knowledge-filters">
            <label className="field">Dokumen<select className="sel" value={filter.document_number} onChange={set('document_number')}><option value="">Semua dokumen</option>{numbered.map((d) => <option key={d.file} value={d.document_number!}>{d.document_number}, {d.title}</option>)}</select></label>
            <label className="field">Produsen<select className="sel" value={filter.manufacturer} onChange={set('manufacturer')}><option value="">Semua produsen</option>{makers.map((m) => <option key={m} value={m}>{m}</option>)}</select></label>
            <label className="field">Model<input className="input" placeholder="Misalnya: HAB" value={filter.model} onChange={set('model')} /></label>
            <label className="field">Seri<input className="input" placeholder="Misalnya: 4X" value={filter.series} onChange={set('series')} /></label>
          </div></details>}
        {filtered && <p className="row wrap knowledge-active"><span>Hanya mencari di: {Object.values(filter).filter((v) => v.trim()).join(', ')}</span><button type="button" className="link-button" onClick={() => setFilter(NO_FILTER)}>Cari di semua dokumen</button></p>}
      </form>
      {error && <p className="notice bad" role="alert">{error}</p>}
    </section>

    <div aria-live="polite" aria-busy={busy}>{result && <section className="knowledge-results" aria-labelledby="knowledge-result-title">
      <div className="row wrap knowledge-result-head"><h2 id="knowledge-result-title">{result.hits.length ? `${result.hits.length} bagian paling cocok untuk “${result.query}”` : `Tidak ada hasil untuk “${result.query}”`}</h2>
        <button type="button" className="btn" onClick={() => { setResult(null); setQuery(''); input.current?.focus(); }}>Hapus hasil</button></div>
      {answer && <div className={`card card-b knowledge-answer${answer.abstained ? ' is-unsure' : ''}`}>
        <h3>{answer.abstained ? 'Manual belum cukup untuk menjawab' : answer.mode === 'llm_grounded' ? 'Jawaban AI dari manual' : 'Kutipan langsung dari manual'}</h3>
        <p className="knowledge-text">{answer.mode === 'extractive_grounded' ? 'Tidak ada jawaban yang disusun AI. Baca bagian manual yang paling cocok di bawah ini.' : answer.answer}</p>
        {answer.mode === 'llm_grounded' && <p className="sub">Tanda seperti [E1] menunjuk ke bagian manual di bawah.</p>}
      </div>}
      {result.hits.length > 0 ? <>
        <p className="notice warn">{answer?.safety_notice ?? 'Isi ini belum tentu cocok dengan mesin Anda. Pastikan dulu tipe komponennya sebelum dipakai untuk bekerja.'}</p>
        <ol className="card knowledge-hits">{result.hits.map((hit, i) => <li key={`${hit.source}-${hit.locator}-${i}`}>
          <h3>{answer?.mode === 'llm_grounded' && <span className="mono">E{i + 1} </span>}{hit.heading}</h3>
          <p className="sub">{hit.citation}{hit.document?.url && <>. <a href={hit.document.url} target="_blank" rel="noreferrer">Buka sumbernya (tab baru)</a></>}</p>
          <p className="sub">{hit.scope === 'specific' ? 'Manual pabrikan. Kecocokan dengan mesin Anda belum dipastikan di sini.' : MATCH.general_reference}</p>
          <Passage hit={hit} />
        </li>)}</ol>
      </> : !answer && <p>{filtered ? 'Coba cari di semua dokumen, atau pakai kata lain.' : 'Coba kata yang lebih umum, misalnya nama bagian mesinnya.'}</p>}
    </section>}</div>

    <section aria-labelledby="knowledge-library-title">
      <h2 id="knowledge-library-title" className="knowledge-library-title">Semua dokumen</h2>
      {(library.error || !library.data) && <RequestState {...library} retry={library.refresh} showUpdated={false} />}
      {library.data && (!docs.length ? <Empty>Belum ada dokumen.</Empty> : <div className="knowledge-library">
        {([['Panduan perawatan', 'general'], ['Manual pabrikan', 'specific']] as const).map(([title, scope]) => {
          const list = docs.filter((d) => d.scope === scope);
          return list.length > 0 && <div key={scope} className="card card-b"><h3>{title}</h3>
            <ul className="doc-list">{list.map((d) => <DocumentRow key={d.file} doc={d} onSearch={d.document_number && !demo ? () => searchIn(d.document_number!) : undefined} />)}</ul></div>;
        })}
      </div>)}
    </section>
  </div>;
}
