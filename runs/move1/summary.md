The repo now lints with Oxlint, and ESLint is fully removed. `npm run lint`, `npm run typecheck` and all 12 tests pass. Nothing is committed yet.

**What changed**
- **`.oxlintrc.json`** replaces `eslint.config.js`. It turns on the same 47 rules you had before, including the type-aware ones. Your `node:test` exception for `no-floating-promises` and its comment carried over.
- **`package.json`** now has `oxlint` and `oxlint-tsgolint` (needed for the type-aware rules) in place of `eslint` and `typescript-eslint`. The script is `oxlint --max-warnings 0`, so `npm run lint` works as before, and the README needed no edits.

**Same coverage:** before removing ESLint, I ran both linters on a temporary file that broke every rule. All 47 rules fired in both, on the same lines. Unused disable comments are still reported, and the lint script still fails when there are violations.

**Things to know**
- **JavaScript files:** the old config only applied rules to `.ts` files, while the new one covers any JavaScript you add too. There is none in the repo right now.
- **Type-aware engine:** `oxlint-tsgolint` does its own type analysis rather than using your installed TypeScript 6, so its results could occasionally differ from `tsc`. I saw no differences here.
- **Editors:** anyone using an ESLint editor extension will need the Oxc one instead.
