# GitHub Copilot CLI

## copilot-hook-output

GitHub Copilot CLI runs hooks from a Claude Code plugin, but takes context only from a top-level `additionalContext`.

- Context: 2026-12-25; Copilot CLI 1.0.129, plugin hooks
- Evidence: Context nested in `hookSpecificOutput` was missing from the model request; the top-level field was present

## copilot-claude-settings

GitHub Copilot CLI runs the hooks in a trusted repository's `.claude/settings.json` as well as those in `.github/hooks/`. It sends the former Claude Code's snake_case fields and the latter camelCase fields. The cloud agent reads only `.github/hooks/`.

- Context: 2026-12-26; Copilot CLI 1.0.129, `copilot -p` in a trusted folder; the cloud agent from its documentation
- Evidence: Hooks in both files logged their input in the same session; <https://docs.github.com/en/copilot/reference/hooks-reference>
