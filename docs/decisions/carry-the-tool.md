---
date: 2026-12-26
principles: [light-to-adopt]
facts: [node-dependency-types, repository-plugin-support, repository-hook-directory]
specs: [repository-copy, init-safety, node-requirement, moving-major-tag, v1-compatibility]
supersedes: [install-once]
---

# carry-the-tool

**Choice.** Each repository commits its own copy of the tool in `.agents/skills/compass/`, plus the small files that make each agent run it. Agents, hooks and CI all use that copy. `compass update` replaces it as a change that people review. Nothing is installed for a machine or a user.

**Cost & rejected.** Every repository carries about 2,500 lines it did not write, and a fix reaches it only when someone updates. Installing once per machine keeps repositories small, but the version then depends on the machine, and a fresh clone does nothing until each person sets it up. Naming a plugin in the repository's settings has the same gap in Claude Code and does not work in Codex. An npm package cannot run the TypeScript source, so it would add a build step.

**Reopen if.** Claude Code, Copilot and Codex all install a pinned plugin from repository settings without a step per clone.
