import { useState } from 'react';
import { LANGUAGES, setLanguage, useLanguage } from '../i18n/language';
import type { Language } from '../i18n/translate';

/** The word "Language" stays readable to someone who cannot read the language now on screen. */
export default function LanguageSelect() {
  const current = useLanguage();
  const [failed, setFailed] = useState(false);
  const choose = (next: Language) => { setFailed(false); setLanguage(next).catch(() => setFailed(true)); };
  return (
    <>
      <label className="ctl"><span>Bahasa{current !== 'en' && <span lang="en" translate="no"> / Language</span>}</span>
        <select className="sel" value={current} onChange={(event) => choose(event.target.value as Language)}>
          {LANGUAGES.map(([code, name]) => <option key={code} value={code} lang={code} translate="no">{name}</option>)}
        </select>
      </label>
      {failed && <p className="notice bad" role="alert">Bahasa belum bisa dimuat. Periksa koneksi lalu coba lagi.</p>}
    </>
  );
}
