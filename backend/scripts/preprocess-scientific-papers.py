"""Read-only PDF preprocessing into isolated RAG-compatible staging; no ingestion.

Requires the already installed pypdf. Online mode uses the free Crossref API;
offline replay uses saved registry responses and never dispatches a request.
"""
import argparse
import collections
import csv
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unicodedata
import urllib.parse
import urllib.request
from datetime import datetime, timezone

from pypdf import PdfReader, __version__ as PYPDF_VERSION

VERSION = '1'
LICENSE = 'https://creativecommons.org/licenses/by/4.0/'
REPO = Path(__file__).resolve().parents[2]


class Quarantine(ValueError):
    pass


def sha(value):
    return hashlib.sha256(value if isinstance(value, bytes) else value.encode('utf8')).hexdigest()


def normalized(value):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', value).encode('ascii', 'ignore').decode().lower())


def clean_line(value):
    value = unicodedata.normalize('NFKC', value).replace('\u00ad', '')
    value = re.sub(r'/gid\d+', '', value)
    value = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]', '', value)
    return re.sub(r'\s+', ' ', value).strip()


def canonical_doi(value):
    value = value.lower().strip()
    if not re.fullmatch(r'10\.\d{4,9}/[a-z0-9][a-z0-9._;()/:\-]*', value) or re.search(r'xxxx|0000\.0000', value):
        raise Quarantine('INVALID_OR_PLACEHOLDER_DOI')
    return value


def json_write(file, value):
    file.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf8', newline='\n')


def registry_record(doi, cache, offline=False):
    file = cache / (sha(doi) + '.json')
    endpoint = 'https://api.crossref.org/works/' + urllib.parse.quote(doi, safe='')
    if offline:
        if not file.exists():
            raise Quarantine('REGISTRY_EVIDENCE_MISSING')
        record = json.loads(file.read_text(encoding='utf8'))
    else:
        request = urllib.request.Request(endpoint, headers={'User-Agent': 'ManualMechanic-ScientificPreprocessing/1.0'})
        with urllib.request.urlopen(request, timeout=30) as response:
            if response.status != 200 or urllib.parse.urlparse(response.url).hostname != 'api.crossref.org':
                raise Quarantine('REGISTRY_RESPONSE_NOT_TRUSTED')
            raw = response.read(4_000_001)
        if len(raw) > 4_000_000:
            raise Quarantine('REGISTRY_RESPONSE_TOO_LARGE')
        record = {'endpoint': endpoint, 'retrieved_at': datetime.now(timezone.utc).isoformat(),
                  'response_sha256': sha(raw), 'response': json.loads(raw)}
        record['canonical_response_sha256'] = sha(json.dumps(record['response'], sort_keys=True))
        json_write(file, record)
    if record.get('endpoint') != endpoint or not record.get('retrieved_at'):
        raise Quarantine('INVALID_REGISTRY_PROVENANCE')
    if record.get('canonical_response_sha256') != sha(json.dumps(record.get('response'), sort_keys=True)):
        raise Quarantine('REGISTRY_CACHE_INTEGRITY_MISMATCH')
    message = record.get('response', {}).get('message', {})
    if canonical_doi(message.get('DOI', '')) != doi:
        raise Quarantine('REGISTRY_DOI_MISMATCH')
    return record


def verify_registry_metadata(doi, record):
    m = record['response']['message']
    title = (m.get('title') or [''])[0]
    authors = m.get('author', [])
    date = m.get('published', {}).get('date-parts', [[]])[0]
    if not title or not authors or not date or not m.get('publisher') or not m.get('container-title'):
        raise Quarantine('REGISTRY_METADATA_INCOMPLETE')
    if m.get('type') != 'journal-article' or m.get('relation', {}).get('is-retracted-by'):
        raise Quarantine('UNSUPPORTED_OR_RETRACTED_PUBLICATION')
    licenses = [l for l in m.get('license', []) if l.get('content-version') == 'vor'
                and l.get('delay-in-days') == 0
                and l.get('URL', '').replace('http://', 'https://').rstrip('/') == LICENSE.rstrip('/')]
    if not licenses:
        raise Quarantine('VERIFIED_VOR_CC_BY_LICENSE_REQUIRED')
    if canonical_doi(m.get('DOI', '')) != doi:
        raise Quarantine('REGISTRY_DOI_MISMATCH')
    return m


