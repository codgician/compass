# Compass

Compass gives every coding agent the same understanding of what you want. It keeps your goals, your priorities, what you ruled out and what others rely on in Markdown, next to the code. Agents read that before they change behavior, add to it when you make a lasting choice, and tell you when they changed something you had decided.

```text
compass.json           turns Compass on and names the record directory
docs/goals.md          what you are working on now and next
docs/principles.md     lasting priorities you approved
docs/facts/*.md        verified external behavior that several choices rest on
docs/decisions/*.md    what you chose or ruled out, what it costs, and when to reconsider
docs/specs/*.md        what users can rely on
```

Each repository carries its own small copy of the tool. A fresh clone works without installing anything on the machine except [Node.js](https://nodejs.org) 22.18 or newer.

> Compass has no release yet. It is being tried in a few repositories, and anything may change.

## Set up a repository

With Nix, in the repository:

```sh
nix run github:codgician/compass
```

Without Nix:

```sh
git clone --depth 1 https://github.com/codgician/compass /tmp/compass
node /tmp/compass/install.mts
```

Add `--root docs/compass` when `docs/` is already taken (with Nix, after `--`). Then commit the result:

| Path | Purpose |
|---|---|
| `compass.json`, `docs/` | Your records |
| `.agents/skills/compass/` | The tool: agent skill, record format and CLI |
| `.claude/skills/compass` | A link to it, for Claude Code |
| `.claude/settings.json`, `.codex/hooks.json` | A hook, added to what is already there |
| `.github/hooks/`, `.omp/extensions/`, `.pi/extensions/` | One Compass file each |
| `.github/workflows/compass.yml` | The CI check, on GitHub |
| `AGENTS.md`, `.gitignore` | A few added lines |

Your records and other tools' settings are never overwritten, and running it again is safe.

If a formatter rewrites Markdown, exclude the record directory and `.agents/skills/compass/`. Some, such as mdformat without plugins, destroy the front matter of decisions.

Then ask your agent to set your goal and principles with you. In a project with a history, ask it to **adopt Compass**: it looks for past choices, checks them against the code, and asks you which still hold.

## Records and code

What someone has to know about one place in the code stays there: as a test if it can be one, otherwise as a comment. Records hold what no single place can show. Where code follows a record, its comment can name it with `@compass <slug>`, and the check fails if that record is gone.

## What agents do

When a session starts, and again after its context was compacted, the agent learns the current goal, open questions for you, and to leave lasting choices that you state or approve where the next session will see them. Compass never stops an agent: if one leaves a mistake in the records, the check in CI fails.

| Agent | Skill | Reminders | Before they work |
|---|---|---|---|
| Claude Code | Yes | Yes | Trust the folder |
| GitHub Copilot CLI | Yes | Yes, but not again after compaction | Trust the folder |
| Codex | Yes | Yes | Trust the folder, then trust the hooks in `/hooks` |
| omp | Yes | Yes | |
| pi | Yes | Yes | Trust the project |
| DeepSeek Harness (dsh) | Yes | No | |

Start Claude Code, omp and pi in the directory that has `compass.json`. From a subdirectory they load the skill but not the reminders.

Other agents can follow the instructions in `AGENTS.md`. Where there are no reminders, rely on the CI check.

## CI

The workflow runs the repository's own copy, so CI and agents always apply the same rules. It fails when the records are invalid. On pull requests and pushes to the default branch it also adds what changed in the records to the job summary: the sentences that were edited, what a removed record said that no other record says, and the decisions that rely on something edited.

Compass shows you changes; it does not ask for approval. If agents should ask you before some of them, such as before weakening a spec, say so in `AGENTS.md`. To enforce it, protect the branch and list the record directory in `CODEOWNERS`.

## Update

```sh
.agents/skills/compass/scripts/compass update
```

This installs the latest commit of this repository. Review and commit the change like any other. To go back, revert the commit.

## Remove

Delete `.agents/skills/compass`, `.claude/skills/compass`, the three files named `compass.*` in `.github/hooks`, `.omp/extensions` and `.pi/extensions`, the workflow, and the Compass entries in `.claude/settings.json` and `.codex/hooks.json`. Your records stay readable as Markdown.

## Reference

- [Record format](skills/compass/format.md)
- [Adopting an existing project](skills/compass/adopt.md)
- [Compass's own records](docs/)
