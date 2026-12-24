# Build brief: VOLTA 0.10.0, soldering and repair

Release 5 on the roadmap. The list of four modules is the roadmap's proposal. Wayne had not confirmed it when this was built.

**What it adds**

- Four modules on the main path, in the electrical field: good and bad solder joints, soldering and desoldering, testing parts on a board, and repairing a dead board.
- A soldering bench on the screen: one joint, an iron, solder and braid. Every press is about one second, so nothing needs quick hands.
- A small battery light with eight test points, for the last module's gate.
- Four labs, one for each module. Three run on 9 V. The soldering lab has no power at all.
- A solder pump, a fume extractor and desoldering braid in Tools and materials.

**Decisions**

- Battery-powered boards only. Every lesson carries a warning to leave mains equipment and lithium packs alone, and to take the battery out before soldering.
- Real-parts soldering is done on a practice kit with no battery connected. The first lab's real-parts steps have no soldering in them.
- "Cold joint" means different things in different sources. The lessons teach the word, but the gate asks what the solder failed to hold.
- A resistor in place can read lower than it is, never higher. The testing gate is built on that rule, with "unknown" as a right answer.
- The ARC engine and spec were not changed, and no older lesson changed, so nobody's progress is touched.

**How the answers were checked**

`verification/repair.test.mjs` reads the repair gate's answers off the simulated board, shows that no other fault on it gives the same readings, checks each resistor in the testing gate against the parallel rule, and makes each kind of joint with the iron.
