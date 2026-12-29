import assert from 'node:assert/strict';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { oxlint, withCopy } from '../src/setups.ts';

const root = join(import.meta.dirname, '..');

/** The API with the canary and this repo's lint config, after `change` has edited them. */
const lintWith = (change: (dir: string) => void) =>
  withCopy(null, async (dir) => {
    cpSync(join(root, 'src/lint-canary.ts'), join(dir, 'src/lint-canary.ts'));
    cpSync(join(root, '.oxlintrc.json'), join(dir, '.oxlintrc.json'));
    change(dir);
    return oxlint(dir);
  });

const edit = (file: string, from: string, to: string) => (dir: string) => {
  const text = readFileSync(join(dir, file), 'utf8');
  assert.ok(text.includes(from), `${file} contains ${from}`);
  writeFileSync(join(dir, file), text.replace(from, to));
};

const canaryFired = (r: Awaited<ReturnType<typeof lintWith>>) =>
  r.exit === 1 && r.findings.some((f) => f.file === 'src/lint-canary.ts');

test('type-aware rules running: the canary is quiet', async () => {
  const r = await lintWith(() => {});
  assert.deepEqual({ exit: r.exit, findings: r.findings }, { exit: 0, findings: [] });
});

test('typeAware off: the canary fails the lint', async () => {
  assert.ok(
    canaryFired(await lintWith(edit('.oxlintrc.json', '"typeAware": true', '"typeAware": false'))),
  );
});

test('no-floating-promises removed from the config: the canary fails the lint', async () => {
  const r = await lintWith(
    edit('.oxlintrc.json', '"typescript/no-floating-promises"', '"typescript/no-for-in-array"'),
  );
  assert.ok(canaryFired(r));
});

test('baseUrl in tsconfig.json: a config error, and the canary shows the project was skipped', async () => {
  const r = await lintWith(
    edit('tsconfig.json', '"strict": true,', '"strict": true, "baseUrl": ".",'),
  );
  assert.ok(canaryFired(r));
  assert.ok(r.findings.some((f) => f.rule === 'tsconfig-error'));
});

test('baseUrl hides a planted bug that is reported without it', async () => {
  const plantBug = (dir: string) =>
    edit('src/orders.ts', 'await mailer.send(', 'mailer.send(')(dir);
  const bug = (r: Awaited<ReturnType<typeof lintWith>>) =>
    r.findings.some((f) => f.file === 'src/orders.ts' && f.rule === 'no-floating-promises');
  assert.ok(bug(await lintWith(plantBug)));
  assert.ok(
    !bug(
      await lintWith((dir) => {
        plantBug(dir);
        edit('tsconfig.json', '"strict": true,', '"strict": true, "baseUrl": ".",')(dir);
      }),
    ),
  );
});
