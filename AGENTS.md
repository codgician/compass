# Agent instructions

Compass is a dependency-free Node.js CLI and agent skill that repositories carry a copy of. Everything they get is in `skills/compass/`.

## Commands

```sh
npm ci             # only TypeScript and Node.js types, for checking
npm run check      # typecheck
npm test           # all tests
node --test --test-name-pattern "<name>" "test/*.test.mts"
nix flake check    # builds the package and runs the tests in a sandbox
```

## Layout

- `skills/compass/SKILL.md`, `format.md`, `adopt.md`: the skill, the only description of the record format, and the guide for existing projects.
- `skills/compass/src/`: the CLI. `records.mts` parses and validates, `review.mts` reports, `write.mts` and `inbox.mts` change records, `init.mts` and `install.mts` set up and update a repository, `hook.mts` decides what agents are told.
- `skills/compass/extensions/`: adapters for omp and pi. The other agents run `scripts/compass hook`.
- `.agents/skills/compass`: a link to `skills/compass`, so this repository uses the version it contains. The other agent files come from `compass init`; run it again after changing `install.mts`.

## Rules

- Node.js runs the TypeScript source directly. Use only erasable syntax and include the `.mts` or `.ts` extension in imports.
- Do not add runtime dependencies.
- Do not put files that repositories need under names that `.gitignore` files often list, such as `bin/`, `lib/` or `dist/`.
- Put new agent messages in `hook.mts`, not in an adapter. Test a changed hook or adapter in a real session of that agent.
- To release, set `version` in `skills/compass/package.json`, then push the matching tag, such as `v1.2.0`.

## Compass

This repository records its goals, principles, facts, decisions and specs in `docs/` with Compass itself.

- Before changing behavior, use the `compass` skill and read `docs/goals.md`, `docs/principles.md`, and the decisions and specs you touch.
- When the owner states a lasting constraint, record it there instead of adding it to this file.
- Before handing off, run `.agents/skills/compass/scripts/compass check`.
