# Build brief: VOLTA 0.7.0, the automotive release

Wayne approved the eight modules on 2026-12-23.

**What it adds**

- Eight modules in two groups, Car wiring and Car sensors and faults. The first opens after Finding a Fault. All can be read at any time.
- A car bench with three circuits and 25 possible faults: a tail lamp, a radiator fan with a relay, and a temperature sensor. Every fault can be told from every other with the meter.
- Diagrams for the lessons and two gates. Every gate diagram and car bench circuit is also given in words.

**Decisions**

- Practice is 12 V only, and on screen. Airbags, seat belt tensioners, hybrid and electric high voltage, ignition parts and xenon headlamps are taught as "recognize and leave alone". The warning is on every car lesson and the car bench.
- The car lessons have no labs. The roadmap asked for car circuits on the bench, not labs.
- Car wiring is simulated as 0.00001 Ω, because car loads draw amps and a larger value would show false voltage drops.
- The bench motor is a plain 3 Ω resistor. The gate says that a real motor is not.
- New modules start at version 1.0.0. No existing lesson changed, so nobody's progress is touched.
- Module files may name a `workspace` for the gate: `meter-bench`, `car-bench`, `bands`, or `diagram` with a figure id. The ARC engine ignores the field.
