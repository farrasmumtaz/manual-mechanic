import { WO_LABEL } from './components/ui';
import { language, translate } from './i18n/translate';

/** Lines the server adds to an answer the AI wrote. The answer itself has no fixed sentences to look up. */
const ADDED = /^(?:Tindakan tersimpan: |Catatan sistem: |Rencana tindakan menunggu |Khusus .+ Belum tentu cocok |Jawaban AI lengkap sedang gagal )/;
/** One label with a list behind it, which may be longer than the dictionary accepts as one text. */
const LIST = /^(Status unit|Stok|Work order terbuka|Sumber|Tindakan tersimpan): (.+?)(\.?)$/;
/** One sensor value of an answer, with the healthy value or the reason it is not the condition now. */
const FACT = /^(Tekanan|Daya motor|Debit|Suhu|Getaran|Efisiensi pendingin|Daya pendingin|Efisiensi sistem): (\S+ \S+)(?: \((.+)\))?$/;
/** What moved a score: a list of sensors inside the sentence. */
const MOVED = /^(Yang paling memengaruhi skor .+?: )(.+)(\. Ini penjelasan skor, bukan penyebab kerusakan)$/;
const RANKED = /^(\d+\. Pump-\d+) \(([^,]+), (.+)\)$/;

const word = (state: string) => translate(state === 'ml_error' ? 'belum bisa dinilai' : state);

function item(label: string, text: string): string {
  const found = label === 'Status unit' ? /^(\S+) (.+)$/.exec(text) : label === 'Stok' ? /^(.*) = (.*) \((.*)\)$/.exec(text) : label === 'Work order terbuka' ? /^(.*) \((.*)\)$/.exec(text) : null;
  if (!found) return translate(text);
  if (label === 'Status unit') return `${found[1]} ${word(found[2])}`;
  if (label === 'Stok') return `${translate(found[1])} = ${found[2]} (${translate(found[3])})`;
  return `${found[1]} (${translate((WO_LABEL[found[2]] ?? found[2]).toLowerCase())})`;
}

function line(text: string): string {
  if (text.startsWith('- ')) return `- ${line(text.slice(2))}`;
  const list = LIST.exec(text);
  if (list) return translate(`${list[1]}: …${list[1] === 'Tindakan tersimpan' ? '.' : ''}`).replace('…', () => list[2].split('; ').map((part) => item(list[1], part)).join('; '));
  const fact = FACT.exec(text);
  if (fact) return `${translate(fact[1])}: ${fact[2]}${fact[3] ? ` (${translate(fact[3])})` : ''}`;
  const moved = MOVED.exec(text);
  if (moved) return translate(`${moved[1]}…${moved[3]}`).replace('…', () => moved[2].split('; ').map(translate).join('; '));
  const ranked = RANKED.exec(text);
  if (ranked) return `${ranked[1]} (${word(ranked[2])}, ${translate(ranked[3])})`;
  return translate(text.replace(/: ml_error(?=[ .])/, () => `: ${word('ml_error')}`));
}

/**
 * An answer of the assistant in the chosen language. The server's own sentences are translated;
 * words of the AI and of a manual stay as they were written.
 */
export function translateReply(text: string): string {
  if (language() === 'id') return text;
  const lines = text.split('\n'), own = line(lines[0]) !== lines[0];
  let quoted = false;
  return lines.map((part) => {
    if (!part) quoted = false;
    if (!own) return ADDED.test(part) ? line(part) : part;
    if (/^\d+\. /.test(part) && !RANKED.test(part)) quoted = true;
    return quoted && !part.startsWith('Sumber: ') ? part : line(part);
  }).join('\n');
}
