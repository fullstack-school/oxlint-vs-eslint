# oxlint-vs-eslint

[![ci](https://github.com/fullstack-school/oxlint-vs-eslint/actions/workflows/ci.yml/badge.svg)](https://github.com/fullstack-school/oxlint-vs-eslint/actions/workflows/ci.yml) [![Node 24.7+](https://img.shields.io/badge/node-24.7%2B-2f6f4f)](https://nodejs.org) [![Article](https://img.shields.io/badge/article-fullstack.school-2f6f4f)](https://fullstack.school/oxlint-vs-eslint/) [![Open in Codespaces](https://img.shields.io/badge/open_in-Codespaces-24292f?logo=github&logoColor=white)](https://codespaces.new/fullstack-school/oxlint-vs-eslint)

One API that Claude Code wrote and eight planted bugs, linted by ESLint and by Oxlint with its type-aware rules on and off.

<!-- run compare -->
```console
$ npm run -s score
                   ESLint           Oxlint, migrated  Oxlint, migrated --type-aware  Oxlint, no config
no bug             -, exit 0        -, exit 0         -, exit 0                      -, exit 0
floating-email     reports, exit 1  -, exit 0         reports, exit 1                -, exit 0
foreach-async      reports, exit 1  -, exit 0         reports, exit 1                -, exit 0
promise-condition  reports, exit 1  -, exit 0         reports, exit 1                -, exit 0
object-in-message  reports, exit 1  -, exit 0         reports, exit 1                -, exit 0
throw-object       reports, exit 1  -, exit 0         reports, exit 1                -, exit 0
untyped-json       reports, exit 1  -, exit 0         reports, exit 1                -, exit 0
unused-result      reports, exit 1  reports, exit 1   reports, exit 1                reports, exit 0
impossible-range   -, exit 0        -, exit 0         -, exit 0                      reports, exit 0
```

## What it shows

- With type-aware rules on, Oxlint reports the same seven bugs as ESLint, on the same lines. With them off it reports one, and the other six runs exit 0.
- On [Excalidraw](https://github.com/excalidraw/excalidraw), ESLint finds 111 floating promises and Oxlint 54. The difference is one line, `baseUrl` in `tsconfig.json`: delete it and Oxlint finds the same 111.
- Claude Code turned type-aware rules on in three of three runs when asked to move from ESLint, and in none of three when asked to add Oxlint. Asked for "type-aware rules on", its three setups caught 4, 8 and 8 of the bugs.

The full story is in the article: [Oxlint vs ESLint: the same bugs, until Oxlint goes quiet](https://fullstack.school/oxlint-vs-eslint/).

## Run it

```bash
git clone https://github.com/fullstack-school/oxlint-vs-eslint.git && cd oxlint-vs-eslint
npm install
npm test
```

`npm run excalidraw` repeats the Excalidraw comparison. ESLint needs about 8 GB of free memory for it.

## Use it in your project

Copy the canary into each project that has its own `tsconfig.json`:

<!-- include: src/lint-canary.ts#canary -->
```ts
// Never called. The comment below hides a real floating promise. If Oxlint calls the comment
// unused, the type-aware rules didn't run on this project, and lint fails.
export function lintCanary(): void {
  // oxlint-disable-next-line typescript/no-floating-promises
  Promise.resolve();
}
```

Then set both options in `.oxlintrc.json`, with `typescript/no-floating-promises` as an error:

```json
"options": {
  "typeAware": true,
  "reportUnusedDisableDirectives": "error"
}
```

Lint now fails with "Unused oxlint-disable directive" when the rule stops running on that project.

## How it works

| File | What it does |
|---|---|
| `api/` | The orders API and its ESLint config, as Claude Code left them |
| `src/bugs.ts` | The eight edits, what each breaks, and the rule that should report it |
| `src/setups.ts` | The four lint setups, each run on a copy of the API |
| `configs/` | What `@oxlint/migrate` wrote, with and without `--type-aware` |
| `runs/` | The lint setup and final message of nine Claude Code runs; `npm run agents` scores them |
| `excalidraw/` | The comparison on Excalidraw at commit `02fbf77` |
| `.github/workflows/measure.yml` | The same numbers and the lint times, on a GitHub runner |

## What the tests prove

- Every planted bug passes `tsc`.
- Each setup is quiet on the clean API and reports the number of bugs in the table above.
- ESLint and type-aware Oxlint report the same files, lines and rules for all eight bugs.
- The canary is quiet while type-aware rules run, and fails the lint when `typeAware` is off, when the rule is gone, or when `baseUrl` is set.
- With `baseUrl` set, a planted floating promise goes unreported.

## Limits

- Eight bugs and two codebases. Your rules may include some Oxlint doesn't have: run `npx @oxlint/migrate --type-aware --details` to list them.
- The Excalidraw comparison covers one rule, `no-floating-promises`.
- `api/` is example code with no authentication.

MIT licence. Questions and corrections: [open an issue](https://github.com/fullstack-school/oxlint-vs-eslint/issues).
