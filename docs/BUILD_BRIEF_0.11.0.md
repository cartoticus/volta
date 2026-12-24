# Build brief: VOLTA 0.11.0, AC basics

Release 6 on the roadmap. The list of four modules is the roadmap's proposal. Wayne had not confirmed it when this was built.

**What it adds**

- Four modules on the main path, in the electrical field: what AC is; hot, neutral and ground; breakers, GFCIs and AFCIs; transformers and power supplies.
- Three benches on the screen: an oscilloscope, one 120 V household circuit with faults to switch on, and a power supply with a scope at four points.
- Four labs, one for each module. None has a real-parts version.
- Hertz as a unit that can be typed into an answer.

**Decisions**

- Theory and safety only. No lesson or lab has a step to do on a panel, an outlet or an appliance. Every AC lesson carries a study-only warning, and so does every lab above 24 V DC.
- The labs at household voltage rest on Wayne's rule for theoretical labs: a prominent voltage warning and no hands-on project. That rule was written about master electrician topics, so it needs Wayne's yes here.
- US wiring only: 120 V, 60 Hz, US color habits. The last gate uses a 240 V, 50 Hz adapter so that the answers cannot be copied from the lesson.
- The protection gate treats the three devices as separate, each doing only its own job. The lesson says that real products often combine them.
- The ARC engine and spec were not changed, and no older lesson changed, so nobody's progress is touched.

**How the answers were checked**

`verification/ac.test.mjs` samples the gate's wave, solves the household circuit for every line of the second and third gates, and steps the power supply through time, then compares the results with the answer keys.
