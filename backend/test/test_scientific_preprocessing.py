"""Targeted offline regressions; synthetic fixtures are not pilot measurements."""
import copy
import csv
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts' / 'preprocess-scientific-papers.py'
spec = importlib.util.spec_from_file_location('scientific_preprocess', SCRIPT)
p = importlib.util.module_from_spec(spec)
spec.loader.exec_module(p)
DOI = '10.3390/test123'


def fixture_pages():
    return [
        'Research title\nTest Author\nPublished: 9 January 2021\n' + DOI + '\n'
        'https://creativecommons.org/licenses/by/4.0/\nAbstract: synthetic research.\n'
        + '\n'.join(f'Observation {i}: Hydraulic pressure evidence is retained with its physical page and source offset.' for i in range(25)),
        'Journal 2021, 1, 1 2 of 3\n1. Methods\n'
        + '\n'.join(f'Method {i}: Different synthetic sensor measurements preserve scientific uncertainty and verification.' for i in range(25)),
        'Journal 2021, 1, 1 3 of 3\n2. Conclusion\nA retained conclusion before the bibliography.\nReferences\n1. Reference text must not be indexed.\n',
    ]


def record():
    return {'response': {'message': {'DOI': DOI, 'title': ['Research title'], 'author': [{'given': 'Test', 'family': 'Author'}],
            'published': {'date-parts': [[2021, 1, 9]]}, 'publisher': 'Test Publisher', 'container-title': ['Test Journal'],
            'type': 'journal-article', 'license': [{'content-version': 'vor', 'delay-in-days': 0, 'URL': p.LICENSE}]}},
            'endpoint': 'https://api.crossref.org/works/' + DOI.replace('/', '%2F'), 'retrieved_at': '2026-12-21T00:00:00Z'}


