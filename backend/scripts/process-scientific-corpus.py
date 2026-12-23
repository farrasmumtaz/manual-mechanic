"""Standalone Windows offline coordinator; corpus outputs must remain outside Git.

Reuses preprocessing/review unchanged. SQLite stores progress and content hashes,
not a retrieval index. Each isolated subprocess handles at most one document.
"""
import argparse
import concurrent.futures
import contextlib
import ctypes
from ctypes import wintypes
import csv
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import sys
import threading
import time
import uuid

REPO = Path(__file__).resolve().parents[2]
SCRIPT = Path(__file__).resolve()
GIB = 1024 ** 3
MAX_PDF_BYTES = 128 * 1024 ** 2
MAX_OUTPUT_BYTES = 512 * 1024 ** 2
MAX_REVIEW_BYTES = 16 * 1024 ** 2
PREVIOUS_ROWS = ('output/scientific-local-research/manifest.csv', 'output/scientific-new50/results-manifest.csv')
PREVIOUS_INDEXES = ('output/scientific-local-research-review/indexed-corpus.json', 'output/scientific-new50/review/indexed-corpus.json')
CATEGORY_ROLE = {'hydraulic': 'technical_diagnosis', 'maintenance': 'maintenance',
                 'procurement': 'procurement_economics', 'economics': 'procurement_economics',
                 'safety': 'safety', 'ai': 'ai_research'}
ROLE_PATTERNS = {
    'technical_diagnosis': r'hydraulic|fluid dynamics|fault diagnos|fault detect|condition monitor|rotating machinery|sensor fault|industrial anomaly|output.feedback|control system|system identif|digital twin|\bLQR\b|predictive control',
    'maintenance': r'maintenance|degradation|remaining useful life|reliability|asset management|prescriptive process|alarm.based|bearing life|equipment health|failure prognos',
    'procurement_economics': r'procurement|supply.chain|econom|\bmarkets?\b|auction|tariff|trade policy|logistics|inventory|pricing|portfolio|supplier|demand forecast|scheduling|\btrading\b',
    'safety': r'\bsafety\b|hazard|risk assess|safe control|trustworth|guardrail|governance|human oversight|formal verification|constraint satisf',
    'ai_research': r'\bAI\b|artificial intelligence|machine.learn|deep.learn|neural|language.model|\bLLMs?\b|\bagents?\b|agentic|multi.agent|robot|reinforcement.learn|retrieval|\bLoRA\b|foundation.model|transformer|multimodal|vision.language|fine.tun|diffusion.model|computer.vision|data.driven'}


class ResourceIsolationError(RuntimeError):
    pass


def digest(file):
    h = hashlib.sha256()
    with Path(file).open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def load(file):
    return json.loads(Path(file).read_text(encoding='utf8'))


def atomic(file, value):
    file = Path(file)
    temp = file.with_suffix(file.suffix + '.tmp')
    with temp.open('w', encoding='utf8', newline='\n') as f:
        json.dump(value, f, ensure_ascii=False, indent=2)
        f.write('\n')
        f.flush()
        os.fsync(f.fileno())
    temp.replace(file)


def within(file, root):
    return file == root or root in file.parents


def in_git(file):
    return any((p / '.git').exists() for p in (file, *file.parents))


def storage(root):
    total = 0
    for base, _, files in os.walk(root):
        for name in files:
            with contextlib.suppress(FileNotFoundError):
                total += (Path(base) / name).stat().st_size
    return total


def module(name, filename):
    spec = importlib.util.spec_from_file_location(name, SCRIPT.with_name(filename))
    result = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(result)
    return result


def core_key(text):
    return re.sub(r'[^a-z0-9]', '', text.lower())


def eligibility(title, category='', abstract=''):
    preferred = CATEGORY_ROLE.get(category)
    roles = [role for role, pattern in ROLE_PATTERNS.items() if re.search(pattern, title, re.I)]
    basis = 'title_and_category' if roles else 'abstract_and_category'
    if not roles:
        roles = [role for role, pattern in ROLE_PATTERNS.items() if re.search(pattern, abstract, re.I)]
    role = preferred if preferred in roles else next(iter(roles), 'unverified_domain')
    group = ('supporting_maintenance_methods' if role in ('technical_diagnosis', 'maintenance')
             else 'supporting_ai_rag_governance_procurement' if role != 'unverified_domain' else role)
    return {'domain_screen': group, 'evidence_role': role, 'relevance_basis': basis if roles else 'insufficient_local_evidence',
            'relevance_pending': not roles and preferred is not None}


