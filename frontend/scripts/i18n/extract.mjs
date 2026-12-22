// Lists the Indonesian UI text in src/, in the form the translator looks it up (see src/i18n/translate.ts).
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const TEXT_PROPS = new Set(['title', 'aria-label', 'placeholder', 'alt', 'label', 'aria-description', 'aria-roledescription', 'aria-valuetext']);
const entities = { nbsp: '\u00a0', amp: '&', lt: '<', gt: '>', quot: '"', rarr: '→', larr: '←', middot: '·', hellip: '…', ndash: '–', mdash: '—', times: '×' };
const decode = (text) => text.replace(/&(\w+);/g, (all, name) => entities[name] ?? all);
/** What the JSX compiler leaves of a text node: lines trimmed and joined with one space. */
const jsxText = (text) => decode(text.split(/\r?\n/).map((line, i, all) => {
  let out = line.replace(/\t/g, ' ');
  if (i > 0) out = out.replace(/^ +/, '');
  if (i < all.length - 1) out = out.replace(/ +$/, '');
  return out;
}).filter(Boolean).join(' '));
const hasWords = (text) => /\p{L}{2}/u.test(text);

/** `shown` text is certain to reach the screen (JSX text and text attributes); `maybe` is any other prose-like string. */
export function extract(root) {
  const shown = new Map(), maybe = new Map();
  const add = (map, text, file) => { const key = text.trim(); if (hasWords(key) && !map.has(key)) map.set(key, file); };
  const files = fs.readdirSync(root, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !f.startsWith('i18n')).sort();
  for (const file of files) {
    const source = ts.createSourceFile(file, fs.readFileSync(path.join(root, file), 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (node, attr) => {
      if (ts.isImportDeclaration(node) || ts.isTypeNode(node) || ts.isTypeAliasDeclaration(node)) return;
      if (ts.isJsxAttribute(node)) attr = node.name.getText();
      if (ts.isJsxText(node)) add(shown, jsxText(node.text), file);
      else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
        if (ts.isJsxAttribute(node.parent) && TEXT_PROPS.has(attr)) add(shown, node.text, file);
        else if (attr !== 'className' && attr !== 'd' && /^\p{Lu}\p{Ll}|\p{Ll}[ ,.?!]+\p{L}|^ .*\p{L}|\p{L}.* $/u.test(node.text)) add(maybe, node.text, file);
      } else if (ts.isTemplateExpression(node) && attr !== 'className') {
        let text = node.head.text;
        node.templateSpans.forEach((span, i) => { text += `{${i}}${span.literal.text}`; });
        if (/\p{L}{2}/u.test(text.replace(/\{\d+\}/g, '')) && (/ /.test(text))) add(maybe, text, file);
      }
      ts.forEachChild(node, (child) => visit(child, ts.isJsxElement(node) || ts.isJsxFragment(node) ? undefined : attr));
    };
    visit(source);
  }
  for (const key of shown.keys()) maybe.delete(key);
  return { shown, maybe };
}

if (process.argv[2] === 'list') {
  const { shown, maybe } = extract('src');
  let last = '';
  let n = 0;
  for (const [text, file] of [...shown, ...maybe].sort((a, b) => a[1].localeCompare(b[1]))) {
    if (file !== last) { console.log(`# ${file}`); last = file; }
    n += 1;
    console.log(`${n}\t${JSON.stringify(text).slice(1, -1)}`);
  }
}
