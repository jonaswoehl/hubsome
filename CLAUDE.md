# hubsome

TypeScript (Node, ESM). The source is in `app/src`, the build in `app/dist`, the documentation in `docs`.

## Commands

- `npm run build`: build server, client and assets (the tests run on `app/dist`)
- `npm test`: unit tests, after a build
- `npm run docs`: regenerate the references in `docs` (`types.md`, `hooks.md`, `data/*.json` …) after a change to the types, hooks or utility functions

## Code style

- Comments of functions as multi-line JSDoc, never `/** text */` on one line above a function:
  ```ts
  /**
   * what it does and why
   */
  ```
  A single-line `/** … */` above types, constants and fields is fine.
- Comments start in lower case and use ` - ` as a dash.
- No `var`: `const`, or `let` where it is reassigned.
- Helper functions as `function name() {}` declarations, not `const name = () => …`.
- Nothing set is `null`, not an empty array or an empty string (e.g. `notify: null` instead of `notify: []`). Readers handle `null` with `?.` or `?? []`.
- Logic that is used in three or more places goes into a shared module (e.g. `app/src/scripts/shared/*`). In one or two places it stays inline, even if it is duplicated. Look in `scripts/shared` before writing a new helper.
- Values the database schema already defines (column lengths, lists of columns) come from the table's `setup.ts`, not repeated.

## Commits

Conventional commits without a scope, in lower case: `feat: …`, `fix: …`, `refactor: …`, `docs: …`, `test: …`, not `feat(backup): …`.
