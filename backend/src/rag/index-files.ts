import * as fs from 'fs';
import { createHash } from 'crypto';
import { StringDecoder } from 'string_decoder';

/** Bounded file reads, including UTF-8 split across buffer boundaries. */
export function* readJsonLines(file: string): Generator<unknown> {
  const fd = fs.openSync(file, 'r');
  const buffer = Buffer.alloc(65536);
  const decoder = new StringDecoder('utf8');
  let pending = '';
  try {
    for (;;) {
      const n = fs.readSync(fd, buffer, 0, buffer.length, null);
      pending += n ? decoder.write(buffer.subarray(0, n)) : decoder.end();
      let end: number;
      while ((end = pending.indexOf('\n')) >= 0) {
        const line = pending.slice(0, end); pending = pending.slice(end + 1);
        if (line.trim()) yield JSON.parse(line);
      }
      if (pending.length > 16 * 1024 * 1024) throw new Error('INDEX_LINE_LIMIT');
      if (!n) break;
    }
    if (pending.trim()) yield JSON.parse(pending);
  } finally { fs.closeSync(fd); }
}

export function fileHash(file: string): string {
  const fd = fs.openSync(file, 'r'); const hash = createHash('sha256'); const buffer = Buffer.alloc(65536);
  try {
    let n: number;
    while ((n = fs.readSync(fd, buffer, 0, buffer.length, null))) hash.update(buffer.subarray(0, n));
  } finally { fs.closeSync(fd); }
  return hash.digest('hex');
}
