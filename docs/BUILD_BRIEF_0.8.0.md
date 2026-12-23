# Build brief: VOLTA 0.8.0, the optional college theory track

Wayne asked for college theory "as an option" on 2026-12-22. The ten modules and the math level are the roadmap's proposals. Wayne had not confirmed either when this was built.

**What it adds**

- Ten modules: Kirchhoff's laws with several sources, node voltage, mesh current, Thévenin and Norton, superposition, op-amps, capacitors and inductors, transients, phasors, AC power.
- A Choose your path screen (`#tracks`). It compares the main path with the theory track, checks four kinds of math, and adds or removes the track.
- 19 drawings. Each is also given in words.

**Decisions**

- The track is off until the learner adds it. A test finishes all sixteen main lessons without opening it. Taking it off keeps all progress, and reviews already earned still come back.
- Math level: algebra, basic trigonometry, basic calculus and complex numbers. The checks advise and never block.
- The track is on paper only: no lab, no bench and no real parts. Exercises stay at 24 V or below. Every lesson says so, and the two AC lessons also carry a prominent warning about mains voltage.
- No main lesson changed, so nobody's progress is touched. New modules start at 1.0.0.
- Number answers accept s, VA, VAR, degrees, plain ratios, percentages for ratios, and a typographic minus sign.

**How the answers were checked**

`verification/theory.test.mjs` works out every gate, worked example and most number reviews by a second method: a general circuit solver for the DC lessons, small time steps for capacitors and inductors, and sampled sine waves for AC. It does not use the formulas that the lessons teach.
