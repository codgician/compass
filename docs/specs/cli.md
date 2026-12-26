# CLI

## project-discovery

Commands use the nearest `compass.json` in the current directory or a parent, without leaving the current Git repository. Without one they exit with status 1 and suggest `compass init`; a check never passes because nothing was found. A `compass.json` with a newer format version, an unknown key or a `root` outside the repository is an error.

## init-safety

`compass init` never overwrites records or other tools' settings. It adds its lines to an existing `.gitignore` and `AGENTS.md`, and its hooks to an existing `.claude/settings.json` and `.codex/hooks.json`. If a path it needs belongs to something else, or the record directory already holds files that fail the check, it says so and writes nothing. It lists files that Git would ignore. The result passes `compass check`, and running the same version again changes nothing.

## repository-copy

`compass init` installs the version that runs it, replacing all of `.agents/skills/compass/`. `compass update` does the same with the latest release of the same major version, fetched with Git from GitHub, and leaves the change uncommitted. If the download fails, the repository is unchanged. Hooks, agents and CI run only the repository's copy.

## staged-records

An inbox item leaves the inbox only when it is rejected or its content is safe elsewhere. Accepting a decision writes its file. Accepting a principle, fact or spec requires that record to exist. Accepting a goal prints everything the item held.
