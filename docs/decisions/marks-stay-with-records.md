---
date: 2026-12-29
specs: [code-marks]
depends: [reasons-next-to-code]
---

# marks-stay-with-records

**Choice.** A repository that exists to maintain code elsewhere, such as patches on forks, keeps the records for that code. The code itself carries no marks: commit messages name the record, and checks guard what it asks for. Code in the same repository as its records can carry marks.

**Cost & rejected.** Someone who opens such code directly is not told why it is there. Marks in a fork would reach upstream through pull requests. Dropping marks everywhere would be one simple rule, but elsewhere a commit often has several reasons and cannot be corrected when a record is retired, agents rarely read the history, and many reasons cannot be tested.

**Reopen if.** In a trial, agents undo no more code without marks than with them.

**Unverified.** That marks keep agents from undoing code. About half of the agents that came across one never opened the record.
