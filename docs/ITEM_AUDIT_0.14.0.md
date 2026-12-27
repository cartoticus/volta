# Audit of the 0.14.0 master electrician lessons

The AI model that wrote these lessons also reviewed them, in one round. There was no second reviewer. No electrician or other qualified person has checked them.

Every number in a gate and in a worked example is worked out a second time in `verification/equipment.test.mjs`. The motor starter gate and the generator gate are also acted out on the lab models. No wrong answer key was left after that.

**Fixed in the review:**

- The car charger gate used a setting of 24 A. The 2023 edition counts a charger as at least 7,200 VA, so the answer would have depended on the edition. It now uses 30 A, which gives the same answer in both.
- A hospital's suction pump was left out of the gate, because the code allows it on more than one branch.
- A short between the two wires of a fire alarm circuit was left out, because the sources disagree on what a panel reports.
- Plastic conduit under 2 in. of concrete was left out, because the 2026 edition changed that depth for some systems.
- A source was listed for the size of standby systems and does not cover it. It was replaced.
- The breaker rules of several lessons name their limits: standard method for ranges, new outdoor pools, mobile homes that are not on a foundation.

**Limits**

- The writer did not have either code book. Some sources describe editions from 2002 to 2020, and were used only for rules that later sources do not contradict.
- Sorting gates about hospitals, halls, hazardous places, standby systems, fire alarms and receptacles rest on those sources. They cannot be recalculated.
- The order in which a generator sheds its loads was written from general knowledge of the code. No linked source states it.
- Many exceptions are left out, and each lesson names the main ones.
- The starter lab uses ideal readings. The generator lab shows a generator that can feed the street, though a real one often stalls.
- US practice only.
