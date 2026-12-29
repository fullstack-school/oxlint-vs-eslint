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
const oxlint = (out) => {
  const hits = out.diagnostics.filter((d) => d.code.includes('no-floating-promises'));
  return {
    all: out.diagnostics.length,
    set: new Set(hits.map((d) => `${rel(d.filename)}:${d.labels[0].span.line}:${d.labels[0].span.column}`)),
  };
};
const missing = (a, b) => [...a].filter((x) => !b.has(x)).length;
console.log(`ESLint                       ${eslint.size} floating promises`);
for (const [name, out] of [['Oxlint, tsconfig as it is', asIs], ['Oxlint, baseUrl deleted', fixed]]) {
  const o = oxlint(out);
  console.log(
    `${name.padEnd(29)}${o.set.size} floating promises, ${o.all - o.set.size} other error; ` +
      `misses ${missing(eslint, o.set)} of ESLint's, adds ${missing(o.set, eslint)}`,
  );
}
