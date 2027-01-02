/* Choose your path: the main path is always on, the mechanical starter set and the automotive service set stand beside it, college theory is a track the learner may add, and the
   master electrician lessons can be hidden until a qualified person has reviewed them. */
import { $, $$, esc, plural } from './ui.mjs';
import { edition } from './arc.mjs';
import { editionSwitch, mountEditions } from './editions.mjs';
import { theoryOn, setTheory, hidingUnreviewed } from './focus.mjs';

/* One quick check for each kind of math. The links are for reading elsewhere; nothing here is taken from them. */
const MATH = [
  { h: 'Algebra', used: 'All ten lessons, most of all circuit analysis', ask: 'If x + y = 5 and 2x − y = 1, what are x and y?', a: 'x = 2 and y = 3. Add the two equations: 3x = 6.',
    link: ['Systems of linear equations, OpenStax', 'https://openstax.org/books/college-algebra-2e/pages/7-1-systems-of-linear-equations-two-variables'] },
  { h: 'Basic calculus', used: 'Capacitors and Inductors, and RC and RL Transients. You need the idea of a slope, and the curve e^(−x). There are no integrals to work out.', ask: 'If v = 3t², how fast is v rising at t = 2?', a: 'The slope is 6t, so 12 for each unit of time.',
    link: ['Exponential growth and decay, OpenStax', 'https://openstax.org/books/calculus-volume-1/pages/6-8-exponential-growth-and-decay'] },
  { h: 'Trigonometry', used: 'Phasors and Impedance, and AC Power', ask: 'A right triangle has sides 3 and 4 beside the right angle. How long is the third side, and what is the cosine of the angle between it and the side of 3?', a: '5, and 3 ÷ 5 = 0.6.',
    link: ['Right triangle trigonometry, OpenStax', 'https://openstax.org/books/precalculus-2e/pages/5-4-right-triangle-trigonometry'] },
  { h: 'Complex numbers', used: 'Phasors and Impedance, and AC Power. The lesson reminds you of the basics.', ask: 'What is the size of 3 + 4i?', a: '5, because √(3² + 4²) = 5.',
    link: ['Polar form of complex numbers, OpenStax', 'https://openstax.org/books/precalculus-2e/pages/8-5-polar-form-of-complex-numbers'] },
];

