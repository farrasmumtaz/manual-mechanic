import { translate } from './i18n/translate';

/** Where Enterprise requests go. */
export const SALES_EMAIL = 'manualmechanic10@gmail.com';

const FORM: [string, string[]][] = [
  ['Perusahaan', ['Nama perusahaan', 'Bidang usaha', 'Kota']],
  ['Kontak', ['Nama', 'Jabatan', 'Nomor WhatsApp']],
  ['Kebutuhan', ['Jumlah mesin', 'Jenis mesin', 'Jumlah lokasi', 'Jumlah pengguna', 'Rencana mulai']],
];

/**
 * A new email holding a form to fill in, in the reader's language. An email link carries plain text only.
 * Outlook on Windows cuts links at about 2,000 characters and Japanese takes nine per letter, so keep the form short.
 */
export function quoteEmail(plan: string): string {
  const body = [
    translate('Halo tim ManualMechanic,'), '',
    translate(`Kami ingin meminta penawaran paket ${plan}.`),
    ...FORM.flatMap(([title, fields]) => ['', translate(title).toUpperCase(), ...fields.map((field) => `${translate(field)}: `)]),
    '', `${translate('Pertanyaan atau kebutuhan lain')}:`, '',
  ].join('\r\n');
  return `mailto:${SALES_EMAIL}?subject=${encodeURIComponent(`Subscription ${plan}`)}&body=${encodeURIComponent(body)}`;
}
