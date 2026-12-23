# Audit of the 0.7.0 automotive lessons

Reviewers were AI models. Blind solvers had the lessons, guesses, gates and reviews without the keys. The hostile reviewers had everything and tried to break it. No qualified person has checked these lessons.

| Round | Without the key | Hostile reviewer |
|---|---|---|
| 1 | Two solvers, one of them answering the gates before reading the lessons: every answer matched the key. About 25 points on wording, safety and fairness | No wrong key. Three must-fix: a gate that reused its worked example's numbers, a gate that was the reading's own list, and a meter step that could blow the meter's fuse |
| 2, after the fixes | One solver: every answer matched the key. One minor point | One must-fix: two statements in the fault codes gate could be argued either way. Three groups of minor points |

The points from round 2 were fixed as the reviewers proposed, and checked by the author and the tests. There was no third round.

**Main changes after round 1**

- Car Power: the gate now has its switch on the ground side, so the path cannot be copied from the reading. Xenon headlamps joined the leave-alone list.
- Voltage Drop: the gate gives a reading on each side of the connector, so only one answer fits.
- Battery Drain: the test stays on the 10 A jack, because moving the lead wakes the car. The guess no longer hints at the gate. The steps now say how to finish.
- Sensors: says where to measure, and that a broken wire reads differently at each end.
- Fault Codes: the gate is now a "voltage low" case, which the reading does not list.
- Car Fault: 0 V across a relay's contacts no longer clears the relay by itself, a wire's power is removed before an ohms test, and the worked example has its own numbers.

**Left as they are:** several review drills say how many answers are right. They are practice for memory, and the gates do not do this.

**Limits, also shown in the app:** no source we may build on was found for oxygen sensors, and the official code list is sold, so neither is taught. Each lesson's source list says what its links do not cover.
