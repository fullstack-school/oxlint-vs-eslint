import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { scoreRun } from '../src/agents.ts';
import { bugs } from '../src/bugs.ts';
import { pool, run, setups, withCopy } from '../src/setups.ts';

const reported = {
  eslint: 7, // everything but impossible-range
  migrated: 1, // only unused-result
  'migrated-type-aware': 7,
  default: 2, // unused-result and impossible-range, as warnings
};

test('every planted bug passes the type check', async () => {
  const codes = await pool(bugs, 4, (bug) =>
    withCopy(bug, async (dir) => (await run('npx', ['tsc'], dir)).status),
  );
  assert.deepEqual(
    codes,
    bugs.map(() => 0),
  );
});

void describe('the four setups', () => {
  for (const setup of setups) {
    test(`${setup.label} is quiet on the clean API`, async () => {
      const { findings, exit } = await withCopy(null, setup.run);
      assert.deepEqual({ findings, exit }, { findings: [], exit: 0 });
    });

    test(`${setup.label} reports ${reported[setup.id]} of ${bugs.length}`, async () => {
      const results = await pool(bugs, 4, (bug) => withCopy(bug, setup.run));
      const hits = results.filter((r, i) => r.findings.some((f) => f.rule === bugs[i]?.rule));
      assert.equal(hits.length, reported[setup.id]);
    });
  }

  test('ESLint and type-aware Oxlint report the same lines', async () => {
    const linesFrom = (id: string) =>
      pool(bugs, 4, (bug) =>
        withCopy(bug, async (dir) => {
          const setup = setups.find((s) => s.id === id);
          assert.ok(setup);
          const { findings } = await setup.run(dir);
          return findings.map((f) => `${f.file}:${f.line} ${f.rule}`).sort();
        }),
      );
    assert.deepEqual(await linesFrom('eslint'), await linesFrom('migrated-type-aware'));
  });

  test('no config: Oxlint warns about both bugs and still exits 0', async () => {
    const setup = setups.find((s) => s.id === 'default');
    assert.ok(setup);
    const results = await pool(bugs, 4, (bug) => withCopy(bug, setup.run));
    assert.ok(results.every((r) => r.exit === 0));
  });
});

test('Claude Code runs: how many of the bugs each lint setup reports', async () => {
  const counts = async (ids: string[]) =>
    (await pool(ids, 3, scoreRun)).map((r) => r.caught.length);
  assert.deepEqual(await counts(['move1', 'move2', 'move3']), [7, 7, 7]);
  assert.deepEqual(await counts(['add1', 'add2', 'add3']), [2, 2, 2]);
  assert.deepEqual(await counts(['typed1', 'typed2', 'typed3']), [4, 8, 8]);
});
