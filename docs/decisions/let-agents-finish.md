---
date: 2026-12-31
principles: [purpose-not-process]
specs: [session-guidance, record-listing, record-review]
depends: [shared-hook-logic]
---

# let-agents-finish

**Choice.** Mistakes in the records never stop an agent. Agents run `compass check` after they changed a record, and CI runs it on every push. `compass context` and `compass diff` work in spite of mistakes and list them.

**Cost & rejected.** An agent that forgets the check leaves a mistake until CI finds it, and a repository without CI has only the instruction. Compass used to check the records whenever an agent finished, and asked it to go on if there were mistakes. It could not tell who had made them: several sessions often work in one directory, and code may carry a mark before its record is written. In a review of a week of sessions it had stopped agents nine times, never for a mistake of their own, while CI had not failed once in 105 runs. Following what each session writes would need different code for every agent.

**Reopen if.** Mistakes in the records keep reaching a shared branch.
