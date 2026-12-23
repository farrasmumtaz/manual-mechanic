"""Offline fail-closed layout triage of an existing scientific preprocessing pilot."""
import argparse
import importlib.util
import json
from pathlib import Path
import re

from pypdf import PdfReader

spec = importlib.util.spec_from_file_location('preprocessing', Path(__file__).with_name('preprocess-scientific-papers.py'))
pre = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pre)


def numeric_row(line):
    # Exclude explicit citation URLs/DOIs and Funding identifiers before counting cell values.
    numeric_text = re.sub(r'https?://\S+|\bdoi\s*:\s*10\.\d{4,9}/\S+', ' ', line, flags=re.I)
    if re.match(r'^Funding\s*:', numeric_text, re.I):
        numeric_text = re.sub(r'\b[A-Z]{2,}\d+(?:[/-]\d+)+\b', ' ', numeric_text)
    return len(re.findall(r'\b\d+(?:\.\d+)?\b', numeric_text)) >= 4


def page_risks(lines):
    text = ' '.join(line['text'] for line in lines)
    reasons = []
    if re.search(r'\b(?:Table|Figure|Equation|Eq\.)\s*\d', text, re.I):
        reasons.append('TABLE_FIGURE_EQUATION_PAGE_NOT_VISUALLY_VERIFIED')
    if re.search(r'[=∑∫√±≤≥∏∈∂α-ωΑ-Ω{}^]', text):
        reasons.append('MATHEMATICAL_LAYOUT_NOT_VERIFIED')
    if any(numeric_row(line['text']) for line in lines):
        reasons.append('NUMERIC_ROW_LAYOUT_NOT_VERIFIED')
    return reasons


def review(source, corpus, out, local_research=False):
    source, corpus, out = Path(source).resolve(), Path(corpus).resolve(), Path(out).resolve()
    if pre.within(out, source) or pre.within(out, corpus) or pre.within(out, pre.REPO / 'backend' / 'knowledge'):
        raise ValueError('Review output must be isolated from preprocessing sources and knowledge.')
    ledger_file = source / 'ledger.json'
    ledger = json.loads(ledger_file.read_text(encoding='utf8'))
    if not ledger:
        raise ValueError('Review requires verified staged documents.')
    result = {'schema_version': 1, 'source_ledger_sha256': pre.sha(ledger_file.read_bytes()),
              'method': 'Chunk-level local research text/layout triage' if local_research else 'Conservative page-level text/layout triage with bibliographic/funding token normalization',
              'review_code_sha256': pre.sha(Path(__file__).read_bytes()),
              'documents': [], 'candidate_chunks': 0, 'included_chunks': 0, 'quarantined_chunks': 0}
    for item in ledger:
        folder = source / item['slug']
        if not pre.within(folder.resolve(), source):
            raise ValueError('Invalid source folder')
        for name, digest in item['artifact_sha256'].items():
            file = (folder / name).resolve()
            if not pre.within(file, folder) or pre.sha(file.read_bytes()) != digest:
                raise ValueError('Preprocessing artifact changed')
        file = (corpus / item['source_path']).resolve()
        if not pre.within(file, corpus) or pre.sha(file.read_bytes()) != item['sha256']:
            raise ValueError('Original PDF changed')
        pages = [page.extract_text() or '' for page in PdfReader(file).pages]
        manifest = json.loads((folder / 'manifest.json').read_text(encoding='utf8'))
        if local_research:
            if item.get('acceptance_policy') != 'local_research' or manifest['bibliography'].get('acceptance_policy') != 'local_research':
                raise ValueError('Explicit local research metadata required')
            bib = manifest['bibliography']
            pre.local_metadata({'title': bib['title'], 'authors': ';'.join(bib['authors']), 'year': str(bib['year'])}, pages, item['sha256'])
        else:
            proof = pre.registry_record(item['doi'], source / 'verification', offline=True)
            pre.verify_metadata(item['doi'], proof, pages)
        chunks = [json.loads(line) for line in (folder / 'chunks.jsonl').read_text(encoding='utf8').splitlines()]
        pre.validate_citations(chunks, pages)
        cleaned = pre.clean_pages(pages, local_research)
        risk_by_page = {page['pdf_page']: page_risks(page['lines']) for page in cleaned}
        entries = []
        for chunk in chunks:
            lines = [{'text': pre.clean_line(pages[chunk['pdf_page'] - 1][s['start']:s['end']])} for s in chunk['source_spans']]
            reasons = page_risks(lines) if local_research else risk_by_page[chunk['pdf_page']]
            if local_research and (len(chunk['text']) < 80 or sum(c.isalpha() for c in chunk['text']) / max(1, len(chunk['text'])) < 0.55):
                reasons = [*reasons, 'LOW_QUALITY_OR_FRAGMENTARY_TEXT']
            entries.append({'chunk_id': chunk['chunk_id'], 'text_sha256': chunk['text_sha256'],
                            'pdf_page': chunk['pdf_page'], 'decision': 'quarantine' if reasons else 'include_narrative',
                            'source_spans_verified': True, 'reasons': reasons})
        proof_file = pre.sha(item['doi']) + '.json'
        doc = {'doi': item['doi'], 'source_sha256': item['sha256'], 'slug': item['slug'],
               'verification_file': '' if local_research else proof_file, 'verification_sha256': '' if local_research else pre.sha((source / 'verification' / proof_file).read_bytes()),
               'acceptance_policy': 'local_research' if local_research else 'verified_license',
               'chunks': entries}
        result['documents'].append(doc)
        result['candidate_chunks'] += len(entries)
        result['included_chunks'] += sum(e['decision'] == 'include_narrative' for e in entries)
        result['quarantined_chunks'] += sum(e['decision'] == 'quarantine' for e in entries)
    out.mkdir(parents=True, exist_ok=True)
    pre.json_write(out / 'review.json', result)
    return {k: v for k, v in result.items() if k != 'documents'}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', required=True)
    parser.add_argument('--corpus', required=True)
    parser.add_argument('--out-dir', required=True)
    parser.add_argument('--local-research', action='store_true')
    args = parser.parse_args()
    print(json.dumps(review(args.source, args.corpus, args.out_dir, args.local_research)))
