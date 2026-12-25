// misfire:lint: fails on a forbidden import or token under src/lib/misfire/ (CLAUDE.md architecture rules 1 and 2).
// It walks the TypeScript syntax tree, so a comment, string or regular expression can neither trip it nor hide from it.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

const DIR = process.argv[2] ?? 'src/lib/misfire';
const FORBIDDEN = new Set([
  'Date', 'Intl', 'performance', 'setTimeout', 'setInterval', // clocks and locale data
  'crypto', 'fetch', 'XMLHttpRequest', 'WebSocket', // randomness and network
  'process', 'globalThis', 'require', 'eval', 'Function', // environment and ways round this list
  'parseFloat', 'toFixed', 'toPrecision', 'localeCompare', 'toLocaleString', 'toLocaleLowerCase', 'toLocaleUpperCase',
]);
const MATH_ALLOWED = new Set(['max', 'min', 'abs']); // each keeps an integer an integer
const DIVISION_HOME = { file: 'time.ts', fn: 'idiv' }; // the one place that may divide, or use Math.floor

const files = existsSync(DIR) ? (readdirSync(DIR, { recursive: true }) as string[]).filter((f) => /\.[cm]?[jt]sx?$/.test(f)).sort() : [];
const problems: string[] = [];

for (const f of files) {
  const path = join(DIR, f);
  const sf = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
  const report = (n: ts.Node, what: string) => problems.push(`${path}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1}: ${what}`);
  const inIdiv = (n: ts.Node): boolean => {
    for (let p: ts.Node | undefined = n; p; p = p.parent) {
      if (ts.isFunctionDeclaration(p) && p.name?.text === DIVISION_HOME.fn) return f === DIVISION_HOME.file;
    }
    return false;
  };
  const checkImport = (n: ts.Node, spec: ts.Node | undefined) => {
    const text = spec && ts.isStringLiteralLike(spec) ? spec.text : undefined;
    if (text !== 'zod' && !/^\.\/[\w-]+$/.test(text ?? '')) report(n, `import '${text ?? '(computed)'}'`);
  };

  const visit = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n) || (ts.isExportDeclaration(n) && n.moduleSpecifier)) checkImport(n, n.moduleSpecifier);
    if (ts.isImportEqualsDeclaration(n)) report(n, 'import =');
    if (ts.isImportTypeNode(n)) checkImport(n, ts.isLiteralTypeNode(n.argument) ? n.argument.literal : undefined);
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword) report(n, 'dynamic import');
    if (ts.isIdentifier(n) && FORBIDDEN.has(n.text)) report(n, n.text);
    if (ts.isIdentifier(n) && n.text === 'Math') {
      const member = ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n ? n.parent.name.text : undefined;
      if (!member || !(MATH_ALLOWED.has(member) || (member === 'floor' && inIdiv(n)))) report(n, `Math.${member ?? '(computed)'}`);
    }
    if (ts.isNumericLiteral(n) && !/^0[xob]/i.test(n.getText(sf)) && /\.|e-/i.test(n.getText(sf))) report(n, `float literal ${n.getText(sf)}`);
    if (ts.isBinaryExpression(n)) {
      const op = n.operatorToken.kind;
      if (op === ts.SyntaxKind.AsteriskAsteriskToken || op === ts.SyntaxKind.AsteriskAsteriskEqualsToken) report(n, "'**'");
      if ((op === ts.SyntaxKind.SlashToken || op === ts.SyntaxKind.SlashEqualsToken) && !inIdiv(n)) report(n, "'/' outside idiv");
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}

if (files.length === 0) problems.push(`${DIR}: no files to check`);
for (const p of problems) console.log(p);
console.log(`misfire:lint: ${files.length} files under ${DIR}, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
