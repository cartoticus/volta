# Audit of the 0.17.0 automotive service lessons

The AI model that wrote these lessons also reviewed them, in one round. There was no second reviewer. No mechanic has checked them.

Every number in a gate, in a review and in a worked example is worked out a second time in `verification/service.test.mjs`. The same file plays every walkthrough through and tries every other tool on every other spot at each point: none of those moves may count. It also checks the order that keeps people safe, such as stands before hands.

**Decided in the review**

- Sources disagree on when a brake pad is worn out (2 mm or about 3 mm). The lesson gives both, and the lab uses pads at 2 mm.
- Belt life (check from 60,000 miles, replace by about 90,000) is one maker's advice for EPDM belts, and is given as that.
- The classic bleeding order is taught as the classic order. The lesson says that many cars differ, and that some need a scan tool.
- In a skid, real stability control brakes more than one wheel. The lesson teaches the textbook case, and its source note says so.
- One tire pressure line in a gate was reworded, because it only made sense beside another line.

**Limits**

- Fluid colors, noises, lamp meanings, and a few household facts are general knowledge, and the source notes say so.
- The Navy manual is old. It was used for how things work, not for limits on a modern car.
- The walkthroughs leave out steps that depend on the car, such as resetting an oil lamp or clips that differ.
