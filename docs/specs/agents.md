# Agent integrations

## session-guidance

In a repository that carries Compass, Claude Code, GitHub Copilot CLI, Codex, omp and pi receive the current goal, up to five open inbox lines, the instruction to leave lasting choices where the next session will see them, and the CLI path when a session starts. All but Copilot CLI receive it again after the context is compacted. An update of the copy applies to sessions that are already running. Claude Code, omp and pi need the session to start in the directory that has `compass.json`. dsh gets the skill but no guidance. Nothing in Compass stops an agent or keeps it from finishing.

## node-requirement

The installer, CLI and hooks need Node.js 22.18 or newer on `PATH`. A hook that cannot find it fails with a message instead of passing silently. omp and pi run the hooks in their own runtime and need no Node.js for them. `nix run` brings its own Node.js, but the copy it installs does not.

## local-notes

`.compass/inbox.md` and `.compass/feedback.md` stay in the clone where they were written. Compass never sends them anywhere or adds them to Git.
