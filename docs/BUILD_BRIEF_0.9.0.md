# Build brief: VOLTA 0.9.0, building circuits

Release 4 on the roadmap. Wayne asked for it to be started on 2026-12-23. The list of five modules is the roadmap's proposal. Wayne had not confirmed it when this was built.

**What it adds**

- Five modules on the main path, in the electrical field: how a breadboard connects, what a capacitor does, diodes and LEDs (a skill gate), a transistor as a switch, and from schematic to breadboard.
- A breadboard on the screen. Holes can be tapped, reached with the arrow keys, or typed. It appears in two labs and in the last module's gate, which is answered by building.
- An NPN transistor on the lab board. It can be off, partly on or fully on, it fails when the base or the collector gets too much current, and the meter reads it on every setting.
- Five labs, one for each module, all on 9 V. Each has optional real-parts steps.

**Decisions**

- Practice stays at 24 V DC or below. Real-parts steps use one 9 V battery, and no resistor goes over a quarter watt.
- The build gate compares joints, not positions. Any layout that matches the diagram passes. It does not power up, because a lit LED would be the answer.
- The transistor model is two junctions with fixed forward voltages and a gain of 150. It leaves out leakage, stray pickup and reverse breakdown, so no gate depends on those.
- The ARC engine and spec were not changed. The build gate sends the engine an ordinary set of labelled answers, one for each joint.
- No older lesson changed, so nobody's progress is touched.

**How the answers were checked**

`verification/build.test.mjs` builds every transistor gate case, every choice in the breadboard gate and every LED circuit on the simulated board, and checks each breadboard picture against its description in words.
