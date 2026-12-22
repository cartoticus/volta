# Build report: VOLTA 0.1.0, proof of concept

Built to the approved design brief: eight beginner modules, three bench tools, ARC v4.3.0.

## Checks

| Check | Result |
|---|---|
| Module schema, 13 ARC semantic rules, right and wrong submission scoring | 264 passed, 0 failed |
| FSRS-6 against the reference implementation's values | 160 passed, 0 failed |
| Content and tool tests | 14 passed, 0 failed |
| Browser tests: full loop for all 8 modules, skill gate rules, bench, 300/320/360/390/1280 px, offline | 23 passed, 0 failed |
| Fault injection | 16 of 16 faults caught |

## Blind review

**Round 1.** Two solvers without the key, one hostile reviewer with it. The hostile reviewer raised 30 points. All were addressed. The ones that mattered most:

- The "test the middle first" method was taught as general. It only works for an open part. Rewritten.
- A safety question could be read as an invitation to open a mains-powered supply. Reworded, and the lesson now says never to open one.
- A hands-on task did not rule out camera flashes and bug zappers, which hold a dangerous charge. Now it does.
- The capacitor lesson said the marked side is always negative. Some types mark the positive side. Corrected.
- Removing rings came last in the safety routine. It now comes first.
- Recall questions rejected right answers in different words. Synonyms are now accepted.

**Round 2.** One new solver and one new hostile reviewer. No open points: a clean round.

The reviewers were AI models, not a licensed engineer. Modules are marked `reviewed_by: null` until a person signs them off.

## Known limits

- Only the first gate is open on day one. The rest open after the 24-hour wait. All lessons and the bench are open from the start.
- Progress is saved in one browser on one device. There is no backup or sync yet.
- Glossary definitions were spot-checked against published sources, not checked one by one.
- An AEGIS update on the same device clears VOLTA's offline copy. VOLTA saves it again on the next online visit.

## Release

- Commit: `33bb6e7b5a2b640d6f215f594a4c37fa3eff2eeb` on `main`
- Deploy: [pages build and deployment](https://github.com/cartoticus/volta/actions/runs/51062603553), success
- Live check at 390 px: all 8 modules load, 25 files saved for offline use, and the page reloads with the network off