def verify_metadata(doi, record, pages):
    m = verify_registry_metadata(doi, record)
    title, authors = m['title'][0], m['author']
    date = m['published']['date-parts'][0]
    front = '\n'.join(pages[:2])
    if normalized(title) not in normalized(front):
        raise Quarantine('PDF_TITLE_MISMATCH')
    # Do not accept a DOI found only in the bibliography.
    front_flat = re.sub(r'\s+', '', front).lower()
    if doi not in front_flat:
        raise Quarantine('PDF_FRONT_DOI_MISMATCH')
    for author in authors:
        name = (author.get('given', '') + ' ' + author.get('family', '')).strip()
        if not author.get('family') or normalized(name) not in normalized(front):
            raise Quarantine('PDF_AUTHORS_MISMATCH')
    published = re.search(r'Published\s*:\s*\d{1,2}\s+\w+\s+((?:19|20)\d{2})', front, re.I)
    if not published or int(published.group(1)) != date[0]:
        raise Quarantine('PDF_PUBLICATION_YEAR_MISMATCH')
    entire = re.sub(r'\s+', '', '\n'.join(pages)).lower()
    if 'creativecommons.org/licenses/by/4.0' not in entire or 'ccby-nc' in entire or 'ccby-nd' in entire:
        raise Quarantine('PDF_LICENSE_MISMATCH_OR_RESTRICTION')
    return {'doi': doi, 'title': title, 'authors': [((a.get('given', '') + ' ' + a['family']).strip()) for a in authors],
            'year': date[0], 'publisher': m['publisher'], 'venue': m['container-title'][0],
            'license': LICENSE, 'registry_endpoint': record['endpoint'], 'verified_at': record['retrieved_at'],
            'verification_scope': 'Crossref metadata/VOR license matched to PDF; publisher PDF byte identity not certified'}


def page_lines(text):
    offset = 0
    result = []
    for line in text.splitlines(keepends=True):
        result.append({'start': offset, 'end': offset + len(line), 'raw_sha256': sha(line), 'text': clean_line(line)})
        offset += len(line)
    return result


def margin_key(text):
    return re.sub(r'\b\d+\s+of\s+\d+\b', '<page>', text, flags=re.I)


def local_metadata(row, raw_pages, digest):
    """Core bibliographic fields must occur in the PDF, not just its filename."""
    front = '\n'.join(raw_pages[:2])
    title = clean_line(row.get('title', ''))
    authors = [clean_line(a) for a in re.split(r'\s+and\s+|;|,', row.get('authors', '')) if clean_line(a)]
    year = row.get('year', '')
    if len(normalized(title)) < 12 or normalized(title) not in normalized(front):
        raise Quarantine('CORE_TITLE_NOT_CONFIRMED_IN_PDF')
    if not authors or any(not normalized(a) or normalized(a) not in normalized(front) for a in authors):
        raise Quarantine('CORE_AUTHORS_NOT_CONFIRMED_IN_PDF')
    if not re.fullmatch(r'(?:19|20)\d{2}', year) or row.get('year_basis') == 'arxiv_identifier_year_not_publication_year' or not re.search(r'\b' + year + r'\b', front):
        raise Quarantine('CORE_PUBLICATION_YEAR_NOT_CONFIRMED')
    try:
        doi = canonical_doi(row.get('doi_candidate', ''))
        if doi not in re.sub(r'\s+', '', front).lower():
            doi = ''
    except Quarantine:
        doi = ''
    return {'doi': doi, 'source_id': 'sha256:' + digest, 'title': title, 'authors': authors, 'year': int(year),
            'publisher': row.get('publisher_candidate') or 'Not established', 'venue': row.get('venue_candidate') or 'Not established',
            'license': row.get('license_declared') or 'Not established', 'registry_endpoint': '',
            'verified_at': datetime.now(timezone.utc).isoformat(), 'acceptance_policy': 'local_research',
            'verification_scope': 'Audit core metadata matched to local PDF; license and registry not evaluated'}


