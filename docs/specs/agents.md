# Agent integrations

## session-guidance

In a repository set up with `compass init`, Claude Code, GitHub Copilot CLI, Codex, omp and pi receive the current goal, pending inbox items and the CLI path when a session starts, and a reminder when a message may set a lasting constraint. Each message arrives once. Claude Code, omp and pi need the session to start in the directory that has `compass.json`. dsh gets the skill but no reminders.

## finish-check

When the records are invalid, an agent that gets reminders is asked once per turn to fix them before it finishes. It can always finish on the second attempt, so a problem it cannot fix never traps it.

## node-requirement

The CLI and hooks need Node.js 22.18 or newer on `PATH`. A hook that cannot find it fails with a message instead of passing silently. `nix run` brings its own Node.js, but the copy it installs does not.
