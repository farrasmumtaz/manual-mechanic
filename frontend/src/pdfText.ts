/** Reads the text of a PDF in the browser, page by page. The file itself never leaves this device. */
export const MAX_FILE_MB = 60;
const MAX_PAGES = 600;
/** The server takes 4 MB per request, and a character can take three bytes. */
const MAX_BYTES = 3_500_000;
const MAX_PAGE_CHARS = 20000;

export interface PdfText { page_count: number; source_sha256: string; pages: { page: number; text: string }[] }

export async function readPdf(file: File, onPage: (done: number, total: number) => void): Promise<PdfText> {
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`Ukuran file paling besar ${MAX_FILE_MB} MB.`);
  const data = await file.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', data);
  const source_sha256 = [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  const [pdfjs, { default: PdfWorker }] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.min.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker')]);
  const port = new PdfWorker();
  const worker = pdfjs.PDFWorker.create({ port });
  try {
    const pdf = await pdfjs.getDocument({ data, worker }).promise.catch((error: unknown) => {
      throw new Error(error instanceof Error && error.name === 'PasswordException' ? 'PDF ini dikunci kata sandi. Buka kuncinya dulu.' : 'File ini tidak bisa dibaca sebagai PDF.');
    });
    if (pdf.numPages > MAX_PAGES) throw new Error(`Paling banyak ${MAX_PAGES} halaman per manual. Bagi filenya dulu.`);
    const pages: PdfText['pages'] = [];
    for (let page = 1; page <= pdf.numPages; page++) {
      const content = await (await pdf.getPage(page)).getTextContent();
      const text = content.items.map((item) => 'str' in item ? item.str + (item.hasEOL ? '\n' : '') : '').join('').trim().slice(0, MAX_PAGE_CHARS);
      if (text) pages.push({ page, text });
      onPage(page, pdf.numPages);
    }
    if (pages.reduce((sum, { text }) => sum + text.length, 0) < 200) throw new Error('Teks di PDF ini tidak terbaca. PDF hasil scan belum didukung.');
    if (new Blob([JSON.stringify(pages)]).size > MAX_BYTES) throw new Error('Teks manual ini terlalu panjang. Bagi filenya dulu.');
    return { page_count: pdf.numPages, source_sha256, pages };
  } finally { worker.destroy(); port.terminate(); }
}
