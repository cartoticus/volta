# VOLTA

A free course in electrical basics that asks you to prove each step. Live at **https://cartoticus.github.io/volta/**

Eight beginner modules go from "what is voltage?" to finding a fault with a meter. Eight automotive modules follow, from car power and grounds to finding a car fault. Five more teach building circuits, from how a breadboard connects to building a transistor switch from its diagram. Four more teach soldering and repair on battery-powered boards. Four explain household AC, for study only. Four cover security cameras: placing, cable, power and faults. A starter set of eight mechanical engineering modules stands beside them, from what a force is to reading a technical drawing, and needs no electrical lesson first. Forty-one on automotive service cover lifting, fluids, tires, brakes, the engine, transmissions, steering, suspension, car electrical systems, air conditioning and diesels: theory, with a step-by-step picture guide for each job and a reminder that the factory repair manual has the exact steps. Thirty-five cover master electrician theory by the 2026 National Electrical Code, also for study only. An optional college theory track adds ten more, on paper only, for learners with first-year college math. The main path never needs it. It runs in the browser, works offline after one visit, needs no account and no kit, and keeps your progress on your own device.

- **Learn:** short lessons. Each starts with one guess, explains it, and ends in a gate you have to get right. A status page shows where you stand in each module.
- **Labs:** one for each lesson, apart from the car lessons and most of the master electrician ones. Wire a circuit on screen, measure it, and get told when it is right. One has a soldering iron. The household AC and master electrician labs, the camera cable lab and the automotive service labs, are on the screen only. In a service lab you pick a tool and tap where it goes on a realistic drawing. The others, apart from the camera fault lab, have optional steps with real parts: on a 9 V battery, or with no power at all, as in the mechanical labs. There is also a free-build board.
- **How to use a multimeter:** 14 settings, what each is commonly used for, and a lab station for each. The AC settings are on screen only.
- **Code edition:** a switch on the Modules page between the 2023 and 2026 National Electrical Code, for the master electrician lessons, and a setting that shows only what changed. The changes, their sources and the sentences that differ are in `data/editions.json`. It is saved on one device.
- **Choose your path:** compares the main path with the college theory track, with a short math check before you add it. It also has the switch that hides the master electrician lessons, their labs and their reviews until a qualified person has reviewed them. The switch applies to one device.
- **Bench:** a simulated multimeter on a faulty circuit, a car bench (tail lamp, radiator fan with a relay, temperature sensor), an Ohm's law drill, and a resistor color decoder.
- **OSHA and governance:** who sets the safety rules for electrical and mechanical work, with a source for each.
- **Tools and materials:** what 52 common items are for, how to choose them, how to use them safely, and which labs use them.
- **Glossary:** 932 electrical and mechanical terms, always open.

Hands-on work here stays at 24 V DC or below. Labs above that may only be theory on the screen, with a voltage warning and no real-parts steps. Household wiring is an electrician's job. VOLTA is an independent study tool, not a license or a qualification.

> **Reviewed by AI only.** No qualified person has checked these lessons yet, including the electrical safety module. They may contain mistakes. Check them against the linked sources, and ask a qualified person before doing electrical work.

## How it works

VOLTA runs on the [ARC](https://github.com/cartoticus/arc) learning engine v4.4.0 with FSRS-6 spaced review. Both are unmodified copies of the tagged release, kept in `arc/`. Reading earns no credit. Credit comes from passing a gate, waiting 24 hours, and then recalling the material at growing intervals.

| Path | What it is |
|---|---|
| `arc/` | The ARC release: engine, scheduler, module schema, checksums and the tool that checks them. Never edit these |
| `modules/` | The 130 modules, one JSON file each, and their index. A learner sees 127: three master electrician lessons come twice, for the 2023 and the 2026 electrical code, and the `-2023` file stands in when that edition is chosen. `e1-` files are the basics, `a2-` files are automotive, `b4-` files are building circuits, `r5-` files are soldering and repair, `a6-` files are AC basics, `c7-` files are security cameras, `m8-` files are the mechanical starter set, `s8-` files are automotive service, `m6-` files are master electrician theory, `t3-` files are the optional theory track |
| `data/` | Glossary, the multimeter guide, the OSHA and governance section, and tools and materials |
| `js/` | App, engine adapter, circuit solver, car circuits (`car-circuits.mjs`), tools, and the labs (`labs.mjs`, `board.mjs`, `lab-view.mjs`, `meter-view.mjs`), the breadboard (`breadboard.mjs`, `bread-art.mjs`, `bread-view.mjs`), the soldering bench (`solder.mjs`, `solder-art.mjs`, `solder-view.mjs`), the board in the repair gate (`repair-board.mjs`), the AC benches (`scope.mjs`, `house.mjs`, `supply.mjs`, `ac-view.mjs`), the master electrician models (`master.mjs`, `master-view.mjs`, `equipment.mjs`, `equipment-view.mjs`), the security camera models (`cctv.mjs`, `cctv-art.mjs`, `cctv-view.mjs`), the mechanical models (`mech.mjs`, `mech-art.mjs`, `mech-view.mjs`), the service walkthroughs (`service.mjs` holds the steps, `service-art.mjs` the pictures, `service-view.mjs` the bench and the guide), the track choice (`tracks.mjs`) and drawings (`figures.mjs`, `theory-figures.mjs`, `build-figures.mjs`, `repair-figures.mjs`, `ac-figures.mjs`, `master-figures.mjs`, `equipment-figures.mjs`, `service-figures.mjs`) |
| `docs/` | Source registry and build reports |
| `verification/` | Tests |

## Run and test

No build step. Serve the folder with any static server.

```
npm run test:arc                           # the arc/ files match the ARC release
npm run test:unit                          # that check, schema, ARC rules, live scoring, content
npm run test:browser                       # real page: every module, phone widths, offline (needs Playwright)
node verification/fault-injection.mjs      # breaks 233 things and expects a test to notice each one
```

To move to a new ARC version, copy the same files from its tag into `arc/`, then run the tests.

### Changing a lesson that is live

Raise the module's `version` and set `invalidation_policy` to match, so learners who passed it are brought back when they should be:

| Change | Version | Policy |
|---|---|---|
| Typo | 1.0.0 to 1.0.1 | `PRESERVE`: nothing happens |
| Revised lesson, gate or review | 1.0.0 to 1.1.0 | `REVIEW`: it returns for review the next day |
| A right answer changed | 1.0.0 to 2.0.0 | `INVALIDATE`: the module starts again |

Never lower a version. Then run `node verification/updates.test.mjs --record`, which saves a fingerprint of each lesson. The unit tests fail if a lesson changes without a new version.

### Recording a review

When a qualified person has checked a lesson, put their name and the date in its `provenance.reviewed_by` and `provenance.reviewed_at`. The "Reviewed by AI only" notice goes away, and a master electrician lesson comes back for anyone who had hidden it. Never fill these in for an AI review.

### Releasing

When you release, change the version in `js/version.mjs`, `sw.js` and `package.json` together. `verification/version.mjs` checks that they match.

## Sources

Facts are cross-checked against the works in `docs/sources-registry.json`. The lessons are original writing.
