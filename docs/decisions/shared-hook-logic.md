---
date: 2026-12-26
principles: [quiet-elsewhere, owner-judgment]
facts: [codex-hook-output, codex-hook-trust, copilot-hook-output, copilot-claude-settings]
specs: [session-guidance, finish-check, local-notes]
depends: [opt-in-file]
---

# shared-hook-logic

**Choice.** `skills/compass/src/hook.mts` decides what agents are told. Claude Code, Copilot and Codex run `compass hook`; omp and pi have thin extensions that call the same functions. Adapters only translate events and output. The hook commands that the installer writes change rarely, because Codex asks users to trust them again each time.

**Cost & rejected.** Hosts differ in small ways that need tests, such as the output fields they accept. dsh gets no reminders, because its extensions can only be configured per user.

**Reopen if.** Claude Code, Copilot and Codex all run hooks from one shared file in a repository.
