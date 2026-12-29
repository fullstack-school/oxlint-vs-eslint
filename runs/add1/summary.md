Oxlint is now the repo's linter: `npm run lint` checks everything in `src` and `test`. The existing code passes with no changes needed, and the typecheck and all 12 tests pass too.

- **`package.json` and `package-lock.json`:** I added `oxlint` 1.100.0 as a dev dependency, plus a `lint` script. The README already mentioned `npm run lint`, but the script didn't exist.
- **`.oxlintrc.json`:** this turns on Oxlint's default `correctness` rules (code that is wrong or useless) as errors, for a Node environment. Any warnings also fail the run.

To make sure it really catches problems, I linted a temporary file with an unused variable and a `debugger` statement. It failed as expected, and I've removed the file.

- **No automatic enforcement:** the repo has no CI or pre-commit hook, so lint only runs when someone runs it.
- **Missing `await`s aren't caught:** that check (`no-floating-promises`) could be useful in this async, database-heavy code. It needs Oxlint's type-aware mode and the extra `oxlint-tsgolint` package, so I left it out.

Nothing is committed yet.
