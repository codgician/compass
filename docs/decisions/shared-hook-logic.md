---
date: 2026-12-29
principles: [owner-judgment]
facts: [codex-hook-output, codex-hook-trust, copilot-hook-output, copilot-claude-settings]
specs: [session-guidance, finish-check, node-requirement, local-notes]
depends: [opt-in-file]
---

# shared-hook-logic

**Choice.** `skills/compass/src/hook.mts` decides what agents are told. Adapters only translate events and output. Claude Code, Copilot and Codex run `compass hook`. omp and pi have thin extensions that load the same functions from disk in a worker thread on every event, so an update applies to sessions that are already running. The hook commands that the installer writes change rarely, because Codex asks users to trust them again each time.

**Cost & rejected.** Hosts differ in small ways that need tests, such as the output fields they accept. A change to an extension itself still needs a restart of omp or pi. Loading everything once with the extension made running sessions block on rules that an update had removed. Starting the CLI as a process would need Node.js on `PATH`, or a Bun setting that not every build of an agent supports. dsh gets no reminders, because its extensions can only be configured per user.

**Reopen if.** Claude Code, Copilot and Codex all run hooks from one shared file in a repository.
