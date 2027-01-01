# Audit of the 0.19.0 automotive service lessons

The AI model that wrote these lessons also reviewed them. There was no second reviewer. No mechanic has checked them.

Every number in a gate, in a review and in a worked example is worked out a second time in `verification/service.test.mjs`. The same file plays every walkthrough through, tries every wrong tool at every step, and checks the safety order: stands before hands, the strut's center nut left alone, the axle nut turned on the ground, dust wetted first, the rear wheels aligned before the front.

**Decided in the review**

- Sources give different limits for ball joint play and for ride height. The lesson names half an inch for ride height as a rule of thumb, and gives no figure for ball joints.
- A bearing that gets louder in a curve is a hint and no proof. Sources differ on how sure the test is, and the lesson says so.
- "Filled for life" fluid: makers and shops disagree. The lesson says that many shops advise a change at 60,000 to 100,000 miles.
- A car pulls toward the side with more positive camber, and toward the side with less caster. Both sources agree.

**Limits**

- Some background facts are general knowledge. Each lesson's source note lists them.
- The numbers in the examples are invented, but typical.
- The walkthroughs leave out steps that depend on the car, such as the order of the bolts, or setting free play at a clutch that adjusts itself.
