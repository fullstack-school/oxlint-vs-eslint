Oxlint (1.100.0) is now this repo's linter, and `npm run lint` passes with no code changes needed. Typecheck and all 12 tests pass too. Nothing is committed.

- **Changes:** I added `oxlint` as a dev dependency and a `lint` script, `oxlint --deny-warnings`. Your README already listed `npm run lint`, but the script didn't exist, so the docs needed no edits.
- **Why `--deny-warnings`:** Oxlint reports its default rules as warnings, which wouldn't fail the command on their own. With the flag, any finding fails the lint. I confirmed this with a temporary file containing an unused variable and a `debugger` statement, then removed it.
- **No config file:** it uses Oxlint's default rules. Add an `.oxlintrc.json` if you want to change them.
- **No CI:** the repo has no CI workflow, so lint only runs when someone runs it.

**Possible next step:** the default setup doesn't catch forgotten `await`s, which matter in this code because of the database transactions. Oxlint can check for them with its type-aware `no-floating-promises` rule, but that needs an extra package, `oxlint-tsgolint`. I left it out to keep this minimal, but can add it if you'd like.
