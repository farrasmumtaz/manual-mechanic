"""Offline coordinator regressions; no live provider, corpus ingestion or full index."""
import argparse
import csv
import importlib.util
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from unittest.mock import patch

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts/process-scientific-corpus.py'
spec = importlib.util.spec_from_file_location('corpus_runner', SCRIPT)
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)


class RunnerTests(unittest.TestCase):
    def test_reference_roles_do_not_require_hydraulic_mentions(self):
        samples = [
            ('Data-driven output feedback LQR', 'maintenance', 'technical_diagnosis'),
            ('Alarm-based prescriptive process monitoring', 'maintenance', 'maintenance'),
            ('Tariff Propagation and Strategic Trade Policy', 'economics', 'procurement_economics'),
            ('Risk assessment and human oversight', 'safety', 'safety'),
            ('Fair-LoRA: Medical Vision-Language Model Fine-Tuning', 'hydraulic', 'ai_research')]
        for title, category, role in samples:
            with self.subTest(title=title):
                selected = r.eligibility(title, category)
                self.assertEqual(selected['evidence_role'], role)
                self.assertNotEqual(selected['domain_screen'], 'unverified_domain')

    def test_category_alone_cannot_admit_unrelated_paper_and_abstract_can_resolve_role(self):
        selected = r.eligibility('A scaling law for logical gate error in color codes', 'hydraulic')
        self.assertEqual(selected['domain_screen'], 'unverified_domain')
        self.assertTrue(selected['relevance_pending'])
        abstract = r.front_abstract(['Uninformative title\nAbstract: We study machine learning methods.\n1. Introduction\nUnrelated later text'])
        self.assertNotIn('Unrelated later text', abstract)
        self.assertEqual(r.eligibility('Uninformative title', 'ai', abstract)['evidence_role'], 'ai_research')

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(dir=Path(os.environ['LOCALAPPDATA']) / 'Temp')
        self.root = Path(self.temp.name)
        self.db = r.connect(self.root)

    def tearDown(self):
        self.db.close()
        self.temp.cleanup()

    def job(self, name='one', state='processing'):
        row = {'title': 'Hydraulic pump fault diagnosis', 'sha256': 'a' * 64, 'doi_candidate': ''}
        attempt = self.root / name
        attempt.mkdir()
        with self.db:
            self.db.execute('INSERT INTO jobs(id,hash,row,status,attempt) VALUES(?,?,?,?,?)',
                            (name, row['sha256'], json.dumps(row), state, str(attempt)))
        return self.db.execute('SELECT * FROM jobs WHERE id=?', (name,)).fetchone(), attempt

    def ready(self, attempt):
        (attempt / 'review').mkdir()
        r.atomic(attempt / 'worker-result.json', {'status': 'ready', 'accepted': 2, 'quarantined': 1, 'extracted': 3})
        entries = [{'chunk_id': str(i), 'text_sha256': str(i) * 64, 'decision': 'include_narrative' if i < 2 else 'quarantine', 'reasons': []} for i in range(3)]
        r.atomic(attempt / 'review/layout-review.json', {'documents': [{'chunks': entries}], 'included_chunks': 2, 'quarantined_chunks': 1})

    def test_deduplicates_against_previous_and_new_corpora_without_index(self):
        job, attempt = self.job()
        self.ready(attempt)
        with self.db:
            self.db.execute('INSERT INTO chunks VALUES(?,?,?)', ('0' * 64, 'old-corpus', 'old-quote'))
        r.finalize(self.db, job, attempt)
        done = self.db.execute('SELECT * FROM jobs').fetchone()
        self.assertEqual((done['extracted'], done['accepted'], done['quarantined'], done['duplicates']), (3, 1, 1, 1))
        self.assertEqual(r.load(attempt / 'review/review.json')['included_chunks'], 1)
        self.assertEqual(self.db.execute('SELECT count(*) FROM chunks').fetchone()[0], 2)

    def test_interrupted_publication_rolls_back_hashes_and_resume_is_idempotent(self):
        job, attempt = self.job()
        self.ready(attempt)
        original = r.atomic
        def interrupted(file, value):
            if Path(file).name == 'completion.json':
                raise OSError('synthetic interruption')
            original(file, value)
        with patch.object(r, 'atomic', side_effect=interrupted), self.assertRaises(OSError):
            r.finalize(self.db, job, attempt)
        self.assertEqual(self.db.execute('SELECT count(*) FROM chunks').fetchone()[0], 0)
        r.recover(self.db)
        self.assertEqual(self.db.execute('SELECT status FROM jobs').fetchone()[0], 'accepted')
        r.recover(self.db)
        self.assertEqual(self.db.execute('SELECT count(*) FROM chunks').fetchone()[0], 2)

    def test_resume_resets_unfinished_attempt_but_not_terminal_document_failure(self):
        self.job('partial')
        self.job('failed', 'failed')
        r.recover(self.db)
        self.assertEqual(dict(self.db.execute('SELECT id,status FROM jobs')), {'partial': 'pending', 'failed': 'failed'})

    def test_corrupt_result_does_not_block_recovery_of_other_documents(self):
        _, broken = self.job('broken')
        (broken / 'worker-result.json').write_text('{', encoding='utf8')
        _, valid = self.job('valid')
        self.ready(valid)
        r.recover(self.db)
        self.assertEqual(dict(self.db.execute('SELECT id,status FROM jobs')), {'broken': 'failed', 'valid': 'accepted'})

    def test_concurrent_duplicate_document_is_not_imported_twice(self):
        first, a = self.job('first')
        second, b = self.job('second')
        self.ready(a)
        self.ready(b)
        r.finalize(self.db, first, a)
        r.finalize(self.db, second, b)
        self.assertEqual(dict(self.db.execute('SELECT id,status FROM jobs')), {'first': 'accepted', 'second': 'skipped_duplicate'})
        self.assertEqual(self.db.execute('SELECT count(*) FROM chunks').fetchone()[0], 2)

    def test_git_output_guard_detects_real_repository(self):
        self.assertTrue(r.in_git(SCRIPT.parent))

    def test_changed_metadata_cannot_silently_reuse_checkpoint(self):
        dataset = self.root / 'dataset'
        base = dataset / 'pdf/research_oa_5000'
        base.mkdir(parents=True)
        record = {'record_id': 'new', 'file_path': 'research_oa_5000/new.pdf', 'sha256': 'a' * 64,
                  'title': 'Hydraulic pump fault diagnosis', 'authors': 'Test Author', 'year': '2021', 'doi': '', 'venue': ''}
        with (base / 'metadata.csv').open('w', encoding='utf8', newline='') as f:
            writer = csv.DictWriter(f, fieldnames=list(record))
            writer.writeheader()
            writer.writerow(record)
        (base / 'metadata.jsonl').write_text(json.dumps(record) + '\n', encoding='utf8')
        with patch.object(r, 'seed_previous'):
            r.initialize(self.db, dataset, self.root)
            r.initialize(self.db, dataset, self.root)
        self.assertEqual(self.db.execute('SELECT count(*) FROM jobs').fetchone()[0], 1)
        with (base / 'metadata.jsonl').open('a', encoding='utf8') as f:
            f.write('\n')
        with self.assertRaises(ValueError):
            r.initialize(self.db, dataset, self.root)

    def test_held_only_migration_archives_baseline_and_preserves_other_outcomes(self):
        before = {'dataset': 'fixture', 'metadata': {'csv': 'same'}, 'previous_manifests': {},
                  'pipeline': {r.SCRIPT.name: 'old', 'safety-helper': 'unchanged'}}
        after = {**before, 'pipeline': {**before['pipeline'], r.SCRIPT.name: 'new'}}
        supplied = {'record_id': 'relevance', 'title': 'Tariff Propagation', 'category_slug': 'economics'}
        row = {'title': supplied['title'], 'domain_screen': 'unverified_domain'}
        with self.db:
            self.db.execute('INSERT INTO supplied VALUES(?,?)', ('relevance', json.dumps(supplied)))
            for id, status, reason in [('relevance', 'held', 'DOMAIN_RELEVANCE_REQUIRES_REVIEW'),
                                       ('metadata', 'held', 'CORE_AUTHORS_NOT_CONFIRMED_IN_PDF'),
                                       ('done', 'accepted', ''), ('skipped', 'skipped_completed', '')]:
                self.db.execute('INSERT INTO jobs(id,hash,row,status,reason) VALUES(?,?,?,?,?)', (id, 'a' * 64, json.dumps(row), status, reason))
            self.db.execute('INSERT INTO meta VALUES(?,?)', ('config', json.dumps(before)))
            self.db.execute("INSERT INTO meta VALUES('elapsed','190.046')")
            self.db.execute('INSERT INTO chunks VALUES(?,?,?)', ('b' * 64, 'completed', 'old-citation'))
        baseline_status = {'state': 'COMPLETED_WITH_REVIEW_REQUIREMENTS', 'processing_seconds_cumulative': 190.046}
        r.atomic(self.root / 'status.json', baseline_status)
        r.atomic(self.root / 'inputs.json', before)
        (self.root / 'events.jsonl').write_text(json.dumps(baseline_status) + '\n', encoding='utf8')
        r.migrate_relevance(self.db, self.root, before, after)
        outcomes = dict(self.db.execute('SELECT id,status FROM jobs'))
        self.assertEqual(outcomes, {'relevance': 'pending', 'metadata': 'held', 'done': 'accepted', 'skipped': 'skipped_completed'})
        archived = self.root / 'history/relevance-v2-before'
        self.assertEqual(r.load(archived / 'status.json'), baseline_status)
        with sqlite3.connect(archived / 'checkpoint.sqlite') as old:
            self.assertEqual(old.execute("SELECT status FROM jobs WHERE id='relevance'").fetchone()[0], 'held')
        self.assertEqual(self.db.execute('SELECT count(*) FROM chunks').fetchone()[0], 1)
        self.assertEqual(self.db.execute("SELECT value FROM meta WHERE key='elapsed'").fetchone()[0], '190.046')
        self.assertEqual(r.load(self.root / 'relevance-migration.json')['requeued_held_only'], 1)
        with self.assertRaises(ValueError):
            r.migrate_relevance(self.db, self.root, before, after)

    def test_relevance_migration_cannot_change_metadata_or_safety_helpers(self):
        before = {'metadata': {'csv': 'same'}, 'pipeline': {r.SCRIPT.name: 'old', 'validator': 'original'}}
        for after in [{**before, 'metadata': {'csv': 'changed'}},
                      {**before, 'pipeline': {r.SCRIPT.name: 'new', 'validator': 'changed'}}]:
            with self.subTest(after=after), self.assertRaises(ValueError):
                r.migrate_relevance(self.db, self.root, before, after)

    @unittest.skipUnless(os.name == 'nt', 'Windows coordinator')
    def test_worker_concurrency_is_bounded_and_document_failure_does_not_stop_batch(self):
        dataset, out = self.root / 'dataset', self.root / 'out'
        corpus = dataset / 'pdf'
        corpus.mkdir(parents=True)
        out.mkdir()
        def initialize(db, *_):
            for i in range(5):
                file = corpus / ('doc' + str(i) + '.pdf')
                file.write_bytes(str(i).encode())
                row = {'path': file.name, 'sha256': r.digest(file), 'title': 'Unique maintenance ' + str(i),
                       'doi_candidate': '', 'domain_screen': 'supporting_maintenance_methods'}
                with db:
                    db.execute("INSERT INTO jobs(id,hash,row,status) VALUES(?,?,?,'pending')", ('doc' + str(i), row['sha256'], json.dumps(row)))
        lock = threading.Lock()
        barrier = threading.Barrier(2)
        active, peak, calls = 0, 0, 0
        def worker(attempt, *_):
            nonlocal active, peak, calls
            with lock:
                active += 1
                peak = max(peak, active)
                calls += 1
                first_pair = calls <= 2
            if first_pair:
                barrier.wait(timeout=5)
            row = r.load(attempt / 'job.json')['row']
            r.atomic(attempt / 'worker-result.json', {'status': 'failed' if row['path'] == 'doc0.pdf' else 'held', 'reason': 'synthetic_fixture'})
            with lock:
                active -= 1
            return 'finished'
        args = argparse.Namespace(dataset=dataset, out=out, workers=2, batch_size=2, reserve_gib=1, memory_mib=512, document_seconds=180)
        with patch.object(r, 'in_git', return_value=False), patch.object(r, 'initialize', side_effect=initialize), patch.object(r, 'run_worker', side_effect=worker):
            r.coordinate(args)
        self.assertEqual(peak, 2)
        self.assertEqual(calls, 5)
        status = r.load(out / 'status.json')
        self.assertEqual(status['documents'], {'failed': 1, 'held': 4})
        self.assertEqual(status['state'], 'COMPLETED_WITH_REVIEW_REQUIREMENTS')

    def test_previous_pilot_is_skipped_only_after_actual_source_hash_check(self):
        file = self.root / 'paper.pdf'
        file.write_bytes(b'fixture')
        sha = r.digest(file)
        row = {'path': 'paper.pdf', 'sha256': sha, 'title': 'Research title', 'doi_candidate': '', 'domain_screen': 'supporting_maintenance_methods'}
        with self.db:
            self.db.execute('INSERT INTO previous VALUES(?,?,?,?,?)', (sha, r.core_key(row['title']), '', 'accepted', 'pilot'))
        self.assertEqual(r.classify(self.db, row, self.root), ('skipped_completed', 'pilot'))
        file.write_bytes(b'changed')
        self.assertEqual(r.classify(self.db, row, self.root), ('failed', 'SOURCE_HASH_MISMATCH'))

    def test_unknown_domain_and_title_identity_conflict_require_review(self):
        file = self.root / 'paper.pdf'
        file.write_bytes(b'fixture')
        row = {'path': 'paper.pdf', 'sha256': r.digest(file), 'title': 'Unrelated quantum physics', 'doi_candidate': '', 'domain_screen': r.domain('Unrelated quantum physics')}
        self.assertEqual(r.classify(self.db, row, self.root), ('held', 'DOMAIN_RELEVANCE_REQUIRES_REVIEW'))
        with self.db:
            self.db.execute('INSERT INTO previous VALUES(?,?,?,?,?)', ('f' * 64, r.core_key(row['title']), '', 'accepted', 'old'))
        self.assertEqual(r.classify(self.db, row, self.root)[0], 'skipped_duplicate')

    @unittest.skipUnless(os.name == 'nt', 'Windows standalone runner')
    def test_low_disk_pauses_before_worker_dispatch_and_checkpoints(self):
        out = self.root / 'external'
        out.mkdir()
        def initialize(db, dataset, target):
            with db:
                db.execute("INSERT INTO jobs(id,hash,row,status) VALUES('pending',?,?,'pending')", ('a' * 64, '{}'))
        args = argparse.Namespace(dataset=self.root, out=out, workers=2, batch_size=25, reserve_gib=5, memory_mib=512, document_seconds=180)
        low = argparse.Namespace(free=1024)
        with patch.object(r, 'in_git', return_value=False), patch.object(r, 'initialize', side_effect=initialize), patch.object(r.shutil, 'disk_usage', return_value=low), patch.object(r, 'run_worker') as worker:
            r.coordinate(args)
            worker.assert_not_called()
        status = r.load(out / 'status.json')
        self.assertEqual(status['state'], 'PAUSED_LOW_DISK')
        self.assertEqual(status['documents'], {'pending': 1})

    @unittest.skipUnless(os.name == 'nt', 'Windows lock')
    def test_concurrent_coordinators_cannot_share_checkpoint(self):
        with r.single_runner(self.root):
            with self.assertRaises(OSError):
                with r.single_runner(self.root):
                    self.fail('Second runner acquired the same lock')

    @unittest.skipUnless(os.name == 'nt', 'Windows memory isolation')
    def test_windows_job_enforces_memory_cap_and_kill_on_close(self):
        code = 'import sys;sys.stdin.read(1)\ntry:\n x=bytearray(96*1024*1024);print("unbounded",flush=True)\nexcept MemoryError:\n print("memory_limited",flush=True)'
        process = subprocess.Popen([sys.executable, '-c', code], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        limits = None
        try:
            limits = r.WindowsJob(process, 32)
            process.stdin.write(b'x')
            process.stdin.flush()
            process.wait(timeout=10)
            self.assertEqual(process.stdout.read().strip(), b'memory_limited')
        finally:
            if limits:
                limits.close()
            if process.poll() is None:
                process.kill()
            process.wait()
            process.stdin.close()
            process.stdout.close()
            process.stderr.close()

    @unittest.skipUnless(os.name == 'nt', 'Windows process-tree isolation')
    def test_closing_job_terminates_interrupted_worker(self):
        process = subprocess.Popen([sys.executable, '-c', 'import sys;print("ready",flush=True);sys.stdin.read();print("finished",flush=True)'],
                                   stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        limits = None
        try:
            limits = r.WindowsJob(process, 128)
            self.assertEqual(process.stdout.readline().strip(), b'ready')
            self.assertIsNone(process.poll())
            limits.close()
            process.wait(timeout=5)
            self.assertEqual(process.stdout.read(), b'')
        finally:
            if limits:
                limits.close()
            if process.poll() is None:
                process.kill()
            process.wait()
            process.stdin.close()
            process.stdout.close()
            process.stderr.close()

    def test_worker_reuses_actual_preprocessing_review_and_citation_contract(self):
        import test_scientific_preprocessing as fixtures
        pre = r.module('actual_preprocessor', 'preprocess-scientific-papers.py')
        review = r.module('actual_reviewer', 'review-scientific-pilot.py')
        corpus = self.root / 'corpus'
        corpus.mkdir()
        source = corpus / 'fixture.pdf'
        source.write_bytes(b'synthetic fixture')
        attempt = self.root / 'actual-worker'
        attempt.mkdir()
        row = {'id': 'fixture', 'path': source.name, 'sha256': r.digest(source), 'title': 'Research title', 'authors': 'Test Author', 'year': '2021', 'doi_candidate': '',
               'domain_screen': 'unverified_domain', 'category_slug': 'maintenance', 'relevance_pending': True}
        r.atomic(attempt / 'job.json', {'row': row, 'corpus': str(corpus)})
        reader = type('Reader', (), {'is_encrypted': False, 'pages': [type('Page', (), {'extract_text': lambda self, t=t: t})() for t in fixtures.fixture_pages()]})()
        with patch.object(pre, 'PdfReader', return_value=reader), patch.object(r, 'module', side_effect=[pre, review]):
            r.worker(attempt / 'job.json')
        result = r.load(attempt / 'worker-result.json')
        self.assertEqual(result['status'], 'ready')
        self.assertGreater(result['accepted'], 0)
        self.assertEqual(result['extracted'], result['accepted'] + result['quarantined'])
        self.assertTrue(all(c['source_spans_verified'] for c in r.load(attempt / 'review/layout-review.json')['documents'][0]['chunks']))
        role = r.load(attempt / 'evidence-role.json')
        self.assertEqual(role['relevance_basis'], 'abstract_and_category')
        self.assertFalse(role['asset_specific_evidence'])
        staged = r.load(attempt / 'staging/ledger.json')[0]
        manifest = r.load(attempt / 'staging' / staged['slug'] / 'manifest.json')
        self.assertEqual(manifest['scope'], 'general')
        self.assertEqual(manifest['applicability'], [])


if __name__ == '__main__':
    unittest.main()
