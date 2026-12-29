// count.mjs <eslint.json> <oxlint-as-is.json> <oxlint-without-baseurl.json>: floating promises by linter.
import { readFileSync } from 'node:fs';

const [es, asIs, fixed] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')));
const root = process.cwd();
const rel = (p) => p.replace(`${root}/`, '');
const eslint = new Set(
  es.flatMap((f) =>
    f.messages
      .filter((m) => m.ruleId === '@typescript-eslint/no-floating-promises')
      .map((m) => `${rel(f.filePath)}:${m.line}:${m.column}`),
  ),
);
const fatal = es.flatMap((f) => f.messages.filter((m) => m.fatal)).length;
const oxlint = (out) => {
  const hits = out.diagnostics.filter((d) => d.code.includes('no-floating-promises'));
  return {
    all: out.diagnostics.length,
    set: new Set(hits.map((d) => `${rel(d.filename)}:${d.labels[0].span.line}:${d.labels[0].span.column}`)),
  };
};
const missing = (a, b) => [...a].filter((x) => !b.has(x)).length;
const row = (name, ...cells) => console.log(name.padEnd(24) + cells.map((c) => String(c).padStart(8)).join(''));
// found: floating promises. missed and extra: compared with ESLint, by file, line and column.
row('', 'found', 'missed', 'extra', 'errors');
row('ESLint', eslint.size, '-', '-', fatal);
for (const [name, out] of [['Oxlint', asIs], ['Oxlint, baseUrl deleted', fixed]]) {
  const o = oxlint(out);
  row(name, o.set.size, missing(eslint, o.set), missing(o.set, eslint), o.all - o.set.size);
}
