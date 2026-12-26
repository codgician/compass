---
date: 2026-12-26
principles: [owner-judgment]
specs: [code-marks]
---

# records-own-the-why

**Choice.** Compass records are the only home for intent, reasons and outside behavior. Comments and other Markdown do not carry them. Code points to a record with a mark, and `compass check` fails when the record is gone.

**Cost & rejected.** A reader has to open a second file to learn why a line exists, and a project with many workarounds collects many facts. Keeping reasons in comments next to the code puts them where they are needed, but nothing notices when they become outdated, they cannot explain a choice that spans files, and nobody reviews them as decisions.

**Reopen if.** People undo code whose mark they saw but did not follow, or the number of records makes the relevant ones hard to find.
