# Repository-level agent integrations

## repository-plugin-support

Agents do not share a way for a repository to install a plugin. Codex has no repository-level plugin settings. Claude Code does not load a plugin that only a repository enables until each clone installs it.

- Context: 2026-12-26; Codex CLI 0.180.0 and Claude Code 2.1.358
- Evidence: <https://github.com/openai/codex/issues/18115> is open; "Enabled in project settings but not installed" in <https://code.claude.com/docs/en/plugins/loading>

## repository-hook-directory

Claude Code, omp and pi load a repository's hooks or extensions only when the session starts in the directory that holds them. They find its skills from subdirectories too.

- Context: 2026-12-26; Claude Code 2.1.358, omp 19.8.14, pi 1.11.0
- Evidence: Sessions started two directories below the root listed the skill and ran no hook; Codex and Copilot CLI ran theirs
