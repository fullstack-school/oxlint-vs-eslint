Oxlint is set up with type-aware rules on: `npm run lint` now works and passes on the whole repo. Typecheck and all 12 tests pass too. I haven't committed anything.

- **Packages:** I added `oxlint` and `oxlint-tsgolint` (which runs the type-aware rules) as dev dependencies.
- **Script:** `"lint": "oxlint"` is in `package.json`. The README already mentioned `npm run lint`, so it needed no change.
- **Config:** `.oxlintrc.json` turns on `typeAware`, so editors that read the config should get the same rules. It uses Oxlint's `correctness` rules as errors, and any warnings also fail the run, including unused disable comments.

**One exception:** `no-floating-promises` flagged all 12 top-level `test(...)` calls. `node:test` handles those promises itself, so I exempted only its `test` function instead of editing every test. I confirmed the rule still works by temporarily adding an un-awaited promise in `src/`, which made lint fail as expected.

**Stricter rules left off:** I tried the `suspicious` category, and its 12 findings were mostly noise:
- Three warn against async Express handlers, but Express 5 forwards their rejected promises automatically.
- The rest are shadowed variable names, type assertions and single-use type parameters.

`tsc` is still your type checker, as I left Oxlint's own `typeCheck` option off. The repo has no CI workflow, so lint only runs when someone runs it.
