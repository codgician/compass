# Agent integrations

## session-guidance

In a repository that carries Compass, Claude Code, GitHub Copilot CLI, Codex, omp and pi receive the current goal, up to five open inbox lines, the instruction to record lasting choices, and the CLI path when a session starts. All but Copilot CLI receive it again after the context is compacted. Claude Code, omp and pi need the session to start in the directory that has `compass.json`. dsh gets the skill but no guidance.

## finish-check

When the records are invalid, an agent that gets guidance is asked once per turn to fix them before it finishes. It can always finish on the second attempt, so a problem it cannot fix never traps it. An update of the copy applies to sessions that are already running.

## node-requirement

The installer, CLI and hooks need Node.js 22.18 or newer on `PATH`. A hook that cannot find it fails with a message instead of passing silently. omp and pi run the hooks in their own runtime and need no Node.js for them. `nix run` brings its own Node.js, but the copy it installs does not.

## local-notes

`.compass/inbox.md` and `.compass/feedback.md` stay in the clone where they were written. Compass never sends them anywhere or adds them to Git.
