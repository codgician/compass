# Codex

## codex-hook-output

Codex drops a SessionStart hook's context when the output has a field it does not know, even next to a valid `hookSpecificOutput`.

- Context: 2026-12-25; Codex CLI 0.180.0, plugin hooks, `codex exec`
- Evidence: With an extra top-level `additionalContext` the text was missing from the model request; without it the text was present

## codex-hook-trust

Codex skips hooks from plugins and repositories until the user trusts them, and asks again after a hook definition changes.

- Context: 2026-12-26; Codex CLI 0.180.0
- Evidence: `codex exec` sent no hook context until run with `--dangerously-bypass-hook-trust`; the re-trust rule is from the Codex hooks documentation
