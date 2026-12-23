/* Keep in step with sw.js and package.json; verification/version.mjs checks all of them. */
export const VERSION = '0.8.2';
export const CHANGES = [
  { v: '0.8.2', date: 'December 2026', items: ['The meter bench and the car bench now use the realistic meter too, and so do the gates that have a bench. The reading also shows as text under the circuit.'] },
  { v: '0.8.1', date: 'December 2026', items: ['Every lab now uses the realistic meter with the turning dial. Settings a lab does not need are dim, and you can still tap them to read what they are for.'] },
  { v: '0.8.0', date: 'December 2026', items: ['New optional track, College theory: ten lessons on working out circuits with pencil and paper, from Kirchhoff\'s laws to AC power. Add it on the new Choose your path page, under Modules.', 'It needs first-year college math. The page has a quick check for each kind.', 'The main path has not changed and never needs it. Your progress carries over.'] },
  { v: '0.7.2', date: 'December 2026', items: ['A short circuit in a lab now shows an alert that stays on the screen: that it happened, why, and the steps to fix it, reset and carry on. A blown meter fuse does the same.'] },
  { v: '0.7.1', date: 'December 2026', items: ['The multimeter labs now show a realistic meter. Tap the left or right side of its dial to turn it, and tap a jack to move the red lead.', 'Tap a symbol on the dial to see what the setting is, when to use it and why.'] },
  { v: '0.7.0', date: 'December 2026', items: ['Eight automotive lessons, from car power and grounds to finding a car fault. They open after Finding a Fault, and you can read them now.', 'New car bench: a tail lamp, a radiator fan with a relay, and a temperature sensor, each with faults to find.', 'Every car lesson names the parts to recognize and leave alone: airbags, hybrid and electric high voltage, and ignition.', 'Your progress carries over. The older lessons have not changed.'] },
  { v: '0.6.1', date: 'December 2026', items: ['When a lesson you have passed is revised, VOLTA now tells you and brings it back for review. No lesson has changed yet, and your progress carries over.'] },
  { v: '0.6.0', date: 'December 2026', items: ['Every lesson now starts with one quick guess, and you find out why it was right or wrong before you read. It is never scored, and "Not sure" always lets you through.', 'New Status button on each module: your next step, where you are, your reviews, what you got wrong, and your first guess. Any lesson can be reread from there.', 'After a gate you did not pass, VOLTA names the ideas to go back over. The questions you missed and their answers appear once you pass.', 'Missed questions are recorded from this version on. Your progress carries over.'] },
  { v: '0.5.1', date: 'December 2026', items: ['Runs on ARC 4.4.0, the current version of the learning engine. Your progress carries over.', 'Results for "select all that apply" questions now show wrong picks as well as right ones.'] },
  { v: '0.5.0', date: 'December 2026', items: ['New guide, How to use a multimeter: 14 settings, what each is commonly used for, and how to connect it.', 'A lab that uses every battery-level setting, with the right jack for each.', 'An on-screen-only lab for the AC settings, with a voltage warning.'] },
  { v: '0.4.0', date: 'December 2026', items: ['New section, Tools and materials: what 49 common items are for, how to choose them and how to use them safely. It follows the field switch.', 'Each tool or part links to the labs that use it.'] },
  { v: '0.3.0', date: 'December 2026', items: ['Eight practice labs, one for each lesson: wire a circuit, measure it, and find out whether you got it right.', 'A free-build board with every part and no instructions.', 'Optional steps for doing each lab with real parts and a 9 V battery.'] },
  { v: '0.2.2', date: 'December 2026', items: ['62 master electrician terms in the glossary, for study only, with a voltage warning on every one.'] },
  { v: '0.2.1', date: 'December 2026', items: ['New switch: show everything, or only electrical, automotive or mechanical topics with the basics they share.', 'Each topic and module now shows a completion percentage, earned from gates and reviews.'] },
  { v: '0.2.0', date: 'December 2026', items: ['New section, OSHA and governance: who sets the safety rules for electrical and mechanical work, with a link to the source of each one.'] },
  { v: '0.1.2', date: 'December 2026', items: ['Every lesson now says it has been reviewed by AI only, and links to its sources.', 'Electrical Safety carries a stronger warning.'] },
  { v: '0.1.1', date: 'December 2026', items: ['Six glossary entries corrected.'] },
  { v: '0.1.0', date: 'December 2026', items: [
    'First release: eight modules in Electrical Foundations, from voltage and current to finding a fault.',
    'Three bench tools: a simulated meter with faults to find, an Ohm\'s law drill and a resistor decoder.',
    'Installable, and works offline after the first visit.',
  ] },
];
