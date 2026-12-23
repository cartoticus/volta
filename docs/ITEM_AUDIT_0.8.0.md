# Audit of the 0.8.0 college theory lessons

Reviewers were AI models. No qualified person has checked these lessons.

| Round | Without the key | Hostile reviewer |
|---|---|---|
| 1 | One solver: every answer matched the key. The solver had the whole file in view, so the guesses were not strictly blind | No wrong key. Six must-fix points, listed below |
| 2, after the fixes | The same reviewer solved everything first, then opened the keys: every answer matched | No wrong key. One must-fix and one minor point |

The round 2 points were fixed as the reviewer proposed, and checked by the author and the tests. There was no third round.

**Fixed after round 1**

- Op-amps: "gain" was ambiguous for a saturated output, and one hint misled.
- Thévenin: a wrong option could be argued to be right.
- AC power: the gate reused numbers from the worked example.
- Transients: the guess explanation said things the reading did not.
- A claim about a sagging supply was too strong.
- Node voltage: one step was wrong for current sources.
- Also added: a trigonometry check, 24 V limits in the paper exercises, and safety lines on shorting a supply and on coil spikes.

**Fixed after round 2**

- AC power: the gate's 3 + j4 Ω appeared in the math check and in another lesson's guess. It is now 1.4 + j4.8 Ω.
- AC power: a guess explanation mentioned a heater, which the reading does not.

**Left as they are:** a few values are the same in a lesson and its gate by coincidence. The circuits differ.

**Limits:** links to OpenStax are for reading only, and nothing is copied from it. Two of its pages were linked from its index without being opened.
