---
name: compass
description: Read and maintain a repository's goals, principles, facts, decisions and specs with the Compass CLI. Use in any repository with a compass.json before changing behavior, replacing a decision, finishing a goal or recording a lasting constraint from chat, and whenever the user asks to set up or update Compass or to recover why an existing project is built the way it is.
---

# Compass

Compass keeps the reasons and promises behind a codebase in Markdown, reviewed with the code. `compass.json` at the repository root marks a repository that uses it and names the record directory (`root`, usually `docs`). Paths below use `docs/`; replace it with that repository's `root`.

`compass` below stands for `scripts/compass` in this skill's directory, normally `.agents/skills/compass/scripts/compass` from the repository root. It needs Node.js 22.18 or newer.

This directory is the repository's own copy of the tool. Do not edit it: `compass update` replaces it.

## Set up a repository

Run `compass init` from the version you want to install, or `compass init --root docs/compass` when `docs/` already belongs to something else. It never overwrites records or other tools' settings. Show the owner what it created, then ask for their current goal and one to three principles; do not invent either.

If the project already has a history worth keeping, continue with [adopt.md](adopt.md).

## Update

`compass update` installs the latest compatible release into the repository. Leave the result for the owner to review and commit as its own change.

## Before changing behavior

1. Run `compass context` to list the active goal and every record.
2. Read `docs/goals.md`, `docs/principles.md`, and the decisions and specs that cover your change.
3. Treat each decision as a conditional choice. Check that its premises and **Reopen if.** conditions still hold. If one has broken, propose replacing the decision and everything built on it instead of working around it.

## What to record

| Record | Write or update it when | Leave out |
|---|---|---|
| Fact, `docs/facts.md` | Verified external behavior materially limits a choice or contract | Guesses, internal details, repeated observations |
| Decision, `docs/decisions/<slug>.md` | A lasting choice has a real cost, relies on a new external condition, moves a boundary, or replaces an earlier choice | Routine fixes, refactors, work logs |
| Spec, `docs/specs/<area>.md` | What a user or consumer can rely on changes, including failure and compatibility behavior | Fixes that restore an existing promise, private changes |
| Principle, `docs/principles.md` | The owner approves a lasting priority | Anything the owner has not approved |

Most changes need no record. Read [format.md](format.md) before writing one.

- Keep only active records. Replace a decision with `compass supersede`, which removes the old file. Remove facts that no decision or spec cites.
- Never reuse the ID of a retired record.
- Update specs and facts in place when they still describe the same thing.

## Constraints stated in chat

When the owner states a lasting constraint, non-goal or preference, ask:

1. Would a new session next week choose wrongly without it?
2. Does it limit future work?
3. Which record is the right level for it?

If the first two are yes, update that record. If you are unsure or in the middle of a task, stage it with `compass inbox add` and raise it before you finish. Do not put project decisions in `AGENTS.md`.

## Commands

```sh
compass context [--json]
compass history <slug>
compass check
compass diff [--base <rev>]

compass add decision <slug> --principles <p1,p2> [--facts <f1>] [--specs <s1>] [--depends <d1>] <<'EOF'
**Choice.** ...

**Cost & rejected.** ...

**Reopen if.** ...
EOF
compass supersede <old-slug> <new-slug> [same options] <<'EOF'
...
EOF
compass advance

compass inbox add <<'EOF'
{"kind":"decision","slug":"<slug>","summary":"<one line>","principles":["<p1>"],"quote":"<the owner's words>"}
EOF
compass inbox list
compass inbox resolve <kind:slug> --accept
compass inbox resolve <kind:slug> --reject
```

- `supersede` keeps the old decision's references unless you override them, and lists the decisions that still depend on it. Update those.
- `advance` needs every criterion of the Active goal checked. It marks that goal Done and the first Next goal Active.
- `inbox resolve --accept` writes a staged decision for you. For a principle, fact or spec, write the record first and then accept it.

## Before you finish

If you touched any record, run `compass check` and read `compass diff`. A passing check means the structure is valid, not that the owner agrees: point out new or changed decisions and principles in your summary.
