---
date: 2026-12-26
principles: [light-to-adopt]
specs: [repository-copy]
depends: [carry-the-tool]
---

# small-tool

**Choice.** The copied tool does only what agents cannot do reliably by editing files: validate, list, compare and update. Agents write, replace and retire records by hand, and `compass check` catches mistakes. The installer is not copied.

**Cost & rejected.** Agents must read the format before they write, and use Git to look at retired records. Earlier versions had commands to add, replace, trace and stage records. In the project that used Compass most, agents ran them three times in total, while they made up about half of the code.

**Reopen if.** `compass check` keeps catching the same mistake in records that agents wrote by hand.