def domain(title):
    return eligibility(title)['domain_screen']


def front_abstract(pages):
    text = '\n'.join(pages)
    start = re.search(r'(?im)^\s*(?:abstract|a b s t r a c t)\b[\s:—-]*', text)
    if not start:
        return ''
    body = text[start.end():start.end() + 12000]
    return re.split(r'(?im)^\s*(?:(?:1[. ]+)?Introduction\b|Keywords\b|Index terms\b)', body)[0].strip()


class WindowsJob:
    """Hard per-worker tree memory limit; parent death closes the kill-on-close job."""
    def __init__(self, process, memory_mib):
        if os.name != 'nt':
            raise RuntimeError('Windows job limits required')

        class Basic(ctypes.Structure):
            _fields_ = [('process_time', ctypes.c_longlong), ('job_time', ctypes.c_longlong),
                        ('flags', wintypes.DWORD), ('min_ws', ctypes.c_size_t), ('max_ws', ctypes.c_size_t),
                        ('active', wintypes.DWORD), ('affinity', ctypes.c_size_t),
                        ('priority', wintypes.DWORD), ('scheduling', wintypes.DWORD)]

        class IO(ctypes.Structure):
            _fields_ = [(name, ctypes.c_ulonglong) for name in ('read_ops', 'write_ops', 'other_ops', 'read_bytes', 'write_bytes', 'other_bytes')]

        class Limits(ctypes.Structure):
            _fields_ = [('basic', Basic), ('io', IO), ('process_memory', ctypes.c_size_t),
                        ('job_memory', ctypes.c_size_t), ('peak_process', ctypes.c_size_t), ('peak_job', ctypes.c_size_t)]

        self.kernel = ctypes.WinDLL('kernel32', use_last_error=True)
        self.kernel.CreateJobObjectW.argtypes = [ctypes.c_void_p, wintypes.LPCWSTR]
        self.kernel.CreateJobObjectW.restype = wintypes.HANDLE
        self.kernel.SetInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
        self.kernel.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
        self.kernel.CloseHandle.argtypes = [wintypes.HANDLE]
        self.handle = self.kernel.CreateJobObjectW(None, None)
        if not self.handle:
            raise ctypes.WinError(ctypes.get_last_error())
        limits = Limits()
        limits.basic.flags = 0x2000 | 0x100 | 0x200  # Kill on close, process memory, tree memory.
        limits.process_memory = memory_mib * 1024 ** 2
        limits.job_memory = (memory_mib + 256) * 1024 ** 2
        if not self.kernel.SetInformationJobObject(self.handle, 9, ctypes.byref(limits), ctypes.sizeof(limits)) or not self.kernel.AssignProcessToJobObject(self.handle, wintypes.HANDLE(int(process._handle))):
            error = ctypes.get_last_error()
            self.close()
            raise ctypes.WinError(error)

    def close(self):
        if self.handle:
            self.kernel.CloseHandle(self.handle)
            self.handle = None


