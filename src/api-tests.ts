// npm run api-tests: which planted bugs the type check and the API's own tests notice.
import { bugs } from './bugs.ts';
import { pool, run, withCopy } from './setups.ts';

const rows = await pool([null, ...bugs], 2, (bug) =>
  withCopy(bug, async (dir) => {
    const tsc = await run('npx', ['tsc'], dir);
    const tests = await run('node', ['--test', 'test/**/*.test.ts'], dir);
    return { bug: bug?.id ?? 'no bug', tsc: tsc.status, tests: tests.status };
  }),
);
for (const r of rows) {
  const verdict = (code: number, bad: string) => (code === 0 ? 'passes' : bad).padEnd(8);
  console.log(
    `${r.bug.padEnd(19)}tsc ${verdict(r.tsc, 'fails')}  tests ${verdict(r.tests, 'fail')}`.trimEnd(),
  );
}
