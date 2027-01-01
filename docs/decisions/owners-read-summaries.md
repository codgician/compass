---
date: 2027-01-01
principles: [owner-judgment, purpose-not-process]
specs: [record-review]
depends: [agents-judge-what-lasts]
supersedes: [show-changes]
---

# owners-read-summaries

**Choice.** Agents read the records, and owners read what an agent tells them when it is done. The agent says in words where it changed something that the owner had decided, or decided something for them, and leaves out the rest. `compass diff` reminds it of what it changed and does not have to be complete. Whether a change needs approval first is up to each owner and repository, who say so in `AGENTS.md` or in their own instructions to agents. Text that belongs to no record is an error, because agents would never list or compare it.

**Cost & rejected.** An agent does not report what it did not notice. Of 108 changes in 25 rounds of work, agents told the owner about 69. Most of the others were wording and details, but two would have mattered to them: a promise that became narrower, and goals that said there were none. CI used to add the comparison to its job summary, where the owner never looked. Requiring approval everywhere would suit some owners and slow down others. A setting that hooks enforce would not help: a hook sees that a file changed, not whether the owner agreed or whether a promise became weaker, and agents could fill in any field for approval themselves. Background that belongs to no record needs another place.

**Reopen if.** Owners find out later that an agent changed something they had decided and did not say so.
