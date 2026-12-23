# Build brief: VOLTA 0.6.0, guess first and module status

Approved by Wayne on 23 December 2026. The full brief, with every guess, is at https://claude.ai/artifact/Bn1iDGW12dCbt1A5FaZEGi. The example was AEGIS v1.9.0 (commit 1da1390).

- Every route to a lesson opens on its one-question guess, then the explanation, then the reading. "Not sure" always continues. One guess per module, the first answer stands, and it is never scored.
- `content.prequestion` gains `answer`, `why`, `why_not` and, where the meaning changed, `reworded`. `gate.revisit` is one line naming the ideas to go back over. These are VOLTA's own fields; ARC ignores them.
- The `revisit` line must not depend on what was missed. A line chosen by mistake lets a learner work out which answers were wrong.
- Missed questions are saved with each gate attempt after ARC has scored it. They show only while the gate stands passed.
- The Status button opens a read-only page for each module.
- Module versions stay at 1.0.0: no reading, gate or review changed.
