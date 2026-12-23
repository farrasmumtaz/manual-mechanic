// Contract adapter only: never calls ingest() or writes to the knowledge directory.
import fs from 'node:fs';
import { validateManifest, buildOutputs } from './ingest-knowledge-doc.mjs';

const manifest = JSON.parse(fs.readFileSync(0, 'utf8'));
const errors = validateManifest(manifest, { localResearch: manifest.bibliography?.acceptance_policy === 'local_research' });
if (manifest.scope !== 'general' || manifest.applicability?.length !== 0) {
  errors.push('Scientific research must remain general, without asset applicability.');
}
if (errors.length) {
  process.stderr.write(JSON.stringify(errors));
  process.exitCode = 1;
} else {
  const output = buildOutputs(manifest);
  const attribution = `Authors: ${manifest.bibliography.authors.join('; ')}\nSource: ${manifest.url}\nLicense: ${manifest.bibliography.license}\nChanges: ${manifest.modification_notice}\n`;
  output.markdown = output.markdown.replace('\n\n', `\n\n${attribution}\n`);
  output.sidecar.bibliography = manifest.bibliography;
  output.sidecar.modification_notice = manifest.modification_notice;
  output.sidecar.content_type = manifest.content_type;
  process.stdout.write(JSON.stringify(output));
}
