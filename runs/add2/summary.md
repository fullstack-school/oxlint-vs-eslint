Oxlint is now this repo's linter: `npm run lint` runs it, and your existing code passes with no changes. Type-checking and all 12 tests pass too. Nothing is committed yet.

- **Dependency:** `oxlint` 1.100.0 is a dev dependency, in `package.json` and the lockfile.
- **Script:** `"lint": "oxlint"`. The README already listed `npm run lint` as a check, but the script didn't exist, so the README needed no edits.
- **Config:** `.oxlintrc.json` keeps Oxlint's default "correctness" rules, which look for likely bugs rather than style. I set them to errors because they only warn by default, and warnings wouldn't fail the command.

To confirm it works, I linted a temporary file with an unused variable and a `debugger` statement. Both were reported and the command failed as it should; I've since removed the file.

**Not included:** Oxlint can also catch forgotten `await`s (`no-floating-promises`), which could be useful with this much async database code. That needs its type-aware mode and an extra package, `oxlint-tsgolint`, so I left it out; I can add it if you want it.

There's also no CI workflow in the repo, so linting only happens when someone runs it.
