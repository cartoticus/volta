# Build brief: VOLTA 0.5.1, ARC 4.4.0

**Goal.** Run VOLTA on the tagged ARC v4.4.0 release instead of its own copy of 4.3.0. No lesson content changes, and saved progress carries over untouched.

**Source.** `cartoticus/arc`, tag `v4.4.0`, commit `161e5c7`.

## Changes

1. `arc/` holds exact copies from the tag: `engine/arc-core.mjs`, `engine/arc-fsrs6.mjs`, `schema/arc-module.schema.json`, `tools/release.mjs` and `RELEASE.json`. Nothing is loaded from the ARC repo at runtime.
2. `arc-core.mjs`, `js/fsrs6.mjs` and `verification/schema/` go. Imports, the service worker's file list and the tests point at `arc/`.
3. `npm test` starts with ARC's own release check on every copied file.
4. The engine receives each module's own `consolidation_hours`, `mastery_interval_days` and `remediation_threshold` (spec 5.3). Absent values are left out, so the engine applies the profile default. No current module sets any, so nothing changes for learners today.
5. Every `GATE_SUBMIT` carries the gate and a full submission (spec 3.3.1). The app already did this; tests now hold it there, in both states that accept one.
6. For "select all that apply" questions, ARC's `correct_count` is now right picks minus wrong picks. VOLTA counts the picks itself, saves them with the attempt, and shows them in the review result and the attempts table. Attempts saved by 0.5.0 already hold the number right and are shown as before.
7. The version and the cache name move to 0.5.1 together.

## Done when

- All modules pass the 4.4.0 validator, the full suite passes, and each fix has a fault case that a test catches.
- A gate, a review and an offline reload work at 390 px, and a real 0.5.0 install upgrades with its progress unchanged.
- The commit is on `main` and the Pages deploy is green.