class PreprocessingTests(unittest.TestCase):
    def test_local_batch_is_offline_and_replay_safe_with_placeholder_doi(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            corpus, out = root / 'corpus', root / 'out'
            corpus.mkdir()
            data = b'local-research-fixture'
            (corpus / 'paper.pdf').write_bytes(data)
            row = {'path': 'paper.pdf', 'sha256': p.sha(data), 'title': 'Research title',
                   'authors': 'Test Author', 'year': '2021', 'doi_candidate': '10.3390/xxxx',
                   'domain_screen': 'core_hydraulics', 'disposition': 'hold_for_curation'}
            audit = root / 'audit.csv'
            with audit.open('w', encoding='utf8', newline='') as f:
                writer = csv.DictWriter(f, fieldnames=list(row))
                writer.writeheader()
                writer.writerow(row)
            reader = type('Reader', (), {'is_encrypted': False, 'pages': [type('Page', (), {'extract_text': lambda self, t=t: t})() for t in fixture_pages()]})()
            with patch.object(p, 'PdfReader', return_value=reader) as extractor, patch.object(p.urllib.request, 'urlopen') as network:
                result = p.preprocess(audit, corpus, out, offline=True, all_candidates=True, local_research=True)
                self.assertEqual(len(result['staged']), 1)
                self.assertEqual(result['staged'][0]['doi'], '')
                replay = p.preprocess(audit, corpus, out, offline=True, all_candidates=True, local_research=True)
                self.assertEqual(len(replay['skipped']), 1)
                self.assertEqual(replay['quarantined'], [])
                self.assertEqual(extractor.call_count, 1)
                network.assert_not_called()

    def test_local_core_metadata_accepts_missing_doi_registry_and_any_license(self):
        row = {'title': 'Research title', 'authors': 'Test Author', 'year': '2021', 'license_declared': 'CC-BY-NC-ND'}
        with patch.object(p.urllib.request, 'urlopen') as network:
            bib = p.local_metadata(row, fixture_pages(), 'a' * 64)
            self.assertEqual(bib['doi'], '')
            self.assertEqual(bib['license'], 'CC-BY-NC-ND')
            self.assertEqual(bib['source_id'], 'sha256:' + 'a' * 64)
            network.assert_not_called()
        for field in ['title', 'authors', 'year']:
            invalid = {**row, field: ''}
            with self.subTest(field=field), self.assertRaises(p.Quarantine):
                p.local_metadata(invalid, fixture_pages(), 'a' * 64)
        with self.assertRaises(p.Quarantine):
            p.local_metadata({**row, 'year_basis': 'arxiv_identifier_year_not_publication_year'}, fixture_pages(), 'a' * 64)

    def test_local_chunks_isolate_risky_content_and_keep_exact_source_spans(self):
        import importlib.util
        spec = importlib.util.spec_from_file_location('review', SCRIPT.with_name('review-scientific-pilot.py'))
        review = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(review)
        raw = ['Valid narrative about sensors and independent maintenance verification.\nP = F / A\nMore valid prose about uncertainty and human authorization.\n']
        pages = [{'pdf_page': 1, 'printed_page': '1', 'lines': p.page_lines(raw[0])}]
        chunks = p.make_chunks(pages, '', 'a' * 64, risk_check=review.page_risks)
        self.assertEqual(len(chunks), 3)
        self.assertEqual(review.page_risks([{'text': chunks[0]['text']}]), [])
        self.assertTrue(review.page_risks([{'text': chunks[1]['text']}]))
        self.assertEqual(review.page_risks([{'text': chunks[2]['text']}]), [])
        p.validate_citations(chunks, raw)

    def test_rejects_placeholder_doi(self):
        with self.assertRaisesRegex(p.Quarantine, 'INVALID_OR_PLACEHOLDER'):
            p.canonical_doi('10.1287/xxxx.0000.0000')

    def test_verifies_bibliography_and_explicit_vor_license(self):
        self.assertEqual(p.verify_metadata(DOI, record(), fixture_pages())['authors'], ['Test Author'])

    def test_quarantines_wrong_title_authors_year_or_front_doi(self):
        for field, replacement in [('title', ['Wrong title']), ('author', [{'given': 'Other', 'family': 'Person'}]),
                                   ('published', {'date-parts': [[2020]]})]:
            with self.subTest(field=field):
                r = record()
                r['response']['message'][field] = replacement
                with self.assertRaises(p.Quarantine):
                    p.verify_metadata(DOI, r, fixture_pages())
        pages = fixture_pages()
        pages[0] = pages[0].replace(DOI, '')
        with self.assertRaisesRegex(p.Quarantine, 'FRONT_DOI'):
            p.verify_metadata(DOI, record(), pages)

    def test_quarantines_unknown_restrictive_or_non_vor_license(self):
        for license in [[], [{'content-version': 'vor', 'delay-in-days': 0, 'URL': p.LICENSE.replace('/by/', '/by-nc-nd/')}],
                        [{'content-version': 'am', 'delay-in-days': 0, 'URL': p.LICENSE}]]:
            r = record()
            r['response']['message']['license'] = license
            with self.assertRaisesRegex(p.Quarantine, 'VERIFIED_VOR'):
                p.verify_metadata(DOI, r, fixture_pages())
        pages = fixture_pages()
        pages[0] = pages[0].replace('/by/4.0', '/by-nc-nd/4.0')
        with self.assertRaisesRegex(p.Quarantine, 'PDF_LICENSE'):
            p.verify_metadata(DOI, record(), pages)

    def test_missing_or_tampered_offline_evidence_is_quarantined(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            with self.assertRaisesRegex(p.Quarantine, 'EVIDENCE_MISSING'):
                p.registry_record(DOI, root, offline=True)
            r = record()
            r['canonical_response_sha256'] = p.sha(json.dumps(r['response'], sort_keys=True))
            r['response']['message']['publisher'] = 'tampered'
            p.json_write(root / (p.sha(DOI) + '.json'), r)
            with self.assertRaisesRegex(p.Quarantine, 'INTEGRITY'):
                p.registry_record(DOI, root, offline=True)

    def test_reference_cutoff_does_not_remove_body_reference_mentions(self):
        pages = fixture_pages()
        pages[1] += '\nReferences to prior observations remain part of the body.\n'
        cleaned = p.clean_pages(pages)
        text = ' '.join(l['text'] for page in cleaned for l in page['lines'])
        self.assertIn('References to prior observations', text)
        self.assertNotIn('Reference text must not be indexed', text)

    def test_removes_repeated_edges_and_glyph_noise_without_changing_body_numbers(self):
        pages = fixture_pages()
        pages = ['Repeated header\n' + text + '\nRepeated footer\n' for text in pages]
        pages[1] += 'Measured /gid00031 pressure was 42 bar.\n'
        cleaned = p.clean_pages(pages)
        text = ' '.join(l['text'] for page in cleaned for l in page['lines'])
        self.assertNotIn('Repeated header', text)
        self.assertNotIn('Repeated footer', text)
        self.assertNotIn('/gid', text)
        self.assertIn('pressure was 42 bar.', text)

    def test_missing_reference_boundary_fails_closed(self):
        pages = fixture_pages()
        pages[2] = pages[2].replace('\nReferences\n', '\nUncertain heading\n')
        with self.assertRaisesRegex(p.Quarantine, 'BOUNDARY'):
            p.clean_pages(pages)

    def test_page_bounded_chunks_and_tampered_citations(self):
        pages = fixture_pages()
        chunks = p.make_chunks(p.clean_pages(pages), DOI, 'a' * 64, 500)
        p.validate_citations(chunks, pages)
        for field, value in [('pdf_page', 99), ('text', 'Invented conclusion'), ('source_spans', [{'start': 0, 'end': 10, 'raw_sha256': 'bad'}])]:
            bad = copy.deepcopy(chunks)
            bad[0][field] = value
            with self.assertRaises(p.Quarantine):
                p.validate_citations(bad, pages)

    def test_numeric_table_rows_and_units_do_not_become_section_headings(self):
        pages = fixture_pages()
        pages[1] += '\n10 Hz, and temperature and vibration at 1 Hz.\n100 Full efficiency\n2.1. Sensor measurements\nMeasured values.\n'
        chunks = p.make_chunks(p.clean_pages(pages), DOI, 'a' * 64, 500)
        headings = {c['source_heading'] for c in chunks}
        self.assertIn('2.1. Sensor measurements', headings)
        self.assertFalse(any(h.startswith(('10 Hz', '100 Full')) for h in headings))
        p.validate_citations(chunks, pages)

    def test_export_uses_real_contract_and_retains_attribution(self):
        pages = fixture_pages()
        metadata = p.verify_metadata(DOI, record(), pages)
        chunks = p.make_chunks(p.clean_pages(pages), DOI, 'a' * 64)
        manifest = p.export_manifest(metadata, 'a' * 64, chunks)
        output = p.contract_outputs(manifest)
        self.assertEqual(output['sidecar']['scope'], 'general')
        self.assertEqual(output['sidecar']['applicability'], [])
        self.assertEqual(output['sidecar']['bibliography']['license'], p.LICENSE)
        self.assertIn('Authors: Test Author', output['markdown'])
        self.assertEqual(len(output['sidecar']['locations']), len(chunks))
        manifest['scope'] = 'specific'
        with self.assertRaisesRegex(p.Quarantine, 'CONTRACT_REJECTED'):
            p.contract_outputs(manifest)

    def test_staging_deduplicates_quarantines_changes_and_checks_output_integrity(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            corpus = root / 'corpus'
            corpus.mkdir()
            source = corpus / 'paper.pdf'
            source.write_bytes(b'synthetic PDF stand-in for isolated unit test')
            audit = root / 'audit.csv'
            with audit.open('w', newline='', encoding='utf8') as f:
                writer = csv.DictWriter(f, fieldnames=['path', 'doi_candidate', 'disposition', 'domain_screen', 'sha256'])
                writer.writeheader()
                writer.writerow({'path': 'paper.pdf', 'doi_candidate': DOI, 'disposition': 'hold_for_curation',
                                 'domain_screen': 'core_hydraulics', 'sha256': p.sha(source.read_bytes())})
            reader = type('Reader', (), {'is_encrypted': False, 'pages': [type('Page', (), {'extract_text': lambda self, t=t: t})() for t in fixture_pages()]})()
            out = root / 'staging'
            with patch.object(p, 'PdfReader', return_value=reader), patch.object(p, 'registry_record', return_value=record()) as registry:
                first = p.preprocess(audit, corpus, out, [DOI])
                self.assertEqual(len(first['staged']), 1)
                for artifact in (out / first['staged'][0]['slug']).iterdir():
                    self.assertNotIn(b'\r\n', artifact.read_bytes())
                self.assertEqual(len(p.preprocess(audit, corpus, out, [DOI])['skipped']), 1)
                self.assertEqual(registry.call_count, 1)
                file = out / first['staged'][0]['slug'] / 'chunks.jsonl'
                file.write_text('tampered', encoding='utf8')
                self.assertEqual(p.preprocess(audit, corpus, out, [DOI])['quarantined'][0]['reason'], 'LEDGER_OUTPUT_MISSING_OR_CHANGED')
                source.write_bytes(b'changed source')
                self.assertEqual(p.preprocess(audit, corpus, out, [DOI])['quarantined'][0]['reason'], 'AUDIT_HASH_MISMATCH')

    def test_corpus_and_production_output_paths_are_forbidden(self):
        with tempfile.TemporaryDirectory() as temp:
            for out in [Path(temp) / 'inside', p.REPO / 'backend' / 'knowledge' / 'pilot']:
                with self.assertRaisesRegex(ValueError, 'isolated'):
                    p.preprocess('unused', Path(temp), out, [DOI])

    def test_same_content_under_different_doi_is_quarantined_before_network(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            corpus, out = root / 'corpus', root / 'staging'
            corpus.mkdir()
            out.mkdir()
            file = corpus / 'copy.pdf'
            file.write_bytes(b'previously staged content')
            digest = p.sha(file.read_bytes())
            p.json_write(out / 'ledger.json', [{'doi': '10.3390/other', 'sha256': digest, 'slug': 'existing'}])
            audit = root / 'audit.csv'
            with audit.open('w', newline='', encoding='utf8') as f:
                w = csv.DictWriter(f, fieldnames=['path', 'doi_candidate', 'domain_screen', 'sha256'])
                w.writeheader()
                w.writerow({'path': 'copy.pdf', 'doi_candidate': DOI, 'domain_screen': 'core_hydraulics', 'sha256': digest})
            with patch.object(p, 'registry_record') as network:
                result = p.preprocess(audit, corpus, out, [DOI])
                network.assert_not_called()
            self.assertEqual(result['quarantined'][0]['reason'], 'DUPLICATE_IDENTITY_CONTENT_CONFLICT')

    def test_all_candidate_batch_deduplicates_and_extracts_only_cached_verified_papers(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            corpus, out = root / 'corpus', root / 'staging'
            corpus.mkdir()
            cache = out / 'verification'
            cache.mkdir(parents=True)
            proof = record()
            proof['canonical_response_sha256'] = p.sha(json.dumps(proof['response'], sort_keys=True))
            p.json_write(cache / (p.sha(DOI) + '.json'), proof)
            rows = []
            for name, data, doi, disposition in [
                ('verified.pdf', b'verified fixture', DOI, 'hold_for_curation'),
                ('duplicate.pdf', b'verified fixture', DOI, 'hold_for_curation'),
                ('audit-copy.pdf', b'verified fixture', DOI, 'reject_duplicate_copy'),
                ('unverified.pdf', b'uncached fixture', '10.3390/uncached', 'hold_for_curation'),
                ('no-doi.pdf', b'no identity fixture', '', 'hold_for_curation'),
            ]:
                (corpus / name).write_bytes(data)
                rows.append({'path': name, 'sha256': p.sha(data), 'doi_candidate': doi,
                             'disposition': disposition, 'domain_screen': 'supporting_maintenance_methods'})
            audit = root / 'audit.csv'
            with audit.open('w', encoding='utf8', newline='') as f:
                writer = csv.DictWriter(f, fieldnames=list(rows[0]))
                writer.writeheader()
                writer.writerows(rows)
            reader = type('Reader', (), {'is_encrypted': False, 'pages': [type('Page', (), {'extract_text': lambda self, t=t: t})() for t in fixture_pages()]})()
            with patch.object(p, 'PdfReader', return_value=reader) as extractor, patch.object(p.urllib.request, 'urlopen') as network:
                result = p.preprocess(audit, corpus, out, offline=True, all_candidates=True)
                self.assertEqual(result['candidate_count'], 3)
                self.assertEqual(len(result['duplicates_excluded']), 2)
                self.assertEqual(len(result['staged']), 1)
                self.assertEqual({q['reason'] for q in result['quarantined']}, {'REGISTRY_EVIDENCE_MISSING', 'CANONICAL_DOI_REQUIRED'})
                replay = p.preprocess(audit, corpus, out, offline=True, all_candidates=True)
                self.assertEqual(len(replay['skipped']), 1)
                self.assertEqual(replay['staged'], [])
                self.assertEqual(extractor.call_count, 1)
                network.assert_not_called()

    def test_unverified_registry_license_is_rejected_before_pdf_extraction(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            corpus, out = root / 'corpus', root / 'staging'
            corpus.mkdir()
            data = b'unsupported license fixture'
            (corpus / 'paper.pdf').write_bytes(data)
            cache = out / 'verification'
            cache.mkdir(parents=True)
            proof = record()
            proof['response']['message']['license'] = []
            proof['canonical_response_sha256'] = p.sha(json.dumps(proof['response'], sort_keys=True))
            p.json_write(cache / (p.sha(DOI) + '.json'), proof)
            audit = root / 'audit.csv'
            with audit.open('w', encoding='utf8', newline='') as f:
                writer = csv.DictWriter(f, fieldnames=['path', 'sha256', 'doi_candidate', 'domain_screen'])
                writer.writeheader()
                writer.writerow({'path': 'paper.pdf', 'sha256': p.sha(data), 'doi_candidate': DOI, 'domain_screen': 'core_hydraulics'})
            with patch.object(p, 'PdfReader') as extractor:
                result = p.preprocess(audit, corpus, out, offline=True, all_candidates=True)
                extractor.assert_not_called()
            self.assertEqual(result['staged'], [])
            self.assertEqual(result['quarantined'][0]['reason'], 'VERIFIED_VOR_CC_BY_LICENSE_REQUIRED')

    def test_batch_requires_offline_mode_before_any_request(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            with patch.object(p.urllib.request, 'urlopen') as network:
                with self.assertRaisesRegex(ValueError, 'offline'):
                    p.preprocess('unused.csv', root / 'corpus', root / 'out', all_candidates=True)
                network.assert_not_called()


if __name__ == '__main__':
    unittest.main()
