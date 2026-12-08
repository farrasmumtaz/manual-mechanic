import test from 'node:test';
import assert from 'node:assert/strict';
import {scenes,timeline,totalFrames,fps} from '../src/story.mjs';

test('pitch stays within competition duration with no gaps or overlapping scenes',()=>{
  const cuts=timeline();
  assert.equal(totalFrames(),260*fps);
  assert.equal(new Set(cuts.map(s=>s.id)).size,cuts.length);
  for(let i=1;i<cuts.length;i++) assert.equal(cuts[i].from,cuts[i-1].from+cuts[i-1].durationInFrames);
  assert.ok(cuts.every(s=>s.narration.trim().length>0));
});

test('spoken copy does not claim physical sensors, online retraining or field accuracy',()=>{
  const text=scenes.map(s=>s.narration).join(' ');
  assert.match(text,/bukan pemasangan sensor fisik/);
  assert.match(text,/belum menjadi jaminan akurasi lapangan/);
  assert.match(text,/dua ratus lima tes/);
  assert.ok(!/131 tes|pelatihan ulang otomatis|akurasi lapangan 99/.test(text));
});
