/* Small shared helpers for the screens. */
import { figure } from './figures.mjs';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/* On everything that involves dangerous voltage. Theory only: never suggest trying it. */
export const DANGER = '<p class="danger"><b>Dangerous voltage. Study only.</b> Contact can kill. This is work for licensed electricians and other qualified workers, not a project to try. Hands-on practice in VOLTA stays at 24 V DC or below.</p>';

/* On every automotive lesson and on the car bench. Cars hold a few things that are only ever recognized here. */
export const CAR_DANGER = '<p class="danger car-danger"><b>Dangerous parts you may find in a car. Recognize them and leave them alone.</b> Never touch, unplug or put a meter on hybrid or electric high-voltage parts (usually orange cables), airbag or seat belt tensioner wiring (often yellow), ignition coils and spark plug wires, or xenon headlamps. High voltage can kill, and a meter can fire an airbag. That is work for trained technicians. Hands-on practice here is for ordinary 12 V circuits, with the engine off.</p>';

/* On every soldering and repair lesson. */
export const REPAIR_DANGER = '<p class="danger repair-danger"><b>Small battery-powered boards only.</b> Never open or repair anything that plugs into the wall. Parts inside can hold a dangerous charge long after it is unplugged. Leave lithium battery packs alone, above all a swollen or damaged one. Take the battery out before you solder. An iron burns skin at once and can start a fire, and its fumes can harm your lungs.</p>';

/* On every AC basics lesson. */
export const AC_DANGER = '<p class="danger ac-danger"><b>Dangerous voltage. Study only.</b> These lessons explain household electricity, which can kill. They never ask you to open, test or repair an outlet, a switch, a panel or anything that plugs into the wall, even with the breaker off. That is work for licensed electricians and other qualified workers. Hands-on practice in VOLTA stays at 24 V DC or below.</p>';

/* On every security camera lesson. */
export const CCTV_DANGER = '<p class="danger cctv-danger"><b>12 V DC is for practice. The rest is for study.</b> A camera supply plugs into the wall, and its wall side can kill: never open it. Power over Ethernet runs at 44 to 57 V DC, above the 24 V limit here, so VOLTA never asks you to cut, open or measure such a cable. A fall from a ladder, or a drill that hits a hidden cable, is the other danger of this work.</p>';
/* On every automotive service lesson. */
export const SERVICE_DANGER = '<p class="danger service-danger"><b>Cars crush, burn and roll.</b> A car on a jack can fall. Hot coolant and oil burn. Brake work that goes wrong can kill you and others. Walking through a job here does not make you ready to do it alone: have a qualified technician do it or check it. Never touch, unplug or test hybrid or electric high-voltage parts (usually orange cables), airbags, seat belt tensioners or the ignition\'s high-voltage side.</p>';
/* On every mechanical lesson. */
export const MECH_DANGER = '<p class="danger mech-danger"><b>Small, light things only.</b> The sums here are for learning. Never use them to choose or approve anything that a person\'s safety depends on, such as lifting gear, ladders, shelves over a bed, car parts, pressure vessels or parts of a building. That takes the maker\'s ratings, the codes and a qualified engineer. Wear safety glasses when something could snap, and keep fingers away from moving gears and heavy loads.</p>';
/* On a lab that shows Power over Ethernet. */
export const POE_DANGER = '<p class="danger poe-danger"><b>Above 24 V. Study only.</b> This lab shows Power over Ethernet, at 44 to 57 V DC. Do not cut, open or measure such a cable to try it. Hands-on practice in VOLTA stays at 24 V DC or below.</p>';

/* On every master electrician theory lesson. */
export const masterDanger = edition => `<p class="danger master-danger"><b>Dangerous voltage. Study only.</b> These lessons cover master electrician exam topics, at voltages that kill. They are not instructions for a job, not a project to try, and not a license. The rules follow the ${edition} National Electrical Code, told in our own words, and your area may use another edition or its own changes. Check the code itself, and leave the work to licensed electricians. Hands-on practice in VOLTA stays at 24 V DC or below.</p>`;

/* On every college theory lesson. The AC lessons add the second one: their math also describes mains power. */
export const PAPER_ONLY = '<div class="note theory-note"><b>Pencil and paper only.</b> The circuits in this track are for working out, not for building. The supplies in the examples stay at 24 V or below.</div>';
export const GRID_DANGER = '<p class="danger theory-danger"><b>Dangerous voltage. Study only.</b> The same math describes household and power-line electricity, which can kill. Never try it on real AC wiring. That is work for licensed electricians and other qualified workers.</p>';

let toastTimer;
export function toast(text) {
  const t = $('#toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3500);
}
export const announce = text => { $('#live').textContent = text; };

/** The markdown the modules use: ## headings, lists, bold, italic, and ![fig:id]. */
export function markdown(md) {
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^\w*])\*([^*]+)\*/g, '$1<i>$2</i>');
  const out = []; let list = null;
  const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const line of md.split('\n')) {
    const ul = line.match(/^- (.*)/), ol = line.match(/^\d+\. (.*)/), fig = line.match(/^!\[fig:([\w-]+)\]$/);
    if (ul || ol) {
      const kind = ul ? 'ul' : 'ol';
      if (list !== kind) { close(); out.push(`<${kind}>`); list = kind; }
      out.push(`<li>${inline((ul || ol)[1])}</li>`); continue;
    }
    close();
    if (fig) out.push(figure(fig[1]));
    else if (line.startsWith('## ')) out.push(`<h3>${inline(line.slice(3))}</h3>`);
    else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  close();
  return out.join('');
}

export function duration(ms) {
  const min = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(min / 60);
  return h ? `${h} h ${min % 60} min` : `${min} min`;
}
