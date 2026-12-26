# Compass

Compass keeps a repository's goals, principles, facts, decisions and specs in Markdown, next to the code. Coding agents read them before changing behavior, record lasting choices as they come up, and cannot quietly leave them broken. On pull requests, you see which decisions and promises changed before you read the code.

```text
compass.json           turns Compass on and names the record directory
docs/goals.md          what you are working on now and next
docs/principles.md     lasting priorities you approved
docs/facts.md          verified external behavior that limits your choices
docs/decisions/*.md    what you chose, what it costs, and when to reconsider
docs/specs/*.md        what users can rely on
```

Each repository carries its own copy of the tool, at a version it chooses. A fresh clone works without installing anything on the machine except [Node.js](https://nodejs.org) 22.18 or newer.

## Set up a repository

With Nix, in the repository:

```sh
nix run github:codgician/compass/v1 -- init
```

Without Nix:

```sh
git clone --depth 1 --branch v1 https://github.com/codgician/compass /tmp/compass
/tmp/compass/skills/compass/scripts/compass init
```

Add `--root docs/compass` when `docs/` is already taken. Then commit the result:

| Path | Purpose |
|---|---|
| `compass.json`, `docs/` | Your records |
| `.agents/skills/compass/` | The tool: CLI, agent skill and record format |
| `.claude/skills/compass` | A link to it, for Claude Code |
| `.claude/settings.json`, `.codex/hooks.json` | Hooks, added to what is already there |
| `.github/hooks/`, `.omp/extensions/`, `.pi/extensions/` | One Compass file each |
| `.github/workflows/compass.yml` | The CI check, on GitHub |
| `AGENTS.md`, `.gitignore` | A few added lines |

`init` never overwrites your records or other tools' settings, and running it again is safe.

Then ask your agent to set your goal and principles with you. In a project with a history, ask it to **adopt Compass**: it looks for past choices, checks them against the code, and asks you which still hold.

## What agents do

| When | What happens |
|---|---|
| A session starts | The agent learns the current goal, pending inbox items and where the records are |
| You state a lasting constraint | The agent is reminded to record it, or to stage it in the inbox for you |
| The agent is about to finish | If the records are invalid, it is asked once to fix them |

| Agent | Skill | Reminders | Before they work |
|---|---|---|---|
| Claude Code | Yes | Yes | Trust the folder |
| GitHub Copilot CLI | Yes | Yes | Trust the folder |
| Codex | Yes | Yes | Trust the folder, then trust the hooks in `/hooks` |
| omp | Yes | Yes, and it also asks for a review when code changed and no record did | |
| pi | Yes | Yes | Trust the project |
| DeepSeek Harness (dsh) | Yes | No | |

Start Claude Code, omp and pi in the directory that has `compass.json`. From a subdirectory they load the skill but not the reminders.

Other agents can follow the instructions in `AGENTS.md`. Where there are no reminders, rely on the CI check.

## CI

The workflow runs the repository's own copy, so CI and agents always apply the same rules. It fails when the records are invalid. On pull requests it also adds the changed records, and the decisions they affect, to the job summary.

## Update

```sh
.agents/skills/compass/scripts/compass update
```

This installs the latest release with the same major version. Review and commit the change like any other. To go back, revert the commit.

Records that pass the check keep passing in every release with the same major version.

## Remove

Delete `.agents/skills/compass`, `.claude/skills/compass`, the three files named `compass.*` in `.github/hooks`, `.omp/extensions` and `.pi/extensions`, the workflow, and the Compass entries in `.claude/settings.json` and `.codex/hooks.json`. Your records stay readable as Markdown.

## Reference

- `.agents/skills/compass/scripts/compass help` lists every command.
- [Record format](skills/compass/format.md)
- [Adopting an existing project](skills/compass/adopt.md)
- [Compass's own records](docs/)
