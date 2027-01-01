---
date: 2027-01-01
principles: [nearest-place]
specs: [code-marks]
supersedes: [records-own-the-why]
---

# reasons-next-to-code

**Choice.** A reason that concerns certain code is a comment there, also when the same setting stands in two or three places. Records hold only what whoever changes that code would not see, and external behavior gets a fact only when several places rest on it. Where code follows a record, its comment says so in words before it names the record.

**Cost & rejected.** Only whoever changes a line notices that its comment is outdated. Before, records were the only home for reasons, so that each would be reviewed and could explain a choice that spans files, and agents moved reasons out of comments. In one repository that made 133 records within six days. Most of its facts served a single place, and 69 of 112 marks stood in the code without a word. Agents that came across a mark did not open the record in 57 of 121 cases. One mark replaced a comment that had named the other file to change, and a sentence about one line was lost twice because it stood in a record about something else. `purpose-not-process` gives way here: agents are told to ask what someone who could get it wrong will be looking at.

In a trial with seven changes, two models left a mark without words in 8 of 14 runs with the old wording, also in place of a warning about lost data, and recorded a setting in all 8 runs that were about one. With the new wording, five models did the first in 1 of 38 runs and the second in 2 of 21, and they still recorded what no code could show in 11 of 12. Only the two smallest models made these mistakes.

**Reopen if.** Agents often follow a comment that is outdated, or owners have to repeat a choice that only a comment held.
