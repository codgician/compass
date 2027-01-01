# Agent instructions

Compass is an agent skill with a small, dependency-free Node.js CLI. Repositories carry a copy of `skills/compass/`.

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
- `skills/compass/src/`: the CLI. `records.mts` parses and validates, `review.mts` reports, `hook.mts` decides what agents are told.
- `skills/compass/extensions/`: adapters for omp and pi, which load `hook.mts` from disk on every event. The other agents run `scripts/compass hook`.
- `install.mts`: copies the tool into a repository and connects the agents. It is not copied itself.
- `.agents/skills/compass`: a link to `skills/compass`, so this repository uses the version it contains. The other agent files come from `node install.mts`; run it again after changing them there.

## Rules

- Everything in `skills/compass/` is copied into every repository, so keep it small. Add a command only for what agents cannot do reliably by editing files.
- Node.js runs the TypeScript source directly. Use only erasable syntax and include the `.mts` or `.ts` extension in imports.
- Do not add runtime dependencies.
- Do not put files that repositories need under names that `.gitignore` files often list, such as `bin/`, `lib/` or `dist/`.
- Put new agent messages in `hook.mts`, not in an adapter. Test a changed hook or adapter in a real session of that agent.
- Before changing what agents are told, look for evidence: `.compass/feedback.md` in the repositories that use Compass, their Git history, and past sessions on this machine. Repositories may be private; do not copy their content into this one.

## Compass

This repository records its goals, principles, facts, decisions and specs in `docs/` with Compass itself.

- Before changing behavior, use the `compass` skill and read `docs/goals.md`, `docs/principles.md`, and the decisions and specs you touch.
- What someone has to know when they change certain code is a comment there, in words. Records hold what nobody would see there: goals and priorities, demands and conventions for other code, what was ruled out, and promises to others. Do not repeat records in this file or in other Markdown.
- Before handing off, run `.agents/skills/compass/scripts/compass check`.
