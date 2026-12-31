# Installer and CLI

## project-discovery

Commands use the nearest `compass.json` in the current directory or a parent, without leaving the current Git repository. Without one they exit with status 1; a check never passes because nothing was found. A `compass.json` with a newer format version, an unknown key or a `root` outside the repository is an error.

## install-safety

Installing never overwrites records or other tools' settings. It adds its lines to an existing `.gitignore` and `AGENTS.md`, and its hook to an existing `.claude/settings.json` and `.codex/hooks.json`. If a path it needs belongs to something else, or the record directory already holds files that fail the check, it says so and writes nothing. It lists files that Git would ignore. The result passes `compass check`, and installing the same version again changes nothing.

## repository-copy

Installing replaces all of `.agents/skills/compass/`. `compass update` does the same with the latest commit of Compass, fetched with Git from GitHub, and leaves the change uncommitted. If the download fails, the repository is unchanged. Hooks, agents and CI run only the repository's copy, and `compass --version` names the commit it came from.

## record-listing

`compass context` lists the active goal and the first sentence of every record. Mistakes in the records do not stop it; it lists them at the end.

## record-review

`compass diff` shows what changed in the goals and records since a commit. For an edited record it shows the sentences that were removed and added; wrapping a paragraph differently is not a change. For a removed record it shows the sentences that no current record contains. It also names unchanged decisions that rely on something edited. Mistakes in the records, now or at that commit, do not stop it, but it lists them. The installed workflow adds the result to the job summary of pull requests and of pushes to the default branch, except when a push creates the branch or rewrites its history.

## before-first-release

There is no release yet, so nothing is promised to stay compatible between commits. A repository changes version only when someone runs `compass update` or the installer.

## code-marks

`compass check` fails when a mark, `@compass` followed by an ID, names a record that does not exist. If a decision replaced that record, the error names it. The check searches the text files that Git tracks or would add, except the record directory and the copy of the tool. A marked fact counts as cited.
