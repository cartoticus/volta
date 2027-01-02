# Audit of the 0.20.0 automotive service lessons

The AI model that wrote these lessons also reviewed them. There was no second reviewer. No mechanic has checked them.

Every number in a gate, in a review and in a worked example is worked out a second time in `verification/service.test.mjs`. The same file plays every walkthrough through, tries every wrong tool at every step, and checks the safety order: the battery clamps, zero pressure before a refrigerant joint is opened, no hand on a diesel's fuel line, oil and place before a soot filter is heated.

**Decided in the review**

- Sources differ on how much AC ripple an alternator may show (0.25 V, 0.5 V, and one that calls up to 1 V normal). The lesson says "less than about half a volt", and the test question uses 1.9 V, which is bad by every source.
- One popular source gives gauge pressures for air conditioning that contradict the others. It was not used.
- Glow plug resistance: one maker allows up to 6 Ω. The lesson gives 0.5 to 2 Ω as common, says that the manual has the figure, and judges by comparing the plugs.
- Cranking speed and rail pressure thresholds differ from engine to engine. The lesson says so.
- "Keep it" and "replace it" in the battery test lie far apart, because shops draw the line in different places.

**Limits**

- Some background facts are general knowledge. Each lesson's source note lists them.
- The numbers in the examples are invented, but typical.
- Pressures are for R-134a, and the rule of thumb is only a first guess.
- The walkthroughs leave out steps that depend on the car, such as where the battery is, or coding a new switch.
