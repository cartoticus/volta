# Audit of the 0.9.0 circuit-building lessons

Reviewers were AI models. No qualified person has checked these lessons.

| Round | Without the key | Hostile reviewer |
|---|---|---|
| 1 | One solver, guesses first: every answer matched the key | No wrong key. Seven must-fix and five should-fix points |
| 2, after the fixes | A new reviewer: every closed answer matched the key | No wrong key. One must-fix and five minor points |

All points from both rounds were fixed, and the tests were run again. There was no third round.

**Fixed after round 1**

- Transistor gate: a reversed LED on 9 V could be called damaged, because the diode lesson says so. A base connected to nothing was called off in one place and unreliable in another. Both cases were replaced.
- Breadboard guess: it told the learner how the rows are joined. It now asks about a wire across a resistor.
- Capacitor gate: all three timing jobs mentioned a resistor, and the reading listed the wrong answers. Both were reworded.
- Diode lesson: some numbers were the same as in its gate.
- Schematic lesson: the worked example did not follow the method as written.
- Labs: one refused a right repair when the resistor was turned around. One let the capacitor charge without its resistor. One left the probes where turning the dial would blow the meter's fuse.
- The short circuit notice named parts that the breadboard does not show.

**Fixed after round 2**

- Transistor gate: the replacement case left the base connected to nothing again. It now disconnects R2.
- Two reviews repeated a number from the worked example.
- Capacitor polarity: on some small types the stripe marks +.
- LED lab: the step now says to open the switch before moving the meter.
- Capacitor lab: any order of the parts in the loop now counts.

**Limits**

- The simulated transistor leaves out leakage, stray pickup and reverse breakdown.
- Two SparkFun pages, on breadboards and on capacitors, could not be opened. They were not used.
- Nobody has tried the real-parts steps on a real bench.