def clean_pages(raw_pages, local_research=False):
    lines = [page_lines(text) for text in raw_pages]
    margins = collections.Counter()
    for page in lines:
        visible = [l for l in page if l['text']]
        margins.update(set(margin_key(l['text']) for l in visible[:3] + visible[-3:]))
    repeated = {key for key, count in margins.items() if count >= max(3, (len(lines) + 1) // 2)}
    abstract_seen = local_research and not any(re.search(r'^Abstract\b', text, re.M | re.I) for text in raw_pages[:2])
    references_seen = False
    output = []
    for number, page in enumerate(lines, 1):
        visible = [l for l in page if l['text']]
        edge = {l['start'] for l in visible[:3] + visible[-3:]}
        kept, removed = [], []
        printed = None
        for line in page:
            value = line['text']
            label = re.search(r'\b(\d+)\s+of\s+(\d+)\s*$', value)
            if label and line['start'] in edge and int(label[2]) == len(raw_pages):
                printed = label[0]
            if re.fullmatch(r'(?:\d+\.?\s+)?References\s*', value, re.I):
                references_seen = True
            if not abstract_seen and re.match(r'^Abstract\b', value, re.I):
                abstract_seen = True
            reason = None
            if references_seen:
                reason = 'references_and_trailing_matter'
            elif not abstract_seen:
                reason = 'front_matter'
            elif not value:
                reason = 'blank_or_noise'
            elif line['start'] in edge and (margin_key(value) in repeated or re.fullmatch(r'\d+', value)):
                reason = 'repeated_margin_or_page_number'
            if reason:
                removed.append({'start': line['start'], 'end': line['end'], 'reason': reason})
            else:
                kept.append(line)
        output.append({'pdf_page': number, 'printed_page': printed or f'not detected; PDF p. {number}',
                       'raw_text_sha256': sha(raw_pages[number - 1]), 'raw_chars': len(raw_pages[number - 1]),
                       'lines': kept, 'removed': removed})
    if (not abstract_seen or not references_seen) and not local_research:
        raise Quarantine('ABSTRACT_OR_REFERENCE_BOUNDARY_NOT_FOUND')
    if sum(len(l['text']) for p in output for l in p['lines']) < 2000:
        raise Quarantine('INSUFFICIENT_BODY_TEXT')
    for page in output:
        if not local_research and page['lines'] and sum(len(l['text']) for l in page['lines']) < 80:
            raise Quarantine('SPARSE_BODY_PAGE_REQUIRES_VISUAL_REVIEW')
    return output


def make_chunks(pages, doi, digest, target_chars=1500, risk_check=None):
    chunks = []
    heading = 'Abstract'
    for page in pages:
        pending = []
        for line in page['lines']:
            if risk_check and risk_check([line]):
                if pending:
                    chunks.append(chunk_record(pending, page, doi, digest, heading, len(chunks) + 1))
                    pending = []
                chunks.append(chunk_record([line], page, doi, digest, heading, len(chunks) + 1))
                continue
            # Bare numeric table rows and units ("100 Full efficiency", "10 Hz") are not section headings.
            if len(line['text']) < 160 and re.match(r'^(?:\d+\.|\d+(?:\.\d+)+\.?)\s+[A-Z]', line['text']):
                if pending:
                    chunks.append(chunk_record(pending, page, doi, digest, heading, len(chunks) + 1))
                    pending = []
                heading = line['text']
            if pending and sum(len(l['text']) + 1 for l in pending) + len(line['text']) > target_chars:
                chunks.append(chunk_record(pending, page, doi, digest, heading, len(chunks) + 1))
                pending = []
            pending.append(line)
        if pending:
            chunks.append(chunk_record(pending, page, doi, digest, heading, len(chunks) + 1))
    return chunks


def chunk_record(lines, page, doi, digest, heading, index):
    text = ' '.join(l['text'] for l in lines)
    return {'chunk_id': f'{digest[:16]}:p{page["pdf_page"]}:{index}:{sha(text)[:12]}',
            'source_sha256': digest, 'doi': doi, 'pdf_page': page['pdf_page'], 'printed_page': page['printed_page'],
            'source_heading': heading, 'text': text, 'text_sha256': sha(text),
            'offset_unit': 'unicode_codepoint_in_pypdf_page_text',
            'source_spans': [{k: line[k] for k in ('start', 'end', 'raw_sha256')} for line in lines]}


def validate_citations(chunks, raw_pages):
    for c in chunks:
        number = c['pdf_page']
        if not isinstance(number, int) or not 1 <= number <= len(raw_pages):
            raise Quarantine('CITATION_PAGE_INVALID')
        raw = raw_pages[number - 1]
        pieces = []
        previous_end = 0
        for span in c['source_spans']:
            start, end = span['start'], span['end']
            if not 0 <= previous_end <= start < end <= len(raw) or sha(raw[start:end]) != span['raw_sha256']:
                raise Quarantine('CITATION_SOURCE_SPAN_MISMATCH')
            pieces.append(clean_line(raw[start:end]))
            previous_end = end
        if ' '.join(pieces) != c['text'] or sha(c['text']) != c['text_sha256']:
            raise Quarantine('CITATION_TEXT_MISMATCH')


def export_manifest(metadata, digest, chunks):
    local = metadata.get('acceptance_policy') == 'local_research'
    identity = metadata['doi'] or metadata['source_id']
    return {'slug': 'paper_' + sha(identity)[:20], 'title': metadata['title'], 'scope': 'general',
            'manufacturer': 'Not applicable: scientific research, not manufacturer documentation',
            'publisher': metadata['publisher'], 'source_host': 'doi.org (resolver; original download host not established)',
            'document_number': identity, 'revision': 'Not stated: source identified by DOI or SHA-256',
            'url': 'https://doi.org/' + metadata['doi'] if metadata['doi'] else 'https://manualmechanic.invalid/local-source/' + digest, 'source_sha256': digest,
            'rights_status': 'local_research_unverified' if local else 'licensed_full_text', 'applicability': [], 'bibliography': metadata,
            'content_type': 'local_research_source_text' if local else 'cleaned_licensed_source_text_not_generated_summary',
            'modification_notice': 'Front matter, reference section and trailing matter, repeated margins and extraction noise removed; whitespace/Unicode normalized; page-bounded chunks. Not technical approval.',
            'sections': [{'section': str(i), 'heading': f'PDF p. {c["pdf_page"]}: {c["source_heading"]} ({c["chunk_id"]})',
                          'pdf_page': c['pdf_page'], 'printed_page': c['printed_page'], 'summary': c['text']}
                         for i, c in enumerate(chunks, 1)]}


def contract_outputs(manifest):
    result = subprocess.run(['node', str(Path(__file__).with_name('scientific-rag-export.mjs'))],
                            input=json.dumps(manifest), encoding='utf8', capture_output=True, check=False)
    if result.returncode:
        raise Quarantine('EXISTING_RAG_CONTRACT_REJECTED')
    return json.loads(result.stdout)


def within(path, root):
    return path == root or root in path.parents


def preprocess(audit_file, corpus, out, dois=None, offline=False, all_candidates=False, local_research=False):
    corpus, out = Path(corpus).resolve(), Path(out).resolve()
    if within(out, corpus) or within(out, (REPO / 'backend' / 'knowledge').resolve()):
        raise ValueError('Output must be isolated from source PDFs and production knowledge.')
    if all_candidates and not offline:
        raise ValueError('All-candidate processing requires offline verification evidence.')
    if local_research and not (all_candidates and offline):
        raise ValueError('Local research requires --all-candidates --offline.')
    requested = [canonical_doi(d) for d in (dois or [])]
    if len(set(requested)) != len(requested):
        raise ValueError('Duplicate requested DOI.')
    with Path(audit_file).open(encoding='utf8', newline='') as f:
        rows = list(csv.DictReader(f))
    excluded = []
    if all_candidates:
        selected = []
        seen = set()
        for row in rows:
            if row.get('disposition') == 'reject_duplicate_copy' or row.get('sha256') in seen:
                excluded.append({'source_path': row.get('path'), 'sha256': row.get('sha256'), 'reason': 'AUDITED_DUPLICATE_COPY'})
                continue
            seen.add(row.get('sha256'))
            selected.append(row)
    else:
        selected = [next((r for r in rows if r.get('doi_candidate', '').lower() == doi
                         and r.get('disposition') != 'reject_duplicate_copy'), None) for doi in requested]
    out.mkdir(parents=True, exist_ok=True)
    lock = out / '.preprocess.lock'
    with lock.open('x', encoding='utf8') as f:
        f.write(str(os.getpid()))
    result = {'pipeline_version': VERSION, 'extractor': 'pypdf ' + PYPDF_VERSION,
              'code_sha256': {'pipeline': sha(Path(__file__).read_bytes()),
                              'contract_adapter': sha(Path(__file__).with_name('scientific-rag-export.mjs').read_bytes())},
              'audit_manifest_sha256': sha(Path(audit_file).read_bytes()),
              'created_at': datetime.now(timezone.utc).isoformat(), 'staged': [], 'skipped': [], 'quarantined': [],
              'candidate_count': len(selected), 'duplicates_excluded': excluded,
              'acceptance_policy': 'local_research' if local_research else 'verified_license',
              'production_ingestion': False}
    try:
        cache = out / 'verification'
        cache.mkdir(exist_ok=True)
        ledger_file = out / 'ledger.json'
        ledger = json.loads(ledger_file.read_text(encoding='utf8')) if ledger_file.exists() else []
        for index, row in enumerate(selected):
            doi = (row.get('doi_candidate') or '').strip().lower() if row else requested[index]
            try:
                allowed_domains = {'core_hydraulics', 'supporting_maintenance_methods',
                                   'supporting_ai_rag_governance_procurement', 'background_only_cross_domain'} if all_candidates else {'core_hydraulics'}
                if not row or row.get('domain_screen') not in allowed_domains:
                    raise Quarantine('AUDITED_RELEVANT_CANONICAL_DOCUMENT_REQUIRED')
                file = (corpus / row['path']).resolve()
                if not within(file, corpus):
                    raise Quarantine('SOURCE_PATH_OUTSIDE_CORPUS')
                digest = sha(file.read_bytes())
                if digest != row['sha256']:
                    raise Quarantine('AUDIT_HASH_MISMATCH')
                if not doi and not local_research:
                    raise Quarantine('INVALID_OR_PLACEHOLDER_DOI' if 'PLACEHOLDER_DOI' in row.get('reasons', '') else 'CANONICAL_DOI_REQUIRED')
                if not local_research:
                    doi = canonical_doi(doi)
                prior = next((r for r in ledger if (doi and r['doi'] == doi) or r['sha256'] == digest), None)
                if prior:
                    if (not local_research and prior['doi'] != doi) or prior['sha256'] != digest:
                        raise Quarantine('DUPLICATE_IDENTITY_CONTENT_CONFLICT')
                    if local_research and prior.get('acceptance_policy') != 'local_research':
                        raise Quarantine('OUTPUT_ACCEPTANCE_POLICY_CONFLICT')
                    if not prior.get('artifact_sha256') or any(
                        not (out / prior['slug'] / name).is_file()
                        or sha((out / prior['slug'] / name).read_bytes()) != digest
                        for name, digest in prior['artifact_sha256'].items()
                    ):
                        raise Quarantine('LEDGER_OUTPUT_MISSING_OR_CHANGED')
                    result['skipped'].append({'doi': doi, 'reason': 'ALREADY_STAGED_IDENTITY_AND_HASH'})
                    continue
                if not local_research:
                    record = registry_record(doi, cache, offline)
                    verify_registry_metadata(doi, record)
                reader = PdfReader(file, strict=False)
                if reader.is_encrypted:
                    raise Quarantine('ENCRYPTED_PDF')
                raw_pages = [page.extract_text() or '' for page in reader.pages]
                metadata = local_metadata(row, raw_pages, digest) if local_research else verify_metadata(doi, record, raw_pages)
                doi = metadata['doi']
                pages = clean_pages(raw_pages, local_research)
                if local_research:
                    # Reuse the existing layout classifier; isolate risky lines from valid prose.
                    import importlib.util
                    spec = importlib.util.spec_from_file_location('layout_triage', Path(__file__).with_name('review-scientific-pilot.py'))
                    layout = importlib.util.module_from_spec(spec)
                    spec.loader.exec_module(layout)
                    chunks = make_chunks(pages, doi, digest, risk_check=layout.page_risks)
                else:
                    chunks = make_chunks(pages, doi, digest)
                validate_citations(chunks, raw_pages)
                manifest = export_manifest(metadata, digest, chunks)
                outputs = contract_outputs(manifest)
                dest = out / manifest['slug']
                if dest.exists():
                    raise Quarantine('OUTPUT_EXISTS_WITHOUT_LEDGER_ENTRY')
                with tempfile.TemporaryDirectory(dir=out, prefix='.pending-') as temp:
                    pending = Path(temp)
                    json_write(pending / 'manifest.json', manifest)
                    json_write(pending / (manifest['slug'] + '.json'), outputs['sidecar'])
                    (pending / (manifest['slug'] + '.md')).write_text(outputs['markdown'], encoding='utf8', newline='\n')
                    (pending / 'chunks.jsonl').write_text(''.join(json.dumps(c, ensure_ascii=False) + '\n' for c in chunks), encoding='utf8', newline='\n')
                    (pending / 'pages.jsonl').write_text(''.join(json.dumps(p, ensure_ascii=False) + '\n' for p in pages), encoding='utf8', newline='\n')
                    pending.rename(dest)
                item = {'doi': doi, 'sha256': digest, 'slug': manifest['slug'], 'source_path': row['path'],
                        'pages': len(raw_pages), 'chunks': len(chunks), 'citation_spans_checked': sum(len(c['source_spans']) for c in chunks),
                        'acceptance_policy': 'local_research' if local_research else 'verified_license',
                        'artifact_sha256': {p.name: sha(p.read_bytes()) for p in sorted(dest.iterdir())}}
                ledger.append(item)
                temp_ledger = out / '.ledger.tmp'
                json_write(temp_ledger, ledger)
                temp_ledger.replace(ledger_file)
                result['staged'].append(item)
            except Exception as error:
                reason = str(error) if isinstance(error, Quarantine) else type(error).__name__
                result['quarantined'].append({'doi': doi or None, 'source_path': row.get('path') if row else None,
                                              'source_sha256': row.get('sha256') if row else None, 'reason': reason})
        json_write(out / 'run-summary.json', result)
        if result['quarantined']:
            with (out / 'quarantine.jsonl').open('a', encoding='utf8', newline='\n') as f:
                for item in result['quarantined']:
                    f.write(json.dumps(item) + '\n')
        return result
    finally:
        lock.unlink()


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--audit', required=True)
    parser.add_argument('--corpus', required=True)
    parser.add_argument('--out-dir', required=True)
    selection = parser.add_mutually_exclusive_group(required=True)
    selection.add_argument('--doi', action='append')
    selection.add_argument('--all-candidates', action='store_true', help='Scan every unique audited candidate using offline proof.')
    parser.add_argument('--offline', action='store_true')
    parser.add_argument('--local-research', action='store_true', help='Local core-metadata policy; no license, DOI or registry requirement.')
    args = parser.parse_args()
    if args.all_candidates and not args.offline:
        parser.error('--all-candidates requires --offline.')
    if args.doi and len(args.doi) > 5:
        parser.error('Pilot limit is five papers per invocation.')
    report = preprocess(args.audit, args.corpus, args.out_dir, args.doi, args.offline, args.all_candidates, args.local_research)
    print(json.dumps(report, ensure_ascii=False))
    sys.exit(1 if report['quarantined'] else 0)