/** main, mech, theory and master are module lists. waiting is how many of master nobody qualified has reviewed. */
export function mountTracks(root, { main, mech, service, theory, master, waiting, opensAfter, onChange, onHide, onMech, onService, onRead, onEdition }) {
  const on = theoryOn(), units = [...new Set(theory.map(m => m.unit))], hiding = hidingUnreviewed() && waiting > 0;
  root.innerHTML = `<div class="view-head"><h1>Choose your path</h1><p>There is one main path, a starter set for mechanical engineering, a set on looking after a car, and two parts you can add or hide. You can change your mind at any time, and your progress is always kept.</p></div>
    <div class="paths">
      <section class="path on"><p class="phase">Always on</p><h2>Main path</h2><p>${plural(main.length, 'lesson')}, from what voltage is to finding a fault in a car, building a circuit from its diagram, repairing a small board, understanding household power and finding a fault in a camera system. Multiplying and dividing is all the math it needs.</p><p>It is complete without the theory track.</p></section>
      <section class="path on" id="mechPath"><p class="phase">For complete beginners</p><h2>Mechanical starter set</h2><p>${plural(mech.length, 'lesson')}, from what a force is to reading a technical drawing: forces, torque, simple machines, stress, materials and bolts. Each has a lab.</p><p>You need no electrical lesson first, and your progress stays in this one app. Multiplying and dividing is all the math it needs.</p>
        <button class="btn quiet" id="mechGo">Show the mechanical lessons</button></section>
      <section class="path on" id="servicePath"><p class="phase">Theory, with pictures</p><h2>Automotive service</h2><p>${plural(service.length, 'lesson')} on how a car is looked after: lifting, oil, belts, tires, brakes, the engine and its computer, transmissions, steering and suspension, electrical systems, air conditioning and diesels. Each has a step-by-step picture guide and a job to walk through on the screen.</p><p>The steps are for a typical car. They vary by make, model and year, so the factory repair manual for the exact vehicle comes first. Only the electrical safety lesson comes before them.</p>
        <button class="btn quiet" id="serviceGo">Show the automotive lessons</button></section>
      <section class="path${on ? ' on' : ''}" id="theoryPath"><p class="phase">${on ? 'On your path' : 'Optional'}</p><h2>College theory</h2><p>${plural(theory.length, 'lesson')} on working out a circuit before anyone builds it. Pencil and paper only: no labs, and nothing to buy.</p><p>It uses first-year college math. Its gates open after ${esc(opensAfter)}, so you can take it beside the main path.</p>
        <button class="btn${on ? ' quiet' : ''}" id="theoryToggle">${on ? 'Take it off my path' : 'Add it to my path'}</button>
        ${on ? '<p class="small muted">If you take it off, your progress stays, and reviews you have earned still come back when they are due.</p>' : ''}</section>
      ${master.length ? `<section class="path${hiding ? '' : ' on'}" id="masterPath"><p class="phase">${hiding ? 'Hidden on this device' : 'On your path'}</p><h2>Master electrician theory</h2><p>${plural(master.length, 'lesson')} on master electrician exam topics, by the ${edition()} National Electrical Code: load calculations, services, grounding, wires and conduit. Theory and on-screen labs only. Nothing here is a project to try.</p>${hiding ? '' : editionSwitch()}
        ${waiting ? `<p><b>${waiting === master.length ? 'No electrician has reviewed these lessons.' : `${plural(waiting, 'lesson')} not yet reviewed by an electrician.`}</b> You can hide them until one has. Each lesson comes back by itself once its review is recorded.</p>
        <button class="btn${hiding ? '' : ' quiet'}" id="masterHide">${hiding ? 'Show them' : 'Hide until reviewed'}</button>
        <p class="small muted">This is saved on this device only. Other people, and your other devices, still see them. Your progress is kept, and hidden lessons do not ask for reviews.</p>` : '<p>A qualified person has reviewed every one of them.</p>'}</section>` : ''}
    </div>
    <section class="section"><h2>Is the math right for you?</h2><p>Try these four. If one is rusty, its link is a good place to brush up.</p>
      <div class="math">${MATH.map(x => `<article class="gl"><h3>${x.h}</h3><p class="small">Used in: ${x.used}</p><p><b>${x.ask}</b></p><details><summary>Show the answer</summary><p>${x.a}</p></details><p class="small sources"><a href="${x.link[1]}" target="_blank" rel="noopener">${x.link[0]}</a></p></article>`).join('')}</div></section>
    <section class="section"><h2>What is in the track</h2><p>You can read any lesson now, before you decide.</p>
      ${units.map(u => `<h3 class="block-h">${esc(u)}</h3>${theory.filter(m => m.unit === u).map(m => `<article class="mod"><div><h4>${esc(m.content.title)}</h4><p>${esc(m.summary)}</p></div><button class="btn quiet" data-read="${esc(m.id)}">Read<span class="sr">: ${esc(m.content.title)}</span></button></article>`).join('')}`).join('')}</section>`;
  $('#theoryToggle', root).onclick = () => { setTheory(!on); onChange(!on); $('#theoryToggle', root).focus(); };
  $('#mechGo', root).onclick = onMech;
  $('#serviceGo', root).onclick = onService;
  mountEditions(root, onEdition);
  if ($('#masterHide', root)) $('#masterHide', root).onclick = onHide;
  $$('[data-read]', root).forEach(b => { b.onclick = () => onRead(b.dataset.read); });
}