def worker(job_file):
    job_file = Path(job_file)
    job = load(job_file)
    out = job_file.parent
    pre = module('corpus_preprocessor', 'preprocess-scientific-papers.py')
    review = module('corpus_reviewer', 'review-scientific-pilot.py')
    original = pre.PdfReader

    def limited_reader(file, *args, **kwargs):
        if Path(file).stat().st_size > MAX_PDF_BYTES:
            raise pre.Quarantine('PDF_SIZE_LIMIT_REQUIRES_REVIEW')
        reader = original(file, *args, **kwargs)
        if len(reader.pages) > 500:
            raise pre.Quarantine('PDF_PAGE_LIMIT_REQUIRES_REVIEW')
        return reader

    pre.PdfReader = review.PdfReader = limited_reader
    try:
        row = job['row']
        if row.get('relevance_pending'):
            reader = limited_reader(Path(job['corpus']) / row['path'], strict=False)
            abstract = front_abstract([page.extract_text() or '' for page in reader.pages[:2]])
            row.update(eligibility(row['title'], row.get('category_slug', ''), abstract))
            row['abstract_sha256'] = hashlib.sha256(abstract.encode('utf8')).hexdigest()
            row['relevance_pending'] = False
            del reader, abstract
        if row.get('domain_screen') == 'unverified_domain':
            atomic(out / 'worker-result.json', {'status': 'held', 'reason': 'DOMAIN_RELEVANCE_REQUIRES_REVIEW',
                   'extracted': 0, 'accepted': 0, 'quarantined': 0, 'relevance': relevance_fields(row)})
            return
        atomic(out / 'evidence-role.json', {**relevance_fields(row), 'scope': 'general', 'applicability': [],
               'asset_specific_evidence': False, 'source_sha256': row['sha256']})
        with (out / 'audit.csv').open('w', encoding='utf8', newline='') as f:
            writer = csv.DictWriter(f, fieldnames=list(row))
            writer.writeheader()
            writer.writerow(row)
        result = pre.preprocess(out / 'audit.csv', job['corpus'], out / 'staging',
                                offline=True, all_candidates=True, local_research=True)
        if not result['staged']:
            completed = {'status': 'held', 'reason': result['quarantined'][0]['reason'], 'extracted': 0, 'accepted': 0, 'quarantined': 0}
        else:
            reviewed = review.review(out / 'staging', job['corpus'], out / 'review', local_research=True)
            shutil.copyfile(out / 'review/review.json', out / 'review/layout-review.json')
            completed = {'status': 'ready', 'reason': '', 'extracted': reviewed['candidate_chunks'],
                         'accepted': reviewed['included_chunks'], 'quarantined': reviewed['quarantined_chunks']}
    except Exception as error:
        completed = {'status': 'failed', 'reason': type(error).__name__, 'extracted': 0, 'accepted': 0, 'quarantined': 0}
    completed['relevance'] = relevance_fields(job['row'])
    atomic(out / 'worker-result.json', completed)


def relevance_fields(row):
    return {k: row[k] for k in ('domain_screen', 'evidence_role', 'relevance_basis', 'relevance_pending', 'abstract_sha256') if k in row}


def connect(out):
    db = sqlite3.connect(out / 'checkpoint.sqlite')
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA journal_mode=WAL')
    db.execute('PRAGMA synchronous=FULL')
    db.execute('PRAGMA cache_size=-4096')
    db.executescript('''
        CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS supplied(id TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS previous(hash TEXT PRIMARY KEY, title TEXT, doi TEXT, status TEXT, source TEXT);
        CREATE INDEX IF NOT EXISTS previous_title ON previous(title);
        CREATE INDEX IF NOT EXISTS previous_doi ON previous(doi);
        CREATE TABLE IF NOT EXISTS chunks(hash TEXT PRIMARY KEY, source TEXT NOT NULL, chunk_id TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, hash TEXT, row TEXT NOT NULL,
            status TEXT NOT NULL, reason TEXT NOT NULL DEFAULT '', attempt TEXT,
            extracted INTEGER NOT NULL DEFAULT 0, accepted INTEGER NOT NULL DEFAULT 0,
            quarantined INTEGER NOT NULL DEFAULT 0, duplicates INTEGER NOT NULL DEFAULT 0);
        CREATE INDEX IF NOT EXISTS job_status ON jobs(status);
    ''')
    return db


def seed_previous(db):
    for relative in PREVIOUS_ROWS:
        with (REPO / relative).open(encoding='utf8', newline='') as f:
            for row in csv.DictReader(f):
                db.execute('INSERT OR IGNORE INTO previous VALUES(?,?,?,?,?)',
                           (row['source_sha256'], core_key(row['title']), row.get('doi', ''), row['status'], relative))
    for relative in PREVIOUS_INDEXES:
        for doc in load(REPO / relative)['documents']:
            for chunk in doc['chunks']:
                db.execute('INSERT OR IGNORE INTO chunks VALUES(?,?,?)', (chunk['text_sha256'], relative, chunk['chunk_id']))


