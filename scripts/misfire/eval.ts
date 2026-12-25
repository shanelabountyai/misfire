// misfire:eval: every golden case, one line each, then totals. Exits non-zero on any difference.
import { countValues, diff, FAMILIES, readConfig, readGolden, run } from './cases';

const config = readConfig();
const golden = readGolden();
let match = 0;
let differ = 0;
let values = 0;
for (const family of FAMILIES) {
  for (const c of golden[family]) {
    let problems: string[];
    try {
      problems = diff(c.expected, run(family, c, golden, config));
    } catch (e) {
      problems = [`threw ${(e as Error).message}`];
    }
    values += countValues(c.expected);
    if (problems.length) differ++;
    else match++;
    console.log([`${problems.length ? 'DIFFER' : 'match '} ${family.padEnd(9)} ${c.id}`, ...problems].join('\n         '));
  }
}
console.log(`misfire:eval: ${match + differ} cases (${values} expected values), ${match} match, ${differ} differ`);
process.exit(differ || !match ? 1 : 0);
