# Build brief: VOLTA 0.6.1, reviews after a lesson update

Wayne chose this as the next piece of work on 23 December 2026.

**Problem.** VOLTA never told ARC that a lesson's version had changed, so revising a live lesson brought nobody back to review it.

**Fix.** When the app loads, it compares each started module's version with the one the learner last worked on, and sends ARC `CONTENT_VERSION_CHANGE` (spec 3.5 row 18 and 8.2). No lesson content changes in this release, so nothing changes for learners yet.

| Kind of update | Version | `invalidation_policy` | What happens |
|---|---|---|---|
| Typo | 1.0.**1** | `PRESERVE` | Nothing |
| Substantive revision | 1.**1**.0 | `REVIEW` | Passed and mastered modules in the review queue come back the next day. Everyone else keeps their place |
| A right answer changed | **2**.0.0 | `INVALIDATE` | The module starts again and its credit is withdrawn |

## Decisions the spec leaves to the app

- **Skipped updates.** ARC's policy field describes only the latest change. Someone who misses 1.1.0 and arrives at 1.1.1 would see only "typo". The version number therefore has to say the same thing as the policy, and VOLTA applies the strongest update missed. A test holds the two together.
- **Day 1** moves the review card to 24 hours from the load that found the update, as after a retaken gate. The memory estimate is kept, so one good review can stretch the gap again. The question comes from the easiest tier, because the interval is 1 day (spec 7.3). To do that, the tier is now read from ARC's own interval instead of being worked out from the card's dates.
- **An open gate attempt** is dropped, since its hints and clock belonged to the old gate.
- **Old mistakes** are not shown against a revised gate. The saved scores stay.
- **An older copy of a lesson** (a stale tab or offline copy) never counts as an update.
- **What the learner sees.** The path says "Lesson updated", and the module opens on its status page, which says what happened, until the next gate or review attempt.

## Done when

- Every phase and every policy is tested, including skipped updates, repeat loads and progress saved by earlier versions.
- Each new rule has a fault case that a test catches.
- The commit is on `main` and the Pages deploy is green.
