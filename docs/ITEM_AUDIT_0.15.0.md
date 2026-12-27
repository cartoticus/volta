# Audit of the 0.15.0 security camera lessons

The AI model that wrote these lessons also reviewed them, in one round. There was no second reviewer. No installer, electrician or lawyer has checked them.

Every number in a gate and in a worked example is worked out a second time in `verification/cctv.test.mjs`. The placing gate is checked against the drawing it shows, and the fault gate against its own bench. All seven faults in the lab give different signs, so each can be told from the others.

**Decided in the review**

- Pixels per foot use the older, widely quoted levels, rounded. The standard behind them was revised in 2025, and the lesson says so.
- One supplier suggests raising the supply voltage to make up for a long cable. The lesson advises against it, because the camera draws less by day and would then get nearly all of it.
- The reach of coax and baluns differs between makers. The lesson gives the figures of its source and tells the learner to check their own.

**Limits**

- The two federal handbooks on video security could not be opened, so they are not used. Most sources are suppliers' guides.
- The recording law is a summary of federal law and of how many states are stricter. It names no state.
- The privacy and light answers in the placing gate rest on a flat plan of one shop.
- The real-parts steps have not been tried on a real bench.
