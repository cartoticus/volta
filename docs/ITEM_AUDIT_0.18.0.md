# Audit of the 0.18.0 automotive service lessons

The AI model that wrote these lessons also reviewed them. There was no second reviewer. No mechanic has checked them.

Every number in a gate, in a review and in a worked example is worked out a second time in `verification/service.test.mjs`. The same file plays every walkthrough through, tries every wrong tool at every step, and checks the safety order: pressure out before a joint is opened, nothing turned while the timing belt is off, no hand on a coil.

**Decided in the review**

- 10 psi of oil pressure for each 1,000 rpm is a common rule, not a maker's limit. The lesson says so.
- Sources put the normal range of fuel trim at 5% to 10%. The lesson uses about 10% for the total.
- A stricter vacuum leak pattern holds for engines with an airflow sensor. The source note says that others differ.
- The inspection limit of one monitor that is not ready is a common rule. States differ, and the lesson says so.
- Two multiple-choice reviews were rebuilt, because ticking every box came too close to a pass.

**Limits**

- Some background facts are general knowledge. Each lesson's source note lists them.
- The numbers in the examples are invented, but typical.
- The walkthroughs leave out steps that depend on the car, such as resetting a tensioner with a special tool.