def migrate_relevance(db, out, before, config):
    immutable_before = {**before, 'pipeline': {k: v for k, v in before['pipeline'].items() if k != SCRIPT.name}}
    immutable_after = {**config, 'pipeline': {k: v for k, v in config['pipeline'].items() if k != SCRIPT.name}}
    if immutable_before != immutable_after or db.execute("SELECT 1 FROM meta WHERE key='relevance_version'").fetchone():
        raise ValueError('Held-only migration permits one coordinator relevance change, not changed inputs or safety helpers')
    if db.execute("SELECT 1 FROM jobs WHERE status IN ('pending','processing') LIMIT 1").fetchone():
        raise ValueError('Finish or recover the previous run before relevance migration')
    original_status = load(out / 'status.json')
    if original_status['state'] != 'COMPLETED_WITH_REVIEW_REQUIREMENTS':
        raise ValueError('Completed baseline status required')
    archive = out / 'history/relevance-v2-before'
    archive.mkdir(parents=True, exist_ok=True)
    if not (archive / 'baseline.json').exists():
        backup = sqlite3.connect(archive / 'checkpoint.sqlite.tmp')
        try:
            db.backup(backup)
        finally:
            backup.close()
        (archive / 'checkpoint.sqlite.tmp').replace(archive / 'checkpoint.sqlite')
        for name in ('status.json', 'events.jsonl', 'inputs.json'):
            shutil.copyfile(out / name, archive / name)
        atomic(archive / 'baseline.json', {'config': before, 'status': original_status,
               'files_sha256': {n: digest(archive / n) for n in ('checkpoint.sqlite', 'status.json', 'events.jsonl', 'inputs.json')}})
    baseline = load(archive / 'baseline.json')
    if baseline['config'] != before or any(digest(archive / n) != h for n, h in baseline['files_sha256'].items()):
        raise ValueError('Archived baseline integrity mismatch')
    changed = 0
    with db:
        for held in db.execute("SELECT * FROM jobs WHERE status='held' AND reason='DOMAIN_RELEVANCE_REQUIRES_REVIEW'").fetchall():
            if held['extracted'] or held['accepted'] or held['quarantined'] or held['duplicates']:
                raise ValueError('Relevance hold unexpectedly contains accounted content')
            supplied = load_value(db.execute('SELECT value FROM supplied WHERE id=?', (held['id'],)).fetchone()['value'])
            row = load_value(held['row'])
            row['category_slug'] = supplied.get('category_slug', '')
            row['primary_category'] = supplied.get('primary_category', '')
            row.update(eligibility(row['title'], row['category_slug'], supplied.get('abstract', '') or ''))
            if row['domain_screen'] != 'unverified_domain' or row['relevance_pending']:
                db.execute("UPDATE jobs SET row=?,status='pending',reason='',attempt=NULL WHERE id=?", (json.dumps(row), held['id']))
                changed += 1
        db.execute("INSERT INTO meta VALUES('relevance_version','2')")
        db.execute("INSERT OR REPLACE INTO meta VALUES('config',?)", (json.dumps(config, sort_keys=True),))
        db.execute("INSERT INTO meta VALUES('relevance_requeued',?)", (str(changed),))
    atomic(out / 'inputs.json', config)
    atomic(out / 'relevance-migration.json', {'version': 2, 'requeued_held_only': changed,
           'baseline_archive': str(archive), 'previous_status': original_status,
           'unchanged': 'completed/skipped and non-relevance holds; metadata, citations, layout, rights and safety helpers'})


