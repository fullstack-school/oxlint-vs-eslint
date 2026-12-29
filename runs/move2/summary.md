`npm run lint` now runs Oxlint, but **the old `eslint.config.js` is still there**. Deleting it needed an approval I didn't get. Nothing uses it any more, so to finish the move, run:

```sh
git rm eslint.config.js
```

Lint and typecheck pass, and so do all 12 tests. No source files needed changing, and nothing is committed yet.

**What changed**
- **`.oxlintrc.json`:** this new file has the same rules you had in ESLint, including the type-aware ones and the `node:test` exemption for floating promises.
- **`package.json` and lockfile:** `eslint` and `typescript-eslint` are replaced by `oxlint` and `oxlint-tsgolint`, which the type-aware rules need. That's a net 88 fewer installed packages.

**Same checks as before:** before uninstalling ESLint, I ran both linters on temporary files that broke every active rule. They flagged the same lines for the same rules.

I made two additions to the config the migration tool generated:
- **Unused variables:** Oxlint ignores names starting with `_` by default, but your ESLint setup reported them. I kept them reported.
- **Unused disable comments:** these still fail lint, as before.

I also left Oxlint's own default rules off, so this is purely a tool swap. If you want them later, change `"correctness": "off"` in `.oxlintrc.json`.

If you use the ESLint editor extension, switch to the Oxc one to keep seeing lint errors as you type.
