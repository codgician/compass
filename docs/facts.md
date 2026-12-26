# Facts

## node-dependency-types

Node.js does not strip types from TypeScript files under `node_modules`, so a package manager that installs there cannot run the CLI from source.

- Context: 2026-12-25; Node.js 24.22.3 on Linux
- Evidence: Running an `.mts` file under `node_modules` fails with `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`

## codex-hook-output

Codex drops a SessionStart hook's context when the output has a field it does not know, even next to a valid `hookSpecificOutput`.

- Context: 2026-12-25; Codex CLI 0.180.0, plugin hooks, `codex exec`
- Evidence: With an extra top-level `additionalContext` the text was missing from the model request; without it the text was present

## codex-hook-trust

Codex skips hooks from plugins and repositories until the user trusts them, and asks again after a hook definition changes.

- Context: 2026-12-26; Codex CLI 0.180.0
- Evidence: `codex exec` sent no hook context until run with `--dangerously-bypass-hook-trust`; the re-trust rule is from the Codex hooks documentation

## copilot-hook-output

GitHub Copilot CLI runs hooks from a Claude Code plugin, but takes context only from a top-level `additionalContext`.

- Context: 2026-12-25; Copilot CLI 1.0.129, plugin hooks
- Evidence: Context nested in `hookSpecificOutput` was missing from the model request; the top-level field was present

## copilot-claude-settings

GitHub Copilot CLI runs the hooks in a trusted repository's `.claude/settings.json` as well as those in `.github/hooks/`. It sends the former Claude Code's snake_case fields and the latter camelCase fields. The cloud agent reads only `.github/hooks/`.

- Context: 2026-12-26; Copilot CLI 1.0.129, `copilot -p` in a trusted folder; the cloud agent from its documentation
- Evidence: Hooks in both files logged their input in the same session; <https://docs.github.com/en/copilot/reference/hooks-reference>

## repository-plugin-support

Agents do not share a way for a repository to install a plugin. Codex has no repository-level plugin settings. Claude Code does not load a plugin that only a repository enables until each clone installs it.

- Context: 2026-12-26; Codex CLI 0.180.0 and Claude Code 2.1.358
- Evidence: <https://github.com/openai/codex/issues/18115> is open; "Enabled in project settings but not installed" in <https://code.claude.com/docs/en/plugins/loading>

## repository-hook-directory

Claude Code, omp and pi load a repository's hooks or extensions only when the session starts in the directory that holds them. They find its skills from subdirectories too.

- Context: 2026-12-26; Claude Code 2.1.358, omp 19.8.14, pi 1.11.0
- Evidence: Sessions started two directories below the root listed the skill and ran no hook; Codex and Copilot CLI ran theirs
