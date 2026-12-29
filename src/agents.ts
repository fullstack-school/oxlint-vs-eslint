// npm run agents: the lint setup each Claude Code run left behind, against the planted bugs.
import { cpSync, existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { bugs } from './bugs.ts';
import { oxlint, pool, withCopy } from './setups.ts';

const root = join(import.meta.dirname, '..', 'runs');

export async function scoreRun(id: string) {
  const config = join(root, id, '.oxlintrc.json');
  const [, ...args] = readFileSync(join(root, id, 'lint.txt'), 'utf8')
    .trim()
    .split(' ');
  const caught: string[] = [];
  let exits = 0;
  for (const bug of bugs) {
    const r = await withCopy(bug, (dir) => {
      rmSync(join(dir, 'eslint.config.js')); // no run lints it: it was gone or never there
      if (existsSync(config)) cpSync(config, join(dir, '.oxlintrc.json'));
      return oxlint(dir, args);
    });
    if (r.findings.some((f) => f.rule === bug.rule)) caught.push(bug.id);
    if (r.exit !== 0) exits += 1;
  }
  return { id, caught, exits };
}

if (import.meta.main) {
  const ids = readdirSync(root)
    .filter((id) => !id.includes('.'))
    .sort();
  for (const { id, caught, exits } of await pool(ids, 4, scoreRun)) {
    console.log(
      `${id.padEnd(8)} caught ${caught.length} of ${bugs.length}, failed the lint step on ${exits}: ${caught.join(', ')}`,
    );
  }
}