def initialize(db, dataset, out, reprocess_held_relevance=False):
    base = dataset / 'pdf/research_oa_5000'
    config = {'dataset': str(dataset), 'metadata': {n: digest(base / n) for n in ('metadata.csv', 'metadata.jsonl')},
              'previous_manifests': {n: digest(REPO / n) for n in PREVIOUS_ROWS + PREVIOUS_INDEXES},
              'pipeline': {n: digest(SCRIPT.with_name(n)) for n in ('process-scientific-corpus.py', 'preprocess-scientific-papers.py', 'review-scientific-pilot.py', 'scientific-rag-export.mjs', 'ingest-knowledge-doc.mjs')}}
    existing = db.execute("SELECT value FROM meta WHERE key='config'").fetchone()
    if existing:
        if load_value(existing['value']) != config:
            if not reprocess_held_relevance:
                raise ValueError('Input metadata or processing code changed; existing checkpoints must not be silently reused')
            migrate_relevance(db, out, load_value(existing['value']), config)
        elif not (out / 'inputs.json').exists() or load(out / 'inputs.json') != config:
            atomic(out / 'inputs.json', config)
        return
    if reprocess_held_relevance:
        raise ValueError('Held-only processing requires an existing completed checkpoint')
    with db:
        seed_previous(db)
        with (base / 'metadata.jsonl').open(encoding='utf-8-sig') as f:
            for line in f:
                row = json.loads(line)
                db.execute('INSERT INTO supplied VALUES(?,?)', (row['record_id'], json.dumps(row)))
        # The pilot's reviewed title classifications take precedence over the conservative title screen.
        with (REPO / 'output/scientific-new50/pilot-manifest.csv').open(encoding='utf8', newline='') as f:
            reviewed = {r['id']: r['domain_screen'] for r in csv.DictReader(f)}
        with (base / 'metadata.csv').open(encoding='utf-8-sig', newline='') as f:
            for supplied in csv.DictReader(f):
                peer = db.execute('SELECT value FROM supplied WHERE id=?', (supplied['record_id'],)).fetchone()
                peer = load_value(peer['value']) if peer else {}
                conflict = False
                for key in supplied:
                    other = '' if peer.get(key) is None else str(peer[key])
                    if not supplied[key]:
                        supplied[key] = other
                    elif other and supplied[key] != other:
                        conflict = True
                row = {'id': supplied['record_id'], 'path': supplied['file_path'].replace('\\', '/'),
                       'sha256': supplied['sha256'], 'title': supplied['title'], 'authors': supplied['authors'],
                       'year': supplied['year'], 'year_basis': 'supplied_metadata_pdf_confirmation_required',
                       'venue_candidate': supplied['venue'], 'publisher_candidate': '', 'doi_candidate': supplied['doi'],
                       'license_declared': 'Not evaluated: isolated local research usage only',
                       'domain_screen': reviewed.get(supplied['record_id'], domain(supplied['title'])), 'disposition': 'hold_for_curation'}
                row['category_slug'] = supplied.get('category_slug', '')
                row.update(eligibility(row['title'], row['category_slug'], supplied.get('abstract', '') or ''))
                db.execute('INSERT INTO jobs(id,hash,row,status,reason) VALUES(?,?,?,?,?)',
                           (row['id'], row['sha256'], json.dumps(row), 'held' if conflict or not peer else 'pending',
                            'SUPPLIED_METADATA_CONFLICT_OR_MISSING' if conflict or not peer else ''))
        db.execute('INSERT INTO meta VALUES(?,?)', ('config', json.dumps(config, sort_keys=True)))
    atomic(out / 'inputs.json', config)


def load_value(value):
    return json.loads(value)


def classify(db, row, corpus):
    file = (corpus / row['path']).resolve()
    if not within(file, corpus) or not re.fullmatch(r'[a-f0-9]{64}', row['sha256']):
        return 'failed', 'INVALID_SOURCE_PATH_OR_HASH'
    if file.stat().st_size > MAX_PDF_BYTES:
        return 'held', 'PDF_SIZE_LIMIT_REQUIRES_REVIEW'
    if digest(file) != row['sha256']:
        return 'failed', 'SOURCE_HASH_MISMATCH'
    prior = db.execute('SELECT * FROM previous WHERE hash=? OR title=? OR (doi<>\'\' AND doi=?) LIMIT 1',
                       (row['sha256'], core_key(row['title']), row.get('doi_candidate', ''))).fetchone()
    if prior:
        if prior['hash'] == row['sha256']:
            return ('skipped_completed' if prior['status'] == 'accepted' else 'skipped_previous_hold'), prior['source']
        return 'skipped_duplicate', 'PRIOR_TITLE_OR_DOI_IDENTITY_REQUIRES_VERSION_REVIEW'
    if row['domain_screen'] == 'unverified_domain' and not row.get('relevance_pending'):
        return 'held', 'DOMAIN_RELEVANCE_REQUIRES_REVIEW'
    return None


