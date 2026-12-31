# Audit of the 0.16.0 mechanical lessons

The AI model that wrote these lessons also reviewed them, in one round. There was no second reviewer. No engineer, machinist or teacher has checked them.

Every number in a gate and in a worked example is worked out a second time in `verification/mech.test.mjs`. The gates that show a drawing are checked against that drawing: the number of arrows in each free-body diagram, the table of materials, and the limits on the plate. In the material lab, exactly one material meets the needs of each job. In the free-body lab, exactly one set of arrows passes.

**Decided in the review**

- Pounds mean force throughout. A mass is always in kilograms.
- Gravity is 9.8 on the Earth and 1.6 on the Moon, and a pound of force is 4.45 N. The error is under 2%.
- A stronger grade of steel does not stretch less. Two gate questions rest on this, because it is the most common mistake.
- The split lock washer is called useless for locking, as in NASA's fastener manual. Many people were taught otherwise.
- K is 0.2 for dry threads and 0.15 for oiled ones. Real values spread widely, and the lesson says so.
- A size exactly on its limit is accepted.

**Limits**

- The material values are typical for one grade of each family.
- NASA's fastener manual was read in a copy at a national laboratory. The link goes to NASA's own record of it.
- The friction of 0.2 between the plates in the bolt lab is an assumption, and the lab says so.
- Notes on plastics, wood and rubber are general knowledge, and are marked as such.
- The real-parts steps have not been tried on a real table.
