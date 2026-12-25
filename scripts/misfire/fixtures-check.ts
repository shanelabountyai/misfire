// fixtures:check: the golden fixtures and the configuration they run against are frozen. Each file's SHA-256 must equal
// the one in fixtures/golden/MANIFEST.json, and in a git work tree neither directory may have an uncommitted change.
// `--write` regenerates the manifest; only a commit that says why may do that.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const MANIFEST = 'fixtures/golden/MANIFEST.json';
const DIRS = ['fixtures/golden', 'config/misfire'];
const list = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(join(dir, e.name)) : [join(dir, e.name)]));
const files = DIRS.flatMap(list).filter((p) => p !== MANIFEST).sort();
const actual: Record<string, string> = Object.fromEntries(files.map((p) => [p, createHash('sha256').update(readFileSync(p)).digest('hex')]));

if (process.argv.includes('--write')) {
  writeFileSync(MANIFEST, `${JSON.stringify({ algorithm: 'sha256', files: actual }, null, 2)}\n`);
  console.log(`fixtures:check: wrote ${MANIFEST} (${files.length} files)`);
  process.exit(0);
}

const problems: string[] = [];
const recorded: Record<string, string> = JSON.parse(readFileSync(MANIFEST, 'utf8')).files;
for (const p of [...new Set([...Object.keys(recorded), ...files])].sort()) {
  if (!(p in actual)) problems.push(`missing: ${p}`);
  else if (!(p in recorded)) problems.push(`not in manifest: ${p}`);
  else if (recorded[p] !== actual[p]) problems.push(`hash differs: ${p}`);
}
if (existsSync('.git')) {
  const dirty = execFileSync('git', ['status', '--porcelain', '--', ...DIRS], { encoding: 'utf8' }).trim();
  if (dirty) problems.push(`uncommitted change:\n${dirty}`);
}
for (const p of problems) console.log(p);
console.log(`fixtures:check: ${files.length} files, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