def finalize(db, job, attempt):
    result = load(attempt / 'worker-result.json')
    if result.get('relevance'):
        row = load_value(job['row'])
        row.update(relevance_fields(result['relevance']))
        with db:
            db.execute('UPDATE jobs SET row=? WHERE id=?', (json.dumps(row), job['id']))
    if result['status'] != 'ready':
        with db:
            db.execute('UPDATE jobs SET status=?,reason=? WHERE id=?', (result['status'], result['reason'], job['id']))
        return
    if (attempt / 'review/layout-review.json').stat().st_size > MAX_REVIEW_BYTES:
        with db:
            db.execute("UPDATE jobs SET status='held',reason='DOCUMENT_REVIEW_SIZE_LIMIT' WHERE id=?", (job['id'],))
        return
    row = load_value(job['row'])
    prior = db.execute("SELECT hash FROM previous WHERE hash=? OR title=? OR (doi<>'' AND doi=?) LIMIT 1",
                       (job['hash'], core_key(row['title']), row.get('doi_candidate', ''))).fetchone()
    if prior:
        with db:
            db.execute("UPDATE jobs SET status='skipped_duplicate',reason='CONCURRENT_DOCUMENT_IDENTITY_DUPLICATE' WHERE id=?", (job['id'],))
        return
    review = load(attempt / 'review/layout-review.json')
    duplicates = 0
    with db:
        for doc in review['documents']:
            for chunk in doc['chunks']:
                if chunk['decision'] != 'include_narrative':
                    continue
                inserted = db.execute('INSERT OR IGNORE INTO chunks VALUES(?,?,?)',
                                      (chunk['text_sha256'], str(attempt), chunk['chunk_id'])).rowcount
                if not inserted:
                    duplicates += 1
                    chunk.update(decision='quarantine', reasons=['DUPLICATE_CORPUS_CONTENT'])
        accepted = result['accepted'] - duplicates
        review['included_chunks'] = accepted
        review['quarantined_chunks'] += duplicates
        review['deduplication'] = 'SQLite content hashes include historical corpora and completed new documents'
        atomic(attempt / 'review/review.json', review)
        status = 'accepted' if accepted else 'held'
        reason = '' if accepted else 'NO_UNIQUE_VERIFIED_PROSE'
        atomic(attempt / 'completion.json', {**result, 'status': status, 'accepted': accepted, 'duplicates': duplicates})
        db.execute('UPDATE jobs SET status=?,reason=?,extracted=?,accepted=?,quarantined=?,duplicates=? WHERE id=?',
                   (status, reason, result['extracted'], accepted, result['quarantined'], duplicates, job['id']))
        db.execute('INSERT OR IGNORE INTO previous VALUES(?,?,?,?,?)',
                   (job['hash'], core_key(row['title']), row.get('doi_candidate', ''), status, str(attempt)))


def recover(db):
    for job in db.execute("SELECT * FROM jobs WHERE status='processing'").fetchall():
        attempt = Path(job['attempt'])
        if (attempt / 'worker-result.json').is_file():
            try:
                finalize(db, job, attempt)
            except (ValueError, KeyError, TypeError) as error:
                with db:
                    db.execute("UPDATE jobs SET status='failed',reason=? WHERE id=?",
                               ('INVALID_WORKER_RESULT_' + type(error).__name__, job['id']))
        else:
            with db:
                db.execute("UPDATE jobs SET status='pending',attempt=NULL WHERE id=?", (job['id'],))


def run_worker(attempt, args, stop):
    with (attempt / 'worker.log').open('wb') as log:
        process = subprocess.Popen([sys.executable, str(SCRIPT), '--worker', str(attempt / 'job.json')],
                                   stdout=log, stderr=log, creationflags=subprocess.CREATE_NO_WINDOW)
        try:
            limits = WindowsJob(process, args.memory_mib)
        except Exception:
            process.kill()
            process.wait()
            raise ResourceIsolationError('Windows worker resource isolation unavailable') from None
        started = time.monotonic()
        reason = None
        try:
            while process.poll() is None:
                if stop.is_set():
                    reason = 'interrupted'
                elif shutil.disk_usage(args.out).free < args.reserve_gib * GIB:
                    stop.set()
                    reason = 'interrupted'
                elif time.monotonic() - started > args.document_seconds:
                    reason = 'DOCUMENT_TIME_LIMIT'
                elif storage(attempt) > MAX_OUTPUT_BYTES:
                    reason = 'DOCUMENT_OUTPUT_LIMIT'
                if reason:
                    limits.close()
                    process.wait()
                    break
                try:
                    process.wait(timeout=1)
                except subprocess.TimeoutExpired:
                    pass
            if reason == 'interrupted':
                return 'interrupted'
            if not (attempt / 'worker-result.json').is_file():
                atomic(attempt / 'worker-result.json', {'status': 'failed', 'reason': reason or 'WORKER_EXIT_' + str(process.returncode),
                                                       'extracted': 0, 'accepted': 0, 'quarantined': 0})
            return 'finished'
        finally:
            limits.close()


