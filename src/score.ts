// npm run score: every planted bug through every setup, four at a time.
import { bugs } from './bugs.ts';
import { pool, setups, withCopy } from './setups.ts';

const jobs = [null, ...bugs].flatMap((bug) => setups.map((setup) => ({ bug, setup })));
const cells = await pool(jobs, 4, async ({ bug, setup }) => {
  const { findings, exit } = await withCopy(bug, setup.run);
  const hit = bug ? findings.some((f) => f.rule === bug.rule) : findings.length > 0;
  return `${hit ? 'reports' : '-'}, exit ${exit}`;
});

const widths = setups.map((s) => Math.max(s.label.length, 'reports, exit 0'.length) + 2);
const row = (name: string, values: string[]) =>
  console.log(
    (name.padEnd(19) + values.map((v, i) => v.padEnd(widths[i] ?? 0)).join('')).trimEnd(),
  );
row(
  '',
  setups.map((s) => s.label),
);
[null, ...bugs].forEach((bug, i) => {
  row(bug?.id ?? 'no bug', cells.slice(i * setups.length, (i + 1) * setups.length));
});
