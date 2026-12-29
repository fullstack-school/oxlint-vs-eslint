// npm run time: each linter on the API, 11 runs each, taking turns. Prints the median and the range.
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { run, withCopy } from './setups.ts';

const root = join(import.meta.dirname, '..');
const bin = (name: string) => join(root, 'node_modules/.bin', name);
const RUNS = 11;

await withCopy(null, async (dir) => {
  cpSync(join(root, 'configs/migrated.json'), join(dir, 'off.json'));
  cpSync(join(root, 'configs/migrated-type-aware.json'), join(dir, 'on.json'));
  const commands = [
    { name: 'ESLint, 47 rules', cmd: bin('eslint'), args: ['.', '--max-warnings', '0'] },
    { name: 'Oxlint, 47 rules', cmd: bin('oxlint'), args: ['-c', 'on.json'] },
    { name: 'Oxlint, 24 rules', cmd: bin('oxlint'), args: ['-c', 'off.json'] },
    { name: 'tsc', cmd: bin('tsc'), args: [] },
  ];
  const times = commands.map(() => [] as number[]);
  for (let i = 0; i < RUNS; i++) {
    for (const [c, { name, cmd, args }] of commands.entries()) {
      const start = performance.now();
      const { status } = await run(cmd, args, dir);
      if (status !== 0) throw new Error(`${name} exited ${status}`);
      times[c]?.push(performance.now() - start);
    }
  }
  commands.forEach(({ name }, c) => {
    const t = (times[c] ?? []).sort((a, b) => a - b).map(Math.round);
    console.log(`${name.padEnd(18)}${t[(RUNS - 1) / 2]} ms (${t[0]} to ${t.at(-1)})`);
  });
});