def snapshot(db, out, started, previous_elapsed, state):
    counts = {r['status']: r['n'] for r in db.execute('SELECT status,count(*) n FROM jobs GROUP BY status')}
    totals = dict(db.execute('SELECT sum(extracted) extracted,sum(accepted) accepted,sum(quarantined) quarantined,sum(duplicates) duplicates FROM jobs').fetchone())
    data = {'state': state, 'pid': os.getpid(), 'updated_unix': time.time(), 'documents': counts, 'chunks': totals,
            'processing_seconds_cumulative': round(previous_elapsed + time.monotonic() - started, 3),
            'output_storage_bytes_observed': storage(out), 'free_disk_bytes': shutil.disk_usage(out).free,
            'full_retrieval_index_built': False, 'provider_calls': 0, 'usage': 'isolated local research only; license rights not certified',
            'chunk_statistics_scope': 'committed results; unfinished/failed attempt chunk counts can be unknown'}
    roles = {}
    for job in db.execute('SELECT row,status FROM jobs'):
        role = load_value(job['row']).get('evidence_role', 'legacy_general_research')
        group = roles.setdefault(role, {})
        group[job['status']] = group.get(job['status'], 0) + 1
    data['research_reference_roles'] = roles
    atomic(out / 'status.json', data)
    with (out / 'events.jsonl').open('a', encoding='utf8', newline='\n') as log:
        log.write(json.dumps(data) + '\n')
        log.flush()
        os.fsync(log.fileno())
    with db:
        db.execute("INSERT OR REPLACE INTO meta VALUES('elapsed',?)", (str(data['processing_seconds_cumulative']),))
    print(json.dumps(data), flush=True)
    return data


@contextlib.contextmanager
def single_runner(out):
    import msvcrt
    with (out / 'coordinator.lock').open('a+b') as lock:
        if lock.tell() == 0:
            lock.write(b'0')
            lock.flush()
        lock.seek(0)
        msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        try:
            yield
        finally:
            lock.seek(0)
            msvcrt.locking(lock.fileno(), msvcrt.LK_UNLCK, 1)


