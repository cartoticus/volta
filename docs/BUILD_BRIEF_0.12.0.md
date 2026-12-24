# Build brief: VOLTA 0.12.0, master electrician theory

Release 6A on the roadmap. The list of 21 lessons is the roadmap's proposal. Wayne had not confirmed it when this was built.

**What Wayne asked for, 2026-12-24**

"Publish both, I'm the only one using it at this point. But create a setting that enables me to hide it until review"

Read as: it may go live without a licensed electrician's review, and there has to be a switch that hides it until that review. What "both" means was still being asked. It may be two code editions or two releases, so this release covers 6A on the 2026 edition.

**What it adds**

- 21 lessons in five units, in the electrical field: code and plans, wires and protection, services and loads, grounding, and raceways, boxes and cables.
- The switch, on the Modules page and under Choose your path. It hides the lessons, their labs and their due reviews.
- Four labs on the screen: name a three-phase system, match load, breaker and wire, a broken service neutral, and the path of a fault.
- Feet, inches, square inches and cubic inches as units that can be typed into an answer.

**How the switch works**

- The lessons show until the learner hides them. The choice is saved on that device only. Other visitors and other devices are not affected, because VOLTA has no accounts and no server.
- A lesson is hidden while its `provenance.reviewed_by` is empty. Recording a reviewer brings it back by itself.
- Progress is kept. Hidden lessons do not come up for review, and do not hold up new lessons.
- The 62 master electrician terms in the glossary are not hidden.

**Decisions**

- 2026 National Electrical Code. The lessons point out where 2026 moved or changed something, because older study guides will disagree.
- Theory only, by Wayne's rule: a prominent voltage warning on every lesson and lab, and no hands-on project. The "try it" tasks use paper, or only looking.
- The code is copyrighted. The lessons tell the rules in their own words, copy no table, and give the few table values a question needs inside the question. Links go to federal sources, trade articles and one exam study site, which is marked as not the code.
- The ARC engine and spec were not changed, and no older lesson changed, so nobody's progress is touched.

**How the answers were checked**

`verification/master.test.mjs` works out every calculation gate and worked example again from the numbers in the question. It measures the spacings in the outlet and panel gates, reads the plan gate from the drawing's own data, and compares the four lab models with a second method.
