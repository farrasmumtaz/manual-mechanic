import type { AssignmentOptions } from '../types';
import { translateList } from '../i18n/translate';

export type Candidate = Pick<AssignmentOptions['technicians'][number], 'id' | 'name' | 'skill' | 'level' | 'current' | 'eligible' | 'reason'>;

/** Choice cards instead of a dropdown, so the reason someone cannot be picked is visible at once. */
export default function TechnicianPicker({ people, value, onChange, disabled, autoLabel = 'Pilihkan untuk saya', autoText = 'Sistem memilih teknisi yang cocok dan tersedia.' }: {
  people: Candidate[]; value: string; onChange: (id: string) => void; disabled?: boolean; autoLabel?: string; autoText?: string;
}) {
  const sorted = [...people].sort((a, b) => Number(b.current) - Number(a.current) || Number(b.eligible) - Number(a.eligible));
  const card = (id: string, name: string, text: string, off = false) => (
    <label key={id || 'auto'} className={`choice${value === id ? ' is-on' : ''}${off ? ' is-off' : ''}`}>
      <input type="radio" name="technician" value={id} checked={value === id} disabled={disabled || off} onChange={() => onChange(id)} />
      <span><b>{name}</b><small>{text}</small></span>
    </label>
  );
  const person = (t: Candidate) => card(t.id, t.name ?? t.id, translateList([t.skill === 'listrik' ? 'Ahli listrik' : t.skill === 'mekanik' ? 'Ahli mekanik' : t.skill ?? 'Keahlian belum diisi', t.level === 'senior' ? 'senior' : t.level === 'junior' ? 'junior' : '', t.current ? 'ditugaskan sekarang' : t.eligible ? 'tersedia' : t.reason ?? 'tidak tersedia']), !t.eligible && !t.current);
  const open = sorted.filter(t => t.eligible || t.current), blocked = sorted.filter(t => !t.eligible && !t.current);
  return <fieldset className="choices" aria-label="Pilih teknisi">
    {card('', autoLabel, autoText)}
    {open.map(person)}
    {blocked.length > 0 && <details className="choices-blocked"><summary>{blocked.length} orang lain tidak bisa dipilih</summary><div className="choices">{blocked.map(person)}</div></details>}
  </fieldset>;
}
