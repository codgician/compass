---
date: 2026-12-28
---

# facts-by-dependency

**Choice.** Facts live in `facts/<dependency>.md`, grouped by the software, service or hardware they were observed on. When that dependency changes, the facts to check again are in one file.

**Cost & rejected.** Most files hold one or two facts, and reading all facts means opening many files. A single `facts.md` was the first layout. It grows at least as fast as the decisions, which have a file each, and parallel changes all add to its end. One file per fact would match decisions, but facts are updated in place instead of being replaced, and those that one upgrade affects would be scattered.

**Reopen if.** Agents cannot find a fact from its ID, or keep putting facts about one dependency in different files.
