The repo now lints with Oxlint, and `npm run lint` enforces the same 47 rules as before. Lint, typecheck and all 12 tests pass. Nothing is committed yet.

**What changed**
- **Config:** `.oxlintrc.json` replaces `eslint.config.js`. It lists the rules explicitly, because Oxlint's own default set is different. Your `node:test` exception for floating promises carried over.
- **Script:** `npm run lint` now runs `oxlint`. Warnings still fail the run, but that's now set in the config file.
- **Packages:** I removed `eslint` and `typescript-eslint`, and added `oxlint` and `oxlint-tsgolint`. The second one is needed for the rules that use type information.

**How I checked it:** I ran both linters on a temporary file full of deliberate violations, and they reported the same 68 problems. One rule wasn't triggered by that file, so I adjusted it and confirmed Oxlint catches that one too. The file is deleted.

**Worth knowing**
- **Unused `_` names:** Oxlint normally ignores unused names starting with `_`. I turned that off to match how ESLint behaved here.
- **JavaScript files:** the old rules only covered `.ts` files, while these would also apply to any `.js` files you add. There are none today.
- **Type information:** `oxlint-tsgolint` uses its own TypeScript 7-based checker, while `npm run typecheck` still uses your TypeScript 6. The two could occasionally disagree about a type.

If your editor uses the ESLint extension, switch to the Oxc one to keep seeing lint errors inline.
