Oxlint is now the repo's linter, with type-aware rules on. `npm run lint` passes on the existing code without any source changes, and the typecheck and all 12 tests pass too. I also ran it on a temporary file with three deliberate type-related mistakes, and it caught all of them. Nothing is committed.

**What changed**
- **`package.json` and lockfile:** I added `oxlint`, `oxlint-tsgolint` (which the type-aware rules need) and a `lint` script. The README already mentioned `npm run lint`, so it needed no edit.
- **`.oxlintrc.json`:** Type-aware linting is set here, so running `npx oxlint` directly uses it too.

**How it's configured**
- **Rules:** Oxlint's `correctness` rules are on, including those for its Node, import and promise plugins.
- **Extra type-aware rules:** I turned on some that `correctness` leaves out: misused promises, unsafe use of `any`, throwing non-errors, unnecessary type assertions and non-exhaustive switches.
- **Failures:** Any finding fails the command, including warnings and unused `oxlint-disable` comments.
- **One exception:** `no-floating-promises` ignores `test()` from `node:test`. Those calls don't need awaiting, and they caused all 12 findings with the default rules. Other un-awaited promises are still reported, including in tests.

The repo has no CI config, so linting only happens when someone runs it. `npm run typecheck` is still a separate check.
