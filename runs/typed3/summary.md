Oxlint is now this repo's linter, with type-aware rules on. `npm run lint` passes with no source changes, and typecheck and all 12 tests still pass. Nothing is committed yet.

**What changed**
- **`package.json` and lockfile:** I added `oxlint`, `oxlint-tsgolint` (which runs the type-aware rules) and a `lint` script. The README already mentioned `npm run lint`, so it needed no edit.
- **`.oxlintrc.json`:** Type-aware linting is set here, so `npx oxlint` uses it too without extra flags.

**Which rules are on**
- **`correctness`:** Every rule in this category is an error.
- **Extra type-aware rules:** These cover misused promises, unsafe use of `any`, non-exhaustive switches, throwing non-errors, `return` without `await` inside `try`, and deprecated APIs.
- **Unused disable comments:** These are errors too.

I ran the linter on a temporary file of deliberate mistakes, and it caught an unawaited promise, unsafe `any` use, a missing switch case and others. I've since deleted that file.

**Two choices to know about**
- **`test()` from `node:test` doesn't need `await`:** The unawaited-promise rule would otherwise flag every test, although the test runner already tracks those promises.
- **The `suspicious` category is off:** Almost everything extra it flagged was valid code or a matter of style. For example, it objects to async Express handlers, but Express 5 handles their rejected promises.

There's no CI config in the repo, so lint only runs when someone runs it.
