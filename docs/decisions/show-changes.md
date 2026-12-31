---
date: 2026-12-30
principles: [owner-judgment, purpose-not-process]
specs: [record-review]
depends: [agents-judge-what-lasts]
---

# show-changes

**Choice.** Compass makes sure that people can see and easily review what changed in the records. Whether a change needs approval first is up to each owner and repository, who say so in `AGENTS.md` or in their own instructions to agents. Agents report what they changed, CI lists it without relying on them, and text that no comparison would show is an error.

**Cost & rejected.** A promise can be weakened before its owner has read about it, an agent can overlook what `AGENTS.md` says about asking, and nobody is notified of the list in CI. Requiring approval everywhere would suit some owners and slow down others. A setting that hooks enforce would not help: a hook sees that a file changed, not whether the owner agreed or whether a promise became weaker, and agents could fill in any field for approval themselves. Background that belongs to no record needs another place. Naming a removed record with its first sentence was not enough: a choice of the owner got lost that way when its decision was replaced.

**Reopen if.** Agents keep leaving changed promises out of their summaries, or an owner finds that a promise was weakened without noticing.
