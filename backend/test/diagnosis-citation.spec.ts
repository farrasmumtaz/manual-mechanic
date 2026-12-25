import { Test } from '@nestjs/testing';
import { DbService } from '../src/db/db.service';
import { FAULT_QUERY, supportingHits } from '../src/domain';
import { RagService } from '../src/rag/rag.service';

/** Bagian yang benar-benar membahas gangguan itu di panduan umum yang ikut repo. */
const SECTION: Record<string, RegExp> = { pump: /pompa/i, valve: /katup/i, cooler: /pendingin|suhu oli/i, accumulator: /akumulator|pre-charge/i };

it.each(Object.keys(SECTION))('sitasi diagnosis %s hanya dari bagian yang membahasnya', async (fault) => {
  const mod = await Test.createTestingModule({ providers: [DbService, RagService] }).compile();
  await mod.init();
  const rag = mod.get(RagService);
  await rag.build();
  const found = await rag.search(FAULT_QUERY[fault], 5, 'manual');
  const hits = supportingHits(found, fault);
  expect(hits.length).toBeGreaterThan(0);
  for (const hit of hits) expect(hit.heading).toMatch(SECTION[fault]);
  expect(hits[0].text).toContain('Tindakan:');
  await mod.close();
});

it('manual pabrikan terverifikasi tetap di depan, dan tanpa bagian yang cocok tidak ada sitasi', () => {
  const general = { heading: '1.3 Pendingin oli tidak efisien', text: 'Tindakan: bersihkan', scope: 'general' };
  const simulated = { heading: '1.3 Pendingin', text: 'x', scope: 'specific', provenance: 'SIMULATION_REFERENCE' };
  const oem = { heading: '9 Startup', text: 'x', scope: 'specific', provenance: 'VERIFIED_OEM' };
  expect(supportingHits([general, oem], 'valve')).toEqual([oem]);
  expect(supportingHits([general, simulated], 'pump')).toEqual([]);
  expect(supportingHits(undefined, 'pump')).toEqual([]);
});
