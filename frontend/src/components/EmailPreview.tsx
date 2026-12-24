/** What the supervisor or technician would receive by email. Demo only: nothing is sent. */
export default function EmailPreview({ recipient, message, pumpId, onOpen }: { recipient: string; message: string; pumpId?: string | null; onOpen?: () => void }) {
  const approval = message.startsWith('PERSETUJUAN DIPERLUKAN');
  return <article className="email-preview" aria-label="Pratinjau email">
    <header><span className="demo-tag">Simulasi, tidak dikirim</span>
      <dl><div><dt>Kepada</dt><dd>{recipient === 'supervisor' ? 'Supervisor' : recipient}</dd></div>
        <div><dt>Subjek</dt><dd><b>{approval ? 'Perlu persetujuan Anda' : 'Pemberitahuan pekerjaan'}</b>{pumpId && <> · {pumpId}</>}</dd></div></dl></header>
    <p>{message.replace(/^PERSETUJUAN DIPERLUKAN /, '')}</p>
    {onOpen && <button type="button" className="btn sm primary" onClick={onOpen}>Buka masalah</button>}
  </article>;
}