def coordinate(args):
    dataset, out = args.dataset.resolve(), args.out.resolve()
    corpus = (dataset / 'pdf').resolve()
    if os.name != 'nt' or in_git(out) or within(out, corpus) or out == dataset:
        raise ValueError('Requires Windows and external isolated output outside Git/source PDFs')
    out.mkdir(parents=True, exist_ok=True)
    args.out = out
    with single_runner(out):
        db = connect(out)
        if getattr(args, 'reprocess_held_relevance', False):
            initialize(db, dataset, out, reprocess_held_relevance=True)
        else:
            initialize(db, dataset, out)
        started = time.monotonic()
        old = db.execute("SELECT value FROM meta WHERE key='elapsed'").fetchone()
        previous_elapsed = float(old['value']) if old else 0
        if shutil.disk_usage(out).free < args.reserve_gib * GIB + args.workers * MAX_OUTPUT_BYTES:
            snapshot(db, out, started, previous_elapsed, 'PAUSED_LOW_DISK')
            db.close()
            return
        recover(db)
        atomic(out / 'limits.json', {'workers': args.workers, 'batch_size': args.batch_size,
                                   'reserve_gib': args.reserve_gib, 'process_memory_mib': args.memory_mib,
                                   'worker_tree_memory_mib': args.memory_mib + 256,
                                   'document_seconds': args.document_seconds, 'pdf_bytes': MAX_PDF_BYTES,
                                   'document_output_bytes': MAX_OUTPUT_BYTES, 'max_review_bytes': MAX_REVIEW_BYTES})
        stop = threading.Event()
        state = 'RUNNING'
        count = 0
        futures = {}
        pool = concurrent.futures.ThreadPoolExecutor(max_workers=args.workers)
        snapshot(db, out, started, previous_elapsed, state)
        try:
            while not stop.is_set():
                free = shutil.disk_usage(out).free
                if free < args.reserve_gib * GIB + args.workers * MAX_OUTPUT_BYTES:
                    state = 'PAUSED_LOW_DISK'
                    stop.set()
                    break
                while len(futures) < args.workers and not stop.is_set():
                    job = db.execute("SELECT * FROM jobs WHERE status='pending' ORDER BY rowid LIMIT 1").fetchone()
                    if job is None:
                        break
                    row = load_value(job['row'])
                    try:
                        terminal = classify(db, row, corpus)
                    except OSError as error:
                        terminal = ('failed', type(error).__name__)
                    if terminal:
                        with db:
                            db.execute('UPDATE jobs SET status=?,reason=? WHERE id=?', (*terminal, job['id']))
                        count += 1
                        if count % args.batch_size == 0:
                            snapshot(db, out, started, previous_elapsed, state)
                        continue
                    attempt = out / 'documents' / job['hash'] / uuid.uuid4().hex
                    attempt.mkdir(parents=True)
                    atomic(attempt / 'job.json', {'row': row, 'corpus': str(corpus)})
                    with db:
                        db.execute("UPDATE jobs SET status='processing',attempt=? WHERE id=?", (str(attempt), job['id']))
                    futures[pool.submit(run_worker, attempt, args, stop)] = (job, attempt)
                if not futures:
                    state = 'COMPLETED_WITH_REVIEW_REQUIREMENTS'
                    break
                done, _ = concurrent.futures.wait(futures, timeout=1, return_when=concurrent.futures.FIRST_COMPLETED)
                for future in done:
                    job, attempt = futures.pop(future)
                    outcome = future.result()
                    if outcome == 'interrupted':
                        with db:
                            db.execute("UPDATE jobs SET status='pending' WHERE id=?", (job['id'],))
                        state = 'PAUSED_LOW_DISK'
                        stop.set()
                    else:
                        try:
                            finalize(db, job, attempt)
                        except (ValueError, KeyError, TypeError) as error:
                            with db:
                                db.execute("UPDATE jobs SET status='failed',reason=? WHERE id=?",
                                           ('INVALID_WORKER_RESULT_' + type(error).__name__, job['id']))
                        count += 1
                        if count % args.batch_size == 0:
                            snapshot(db, out, started, previous_elapsed, state)
        except KeyboardInterrupt:
            state = 'INTERRUPTED_RESUMABLE'
            stop.set()
        except ResourceIsolationError:
            state = 'BLOCKED_RESOURCE_ISOLATION'
            stop.set()
        except OSError as error:
            state = 'PAUSED_IO_' + type(error).__name__
            stop.set()
        finally:
            stop.set()
            pool.shutdown(wait=True)
            # Completed worker results survive coordinator interruption and are adopted on resume.
            elapsed = snapshot(db, out, started, previous_elapsed, state)['processing_seconds_cumulative']
            with db:
                db.execute("INSERT OR REPLACE INTO meta VALUES('elapsed',?)", (str(elapsed),))
            db.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path)
    parser.add_argument('--out', type=Path)
    parser.add_argument('--workers', type=int, default=2, choices=range(1, 5))
    parser.add_argument('--batch-size', type=int, default=25)
    parser.add_argument('--reserve-gib', type=float, default=5)
    parser.add_argument('--memory-mib', type=int, default=512)
    parser.add_argument('--document-seconds', type=int, default=180)
    parser.add_argument('--reprocess-held-relevance', action='store_true', help='Archive completed baseline and requeue only relevance holds once.')
    parser.add_argument('--worker', type=Path, help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.worker:
        worker(args.worker)
    elif args.dataset and args.out and args.batch_size > 0 and args.reserve_gib >= 1 and args.memory_mib >= 128 and args.document_seconds > 0:
        coordinate(args)
    else:
        parser.error('dataset/out and positive limits required; reserve >=1GiB, memory >=128MiB')


if __name__ == '__main__':
    main()
